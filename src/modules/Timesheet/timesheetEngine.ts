// src/modules/Timesheet/timesheetEngine.ts
import type {
  SourceWorkLogEntry, TimesheetEntry, ProcessingResult, ProcessingSummary,
  SourceStats, ValidationReport, ValidationIssue, TaskMapping,
  DailyHoursValidation, UnresolvedAllocation, DayAttendance, AttendanceStatus,
  AttendanceSummary, ManualWorkEntry,
} from './types'
import { PRIMARY_ACTIVITIES, EXPECTED_DAILY_HOURS, HALF_DAY_HOURS, ATTENDANCE_STATUS, activityRequiresTaskId, parseLoggedFor, generateMappingKey } from './types'
import { parseActivityTaskIds } from './activityTaskId'
import { taskIdError } from './taskIdValidation'

const EXCEL_EPOCH = new Date(1899, 11, 30)

function excelSerialToDate(serial: number): Date {
  const days = Math.floor(serial)
  return new Date(EXCEL_EPOCH.getTime() + days * 24 * 60 * 60 * 1000)
}

function formatDate(date: Date): string {
  const day = date.getDate()
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${day}-${months[date.getMonth()]}-${date.getFullYear()}`
}

function isSaturday(date: Date): boolean { return date.getDay() === 6 }
function isSunday(date: Date): boolean { return date.getDay() === 0 }
function isWeekend(date: Date): boolean { return isSaturday(date) || isSunday(date) }

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function getDayName(date: Date): string {
  return DAY_NAMES[date.getDay()]
}

// Get expected hours based on attendance status
export function getExpectedHours(status: AttendanceStatus): number {
  return ATTENDANCE_STATUS[status]?.expectedHours ?? EXPECTED_DAILY_HOURS
}

// Suggest attendance status based on date and source data
export function suggestAttendanceStatus(
  date: Date,
  sourceHours: number,
  hasSourceRecords: boolean
): { status: AttendanceStatus; requiresConfirmation: boolean } {
  const isSat = isSaturday(date)
  const isSun = isSunday(date)
  
  // Weekend with no work records
  if (isSat && !hasSourceRecords) {
    return { status: 'Saturday', requiresConfirmation: false }
  }
  if (isSun && !hasSourceRecords) {
    return { status: 'Sunday', requiresConfirmation: false }
  }
  
  // Weekend WITH work records - still mark as weekend but flag for review
  if (isSat && hasSourceRecords) {
    return { status: 'Saturday', requiresConfirmation: true } // Weekend work needs confirmation
  }
  if (isSun && hasSourceRecords) {
    return { status: 'Sunday', requiresConfirmation: true } // Weekend work needs confirmation
  }
  
  // Weekday with no records - REQUIRES CONFIRMATION (never auto-mark as Leave)
  if (!hasSourceRecords) {
    return { status: 'Leave', requiresConfirmation: true } // User must confirm
  }
  
  // Weekday with records
  if (sourceHours >= EXPECTED_DAILY_HOURS - 0.01) {
    return { status: 'Working Day', requiresConfirmation: false }
  }
  
  // Incomplete hours - needs review
  if (sourceHours > 0 && sourceHours < EXPECTED_DAILY_HOURS) {
    // Could be half day leave or missing records
    if (Math.abs(sourceHours - HALF_DAY_HOURS) < 0.5) {
      return { status: 'Half Day Leave', requiresConfirmation: true }
    }
    return { status: 'Working Day', requiresConfirmation: true } // Incomplete, needs review
  }
  
  return { status: 'Working Day', requiresConfirmation: false }
}

// Minimum hours threshold - avoid reducing legitimate entries below this
const MIN_HOURS_THRESHOLD = 0.5

// Default rounding tolerance for minor decimal discrepancies
const DEFAULT_ROUNDING_TOLERANCE = 0.02

export interface NormalizationConfig {
  roundingTolerance?: number  // Default: 0.02 hours
  increment?: number          // Default: 0.5 (30 minutes)
  enabled?: boolean           // Default: true
}

export interface NormalizationResult {
  normalized: number[]
  adjustments: number[]
  success: boolean
  warnings: string[]
  originalTotal: number
  normalizedTotal: number
  targetTotal: number
  toleranceApplied: boolean
  toleranceAmount: number
}

// Balanced normalization to configurable increments preserving daily total
// Uses largest-remainder method with deterministic tie-breaking
export function normalizeHours(
  hours: number[],
  config: NormalizationConfig = {}
): NormalizationResult {
  const { 
    roundingTolerance = DEFAULT_ROUNDING_TOLERANCE,
    increment = 0.5,
    enabled = true 
  } = config
  
  if (hours.length === 0) {
    return { 
      normalized: [], adjustments: [], success: true, warnings: [],
      originalTotal: 0, normalizedTotal: 0, targetTotal: 0,
      toleranceApplied: false, toleranceAmount: 0
    }
  }
  
  const warnings: string[] = []
  const originalTotal = hours.reduce((sum, h) => sum + h, 0)
  const roundedOriginal = Math.round(originalTotal * 100) / 100
  
  // If normalization is disabled, return original values
  if (!enabled) {
    return {
      normalized: hours.map(h => Math.round(h * 100) / 100),
      adjustments: hours.map(() => 0),
      success: true,
      warnings: [],
      originalTotal: roundedOriginal,
      normalizedTotal: roundedOriginal,
      targetTotal: roundedOriginal,
      toleranceApplied: false,
      toleranceAmount: 0
    }
  }
  
  // Find the nearest valid increment target
  const incrementMultiplier = 1 / increment
  const nearestTarget = Math.round(roundedOriginal * incrementMultiplier) / incrementMultiplier
  const differenceFromTarget = Math.abs(roundedOriginal - nearestTarget)
  
  // Determine if we should apply tolerance
  const withinTolerance = differenceFromTarget <= roundingTolerance
  const targetTotal = withinTolerance ? nearestTarget : roundedOriginal
  const toleranceApplied = withinTolerance && differenceFromTarget > 0.001
  const toleranceAmount = toleranceApplied ? roundedOriginal - nearestTarget : 0
  
  // Check if target is divisible by increment
  const targetDivisible = Math.abs((targetTotal * incrementMultiplier) - Math.round(targetTotal * incrementMultiplier)) < 0.001
  
  if (!targetDivisible) {
    warnings.push(`Daily total ${roundedOriginal.toFixed(2)} cannot be normalized to ${increment}-hour increments.`)
    return {
      normalized: hours.map(h => Math.round(h * 100) / 100),
      adjustments: hours.map(() => 0),
      success: false,
      warnings,
      originalTotal: roundedOriginal,
      normalizedTotal: roundedOriginal,
      targetTotal: roundedOriginal,
      toleranceApplied: false,
      toleranceAmount: 0
    }
  }
  
  if (toleranceApplied) {
    warnings.push(`Applied ${Math.abs(toleranceAmount).toFixed(2)}h tolerance adjustment (${roundedOriginal.toFixed(2)} → ${targetTotal.toFixed(2)}).`)
  }
  
  // Round each entry to nearest increment
  const rounded = hours.map(h => Math.round(h * incrementMultiplier) / incrementMultiplier)
  const roundedSum = Math.round(rounded.reduce((sum, h) => sum + h, 0) * 100) / 100
  
  // Calculate difference needed to reach target
  let diff = Math.round((targetTotal - roundedSum) * incrementMultiplier) / incrementMultiplier
  
  if (Math.abs(diff) < 0.001) {
    return {
      normalized: rounded,
      adjustments: hours.map((h, i) => Math.round((rounded[i] - h) * 100) / 100),
      success: true,
      warnings,
      originalTotal: roundedOriginal,
      normalizedTotal: targetTotal,
      targetTotal,
      toleranceApplied,
      toleranceAmount
    }
  }
  
  // Build entries with rounding error info for largest-remainder allocation
  const entries = hours.map((h, i) => ({
    index: i,
    original: h,
    rounded: rounded[i],
    error: h - rounded[i], // Positive = rounded down, negative = rounded up
  }))
  
  // Sort by largest remainder with deterministic tie-breaking
  if (diff > 0) {
    entries.sort((a, b) => {
      const errDiff = b.error - a.error
      if (Math.abs(errDiff) > 0.001) return errDiff
      const hrDiff = b.original - a.original
      if (Math.abs(hrDiff) > 0.001) return hrDiff
      return a.index - b.index
    })
  } else {
    entries.sort((a, b) => {
      const errDiff = a.error - b.error
      if (Math.abs(errDiff) > 0.001) return errDiff
      const hrDiff = b.original - a.original
      if (Math.abs(hrDiff) > 0.001) return hrDiff
      return a.index - b.index
    })
  }
  
  const result = [...rounded]
  const step = diff > 0 ? increment : -increment
  let idx = 0
  
  while (Math.abs(diff) >= increment / 2 && idx < entries.length) {
    const entry = entries[idx]
    const newVal = Math.round((result[entry.index] + step) * 100) / 100
    
    const canAdjust = step > 0 
      ? true
      : (newVal >= MIN_HOURS_THRESHOLD || (hours[entry.index] < MIN_HOURS_THRESHOLD && newVal >= 0))
    
    if (canAdjust) {
      result[entry.index] = newVal
      diff = Math.round((diff - step) * 100) / 100
    }
    idx++
  }
  
  const finalSuccess = Math.abs(diff) < 0.001
  if (!finalSuccess) {
    warnings.push(`Could not fully normalize without reducing entries below ${MIN_HOURS_THRESHOLD}h.`)
  }
  
  const normalizedTotal = Math.round(result.reduce((s, h) => s + h, 0) * 100) / 100
  
  return {
    normalized: result,
    adjustments: hours.map((h, i) => Math.round((result[i] - h) * 100) / 100),
    success: finalSuccess,
    warnings,
    originalTotal: roundedOriginal,
    normalizedTotal,
    targetTotal,
    toleranceApplied,
    toleranceAmount
  }
}

function extractModule(project: string, loggedFor: string): string {
  const modulePatterns = ['Exam', 'Student', 'Valuation', 'Equivalency', 'NOC', 'Affiliation', 'Payment', 'Login', 'Dashboard']
  const text = `${project} ${loggedFor}`.toLowerCase()
  for (const pattern of modulePatterns) {
    if (text.includes(pattern.toLowerCase())) return pattern
  }
  if (project && project !== 'KTU E-GOVERNANCE') return project
  return 'General'
}

export function parseSourceWorkLog(data: Record<string, any>[], sheetName: string): SourceWorkLogEntry[] {
  const entries: SourceWorkLogEntry[] = []
  
  // Find header row
  let headerRowIdx = -1
  for (let i = 0; i < Math.min(data.length, 10); i++) {
    const row = data[i]
    if (row && (row['Date (Spent)'] !== undefined || Object.values(row).includes('Date (Spent)'))) {
      headerRowIdx = i
      break
    }
  }
  
  if (headerRowIdx === -1) {
    for (let i = 0; i < Math.min(data.length, 10); i++) {
      const row = data[i] as any[]
      if (Array.isArray(row) && row.includes('Date (Spent)')) {
        headerRowIdx = i
        break
      }
    }
  }
  
  const dataRows = headerRowIdx >= 0 ? data.slice(headerRowIdx + 1) : data.slice(2)
  
  for (const row of dataRows) {
    if (!row) continue
    
    const dateVal = row['Date (Spent)'] ?? row[0]
    const user = row['User'] ?? row[1] ?? ''
    const activity = row['Activity'] ?? row[2] ?? ''
    const loggedFor = row['Logged for'] ?? row[3] ?? ''
    const comment = row['Comment'] ?? row[4] ?? ''
    const project = row['Project'] ?? row[5] ?? ''
    const units = parseFloat(row['Units'] ?? row[6] ?? 0) || 0
    const costType = row['Cost type'] ?? row[7] ?? ''
    
    if (!dateVal || units === 0) continue
    
    let date: Date, dateSerial: number
    
    if (typeof dateVal === 'number') {
      dateSerial = dateVal
      date = excelSerialToDate(dateVal)
    } else if (dateVal instanceof Date) {
      date = dateVal
      dateSerial = Math.floor((date.getTime() - EXCEL_EPOCH.getTime()) / (24 * 60 * 60 * 1000))
    } else {
      date = new Date(dateVal)
      if (isNaN(date.getTime())) continue
      dateSerial = Math.floor((date.getTime() - EXCEL_EPOCH.getTime()) / (24 * 60 * 60 * 1000))
    }
    
    const loggedForStr = String(loggedFor)
    const projectStr = String(project)
    const rawActivity = String(activity)
    const parsedActivity = parseActivityTaskIds(rawActivity)
    const parsedRef = parseLoggedFor(loggedForStr)
    const mappingKey = generateMappingKey(projectStr, parsedRef)
    
    entries.push({
      dateSpent: date,
      dateSerial,
      user: String(user),
      activity: parsedActivity.activity,
      rawActivity,
      activityTaskIds: parsedActivity.taskIds,
      loggedFor: loggedForStr,
      comment: String(comment),
      project: projectStr,
      units,
      costType: String(costType),
      rawRow: row,
      parsedRef,
      mappingKey,
    })
  }
  
  return entries
}

export function processTimesheet(
  sourceEntries: SourceWorkLogEntry[],
  targetMonth: number,
  targetYear: number,
  taskIdMap: Map<string, string> = new Map(),
  confirmedAttendance: Map<string, DayAttendance> = new Map(),
  manualEntries: ManualWorkEntry[] = []
): ProcessingResult {
  const validationIssues: ValidationIssue[] = []
  const unresolvedAllocations: UnresolvedAllocation[] = []
  
  // Filter entries for target month
  const monthEntries = sourceEntries.filter(entry => {
    const d = entry.dateSpent
    return d.getMonth() === targetMonth && d.getFullYear() === targetYear
  }).map(entry => {
    const parsedActivity = parseActivityTaskIds(entry.rawActivity || entry.activity)
    return {
      ...entry,
      activity: parsedActivity.activity,
      rawActivity: entry.rawActivity || entry.activity,
      activityTaskIds: parsedActivity.taskIds,
    }
  })
  
  if (monthEntries.length === 0) {
    validationIssues.push({
      type: 'error', field: 'dateRange',
      message: `No entries found for ${targetMonth + 1}/${targetYear}`,
      autoResolvable: false,
    })
  }
  
  // Group entries by date
  const entriesByDate = new Map<string, SourceWorkLogEntry[]>()
  for (const entry of monthEntries) {
    const key = entry.dateSpent.toISOString().split('T')[0]
    if (!entriesByDate.has(key)) entriesByDate.set(key, [])
    entriesByDate.get(key)!.push(entry)
  }
  
  // Build task mappings - ONLY for Testing and Test Design activities
  // Group by mappingKey (project|refType|refId)
  const taskMappingMap = new Map<string, TaskMapping>()
  for (const entry of monthEntries) {
    if (!activityRequiresTaskId(entry.activity)) continue
    
    const key = entry.mappingKey
    if (!taskMappingMap.has(key)) {
      taskMappingMap.set(key, {
        mappingKey: key,
        sourceProject: entry.project,
        sourceReferenceType: entry.parsedRef.referenceType,
        sourceReferenceId: entry.parsedRef.referenceId,
        originalLoggedFor: entry.loggedFor,
        sourceSubject: entry.parsedRef.subject,
        activities: [],
        entryCount: 0,
        totalHours: 0,
        testingHours: 0,
        documentationHours: 0,
        userTaskId: taskIdMap.get(key) || '',
        suggestedTaskIds: [],
        requiresTaskId: true,
        sourceRecords: [],
      })
    }
    
    const mapping = taskMappingMap.get(key)!
    mapping.entryCount++
    mapping.totalHours = Math.round((mapping.totalHours + entry.units) * 100) / 100
    
    if (entry.activity === 'Testing') {
      mapping.testingHours = Math.round((mapping.testingHours + entry.units) * 100) / 100
      if (!mapping.activities.includes('Testing')) mapping.activities.push('Testing')
    }
    if (entry.activity === 'Test Design') {
      mapping.documentationHours = Math.round((mapping.documentationHours + entry.units) * 100) / 100
      if (!mapping.activities.includes('Test Design')) mapping.activities.push('Test Design')
    }
    
    mapping.sourceRecords.push({
      date: formatDate(entry.dateSpent),
      activity: entry.activity,
      hours: entry.units,
      comment: entry.comment,
    })
  }

  // Suggestions may also appear in supplementary Activity rows for the same ticket.
  for (const entry of monthEntries) {
    const mapping = taskMappingMap.get(entry.mappingKey)
    if (!mapping) continue
    for (const taskId of entry.activityTaskIds || []) {
      if (!mapping.suggestedTaskIds?.includes(taskId)) mapping.suggestedTaskIds?.push(taskId)
    }
  }
  
  const timesheetEntries: TimesheetEntry[] = []
  const dailyValidations: DailyHoursValidation[] = []
  const dayAttendanceList: DayAttendance[] = []
  let totalSupplementaryMerged = 0
  
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
  
  // First pass: Build attendance data for all days
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(targetYear, targetMonth, day)
    const dateKey = date.toISOString().split('T')[0]
    const dayEntries = entriesByDate.get(dateKey) || []
    const dateFormatted = formatDate(date)
    
    const isSat = isSaturday(date)
    const isSun = isSunday(date)
    const isWknd = isSat || isSun
    
    const sourceHours = dayEntries.reduce((sum, e) => sum + e.units, 0)
    const hasSourceRecords = dayEntries.length > 0
    
    // Check if user has confirmed attendance for this date
    const existingConfirmation = confirmedAttendance.get(dateKey)
    const { status: suggestedStatus, requiresConfirmation } = suggestAttendanceStatus(date, sourceHours, hasSourceRecords)
    
    // Use confirmed status if available, otherwise use suggested
    const confirmedStatus = existingConfirmation?.confirmedStatus ?? null
    const effectiveStatus = confirmedStatus ?? suggestedStatus
    const expectedHours = getExpectedHours(effectiveStatus)
    
    // Get manual entries for this date
    const dayManualEntries = manualEntries.filter(e => e.dateFormatted === dateFormatted)
    const manualHours = dayManualEntries.reduce((sum, e) => sum + e.hours, 0)
    const actualHours = sourceHours + manualHours
    
    const dayAttendance: DayAttendance = {
      date,
      dateFormatted,
      dayOfWeek: getDayName(date),
      dayNumber: date.getDay(),
      sourceHours: Math.round(sourceHours * 100) / 100,
      hasSourceRecords,
      sourceRecordCount: dayEntries.length,
      suggestedStatus,
      confirmedStatus,
      expectedHours,
      actualHours: Math.round(actualHours * 100) / 100,
      hoursDifference: Math.round((actualHours - expectedHours) * 100) / 100,
      requiresConfirmation: confirmedStatus === null && requiresConfirmation,
      isConfirmed: confirmedStatus !== null,
      isWeekend: isWknd,
      hasWeekendWork: isWknd && hasSourceRecords,
      isIncomplete: hasSourceRecords && actualHours < expectedHours - 0.01,
      isExcess: actualHours > expectedHours + 0.01,
      manualEntries: dayManualEntries,
      confirmedAt: existingConfirmation?.confirmedAt,
      confirmationNote: existingConfirmation?.confirmationNote,
    }
    
    dayAttendanceList.push(dayAttendance)
  }
  
  // Second pass: Generate timesheet entries based on attendance
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(targetYear, targetMonth, day)
    const dateKey = date.toISOString().split('T')[0]
    const dayEntries = entriesByDate.get(dateKey) || []
    const dateFormatted = formatDate(date)
    const dayAttendance = dayAttendanceList.find(d => d.dateFormatted === dateFormatted)!
    
    const isSat = isSaturday(date)
    const isSun = isSunday(date)
    const isWknd = isSat || isSun
    
    const effectiveStatus = dayAttendance.confirmedStatus ?? dayAttendance.suggestedStatus
    const expectedHours = dayAttendance.expectedHours
    
    const testingEntries = dayEntries.filter(e => e.activity === 'Testing')
    const testDesignEntries = dayEntries.filter(e => e.activity === 'Test Design')
    const supplementaryEntries = dayEntries.filter(e => !PRIMARY_ACTIVITIES.includes(e.activity as any))
    
    const totalSupplementaryHours = supplementaryEntries.reduce((sum, e) => sum + e.units, 0)
    const totalTestingHours = testingEntries.reduce((sum, e) => sum + e.units, 0)
    
    // ALWAYS add Saturday/Sunday entry regardless of work records
    if (isSat || isSun) {
      const weekendType = isSat ? 'Saturday' : 'Sunday'
      timesheetEntries.push(createAbsenceEntry(date, dateFormatted, weekendType, true, weekendType))
      
      // If no work entries, add validation and continue
      if (dayEntries.length === 0 && dayAttendance.manualEntries.length === 0) {
        dailyValidations.push({
          date, dateFormatted, 
          expectedHours: 0, actualHours: 0, originalHours: 0, difference: 0,
          status: 'valid', isExempt: true, isNormalized: false, normalizationApplied: false,
          normalizationWarnings: [], toleranceApplied: false, toleranceAmount: 0,
          dailyNormalizationAdjustment: 0,
          breakdown: { testingHours: 0, documentationHours: 0, supplementaryMerged: 0 },
          sourceActivities: [],
        })
        continue
      }
      // If there ARE work entries on weekend, continue processing them below
    }
    
    // Handle absence/non-working days (weekdays only now, weekends handled above)
    if (dayEntries.length === 0 && dayAttendance.manualEntries.length === 0) {
      // No source records and no manual entries
      const absenceType = effectiveStatus as 'Leave' | 'Public Holiday' | 'Half Day Leave' | 'Compensatory Off'
      timesheetEntries.push(createAbsenceEntry(date, dateFormatted, absenceType, false, effectiveStatus))
      
      const isExempt = effectiveStatus !== 'Working Day'
      dailyValidations.push({
        date, dateFormatted, 
        expectedHours: isExempt ? 0 : expectedHours, 
        actualHours: 0, 
        originalHours: 0, 
        difference: isExempt ? 0 : -expectedHours,
        status: isExempt ? 'valid' : 'insufficient', 
        isExempt, 
        isNormalized: false, 
        normalizationApplied: false,
        normalizationWarnings: [],
        toleranceApplied: false,
        toleranceAmount: 0,
        dailyNormalizationAdjustment: 0,
        breakdown: { testingHours: 0, documentationHours: 0, supplementaryMerged: 0 },
        sourceActivities: [],
      })
      continue
    }
    
    // Add manual entries first
    for (const manualEntry of dayAttendance.manualEntries) {
      timesheetEntries.push({
        date, dateFormatted,
        module: manualEntry.module,
        mappingKey: `manual_${manualEntry.id}`,
        subject: manualEntry.taskSubject,
        taskId: manualEntry.taskId,
        taskDetails: manualEntry.taskDetails,
        hours: manualEntry.hours,
        originalHours: manualEntry.hours,
        hoursBeforeNormalization: manualEntry.hours,
        supplementaryAllocatedHours: 0,
        normalizationAdjustment: 0,
        isNormalized: false,
        hasNormalizationWarning: false,
        taskType: manualEntry.taskType,
        isWeekend: isWknd, 
        isLeave: false, 
        isHoliday: false,
        supplementaryHoursMerged: 0,
        sourceEntries: [],
        validationIssues: [],
        manuallyEdited: true,
        hasUnresolvedAllocation: false,
        isManualEntry: true,
        attendanceStatus: effectiveStatus,
      })
    }
    
    // Process Testing entries - merge supplementary hours
    if (testingEntries.length > 0) {
      for (const entry of testingEntries) {
        const proportion = totalTestingHours > 0 ? entry.units / totalTestingHours : 1 / testingEntries.length
        const supplementaryToMerge = Math.round(totalSupplementaryHours * proportion * 100) / 100
        const finalHours = Math.round((entry.units + supplementaryToMerge) * 100) / 100
        
        totalSupplementaryMerged += supplementaryToMerge
        
        const taskId = taskIdMap.get(entry.mappingKey) || ''
        
        timesheetEntries.push({
          date, dateFormatted,
          module: extractModule(entry.project, entry.loggedFor),
          mappingKey: entry.mappingKey,
          subject: entry.parsedRef.subject,
          taskId,
          taskDetails: entry.comment || entry.parsedRef.subject,
          hours: finalHours,
          originalHours: entry.units,
          hoursBeforeNormalization: finalHours,
          supplementaryAllocatedHours: supplementaryToMerge,
          normalizationAdjustment: 0,
          isNormalized: false,
          hasNormalizationWarning: false,
          taskType: 'Testing',
          isWeekend: isWknd, isLeave: false, isHoliday: false,
          supplementaryHoursMerged: supplementaryToMerge,
          sourceEntries: [entry, ...supplementaryEntries.map(e => ({ ...e }))],
          validationIssues: [],
          manuallyEdited: false,
          hasUnresolvedAllocation: false,
          attendanceStatus: effectiveStatus,
        })
      }
    }
    
    // Process Test Design entries
    for (const entry of testDesignEntries) {
      const taskId = taskIdMap.get(entry.mappingKey) || ''
      const entryHours = Math.round(entry.units * 100) / 100
      
      timesheetEntries.push({
        date, dateFormatted,
        module: extractModule(entry.project, entry.loggedFor),
        mappingKey: entry.mappingKey,
        subject: entry.parsedRef.subject,
        taskId,
        taskDetails: entry.comment || entry.parsedRef.subject,
        hours: entryHours,
        originalHours: entry.units,
        hoursBeforeNormalization: entryHours,
        supplementaryAllocatedHours: 0,
        normalizationAdjustment: 0,
        isNormalized: false,
        hasNormalizationWarning: false,
        taskType: 'Documentation',
        isWeekend: isWknd, isLeave: false, isHoliday: false,
        supplementaryHoursMerged: 0,
        sourceEntries: [entry],
        validationIssues: [],
        manuallyEdited: false,
        hasUnresolvedAllocation: false,
        attendanceStatus: effectiveStatus,
      })
    }
    
    // Handle supplementary without Testing
    if (testingEntries.length === 0 && supplementaryEntries.length > 0) {
      for (const entry of supplementaryEntries) {
        unresolvedAllocations.push({
          date, dateFormatted,
          activity: entry.activity,
          hours: entry.units,
          comment: entry.comment,
          reason: 'No Testing activity on this date to merge hours into',
        })
      }
      
      const totalUnresolved = supplementaryEntries.reduce((sum, e) => sum + e.units, 0)
      const unresolvedHours = Math.round(totalUnresolved * 100) / 100
      timesheetEntries.push({
        date, dateFormatted,
        module: 'Unresolved',
        mappingKey: '',
        subject: supplementaryEntries[0].parsedRef.subject,
        taskId: '',
        taskDetails: `Unresolved: ${supplementaryEntries.map(e => e.activity).join(', ')}`,
        hours: unresolvedHours,
        originalHours: totalUnresolved,
        hoursBeforeNormalization: unresolvedHours,
        supplementaryAllocatedHours: totalUnresolved,
        normalizationAdjustment: 0,
        isNormalized: false,
        hasNormalizationWarning: false,
        taskType: 'Testing',
        isWeekend: isWknd, isLeave: false, isHoliday: false,
        supplementaryHoursMerged: totalUnresolved,
        sourceEntries: supplementaryEntries,
        validationIssues: [{
          type: 'error', field: 'allocation',
          message: `${totalUnresolved.toFixed(2)} hours of supplementary activities without Testing task`,
          autoResolvable: false,
        }],
        manuallyEdited: false,
        hasUnresolvedAllocation: true,
        attendanceStatus: effectiveStatus,
      })
    }
    
    // Add Half Day Leave entry if applicable
    if (effectiveStatus === 'Half Day Leave') {
      // Check if we need to add a half-day leave marker
      const dayWorkEntries = timesheetEntries.filter(e => e.dateFormatted === dateFormatted && !e.isLeave)
      const totalWorkHours = dayWorkEntries.reduce((sum, e) => sum + e.hours, 0)
      
      // Only add if there's actual work (the leave portion is implicit)
      if (totalWorkHours > 0 && totalWorkHours < EXPECTED_DAILY_HOURS) {
        // Mark entries as half-day
        for (const entry of dayWorkEntries) {
          entry.isHalfDayLeave = true
        }
      }
    }
    
    // Get day's work entries for normalization
    const dayWorkEntries = timesheetEntries.filter(e => e.dateFormatted === dateFormatted && !e.isWeekend && !e.isLeave && !e.isHoliday && !e.isCompensatoryOff)
    
    // Apply balanced normalization to day's entries
    let normalizationWarnings: string[] = []
    let toleranceApplied = false
    let toleranceAmount = 0
    let dailyNormalizationAdjustment = 0
    
    if (dayWorkEntries.length > 0) {
      const originalHoursArr = dayWorkEntries.map(e => e.hoursBeforeNormalization)
      const normResult = normalizeHours(originalHoursArr)
      normalizationWarnings = normResult.warnings
      toleranceApplied = normResult.toleranceApplied
      toleranceAmount = normResult.toleranceAmount
      dailyNormalizationAdjustment = normResult.normalizedTotal - normResult.originalTotal
      
      for (let i = 0; i < dayWorkEntries.length; i++) {
        dayWorkEntries[i].hours = normResult.normalized[i]
        dayWorkEntries[i].normalizationAdjustment = normResult.adjustments[i]
        dayWorkEntries[i].isNormalized = Math.abs(normResult.adjustments[i]) > 0.001
        dayWorkEntries[i].hasNormalizationWarning = !normResult.success && normResult.warnings.length > 0
      }
    }
    
    // Daily validation with dynamic expected hours based on attendance status
    const dayTimesheetEntries = timesheetEntries.filter(e => e.dateFormatted === dateFormatted && !e.isWeekend && !e.isLeave && !e.isHoliday && !e.isCompensatoryOff)
    const actualDayHours = dayTimesheetEntries.reduce((sum, e) => sum + e.hours, 0)
    const originalDayHours = dayTimesheetEntries.reduce((sum, e) => sum + e.hoursBeforeNormalization, 0)
    const roundedActual = Math.round(actualDayHours * 100) / 100
    
    // Use dynamic expected hours based on confirmed attendance
    const dynamicExpectedHours = dayAttendance.expectedHours
    const difference = Math.round((roundedActual - dynamicExpectedHours) * 100) / 100
    const wasNormalized = dayTimesheetEntries.some(e => e.isNormalized)
    
    // Determine if this day is exempt from validation
    const isExemptDay = effectiveStatus !== 'Working Day' && effectiveStatus !== 'Half Day Leave'
    
    dailyValidations.push({
      date, dateFormatted,
      expectedHours: dynamicExpectedHours,
      actualHours: roundedActual,
      originalHours: Math.round(originalDayHours * 100) / 100,
      difference,
      status: isExemptDay ? 'valid' : (Math.abs(difference) < 0.01 ? 'valid' : (difference < 0 ? 'insufficient' : 'excess')),
      isExempt: isExemptDay,
      isNormalized: wasNormalized,
      normalizationApplied: wasNormalized,
      normalizationWarnings,
      toleranceApplied,
      toleranceAmount,
      dailyNormalizationAdjustment: Math.round(dailyNormalizationAdjustment * 100) / 100,
      breakdown: {
        testingHours: dayTimesheetEntries.filter(e => e.taskType === 'Testing').reduce((s, e) => s + e.hours, 0),
        documentationHours: dayTimesheetEntries.filter(e => e.taskType === 'Documentation').reduce((s, e) => s + e.hours, 0),
        supplementaryMerged: dayTimesheetEntries.reduce((s, e) => s + e.supplementaryHoursMerged, 0),
      },
      sourceActivities: dayEntries.map(e => ({ activity: e.activity, hours: e.units })),
    })
  }
  
  timesheetEntries.sort((a, b) => a.date.getTime() - b.date.getTime())
  
  const taskMappings = Array.from(taskMappingMap.values())
  const attendanceSummary = calculateAttendanceSummary(dayAttendanceList, manualEntries)
  const summary = calculateSummary(timesheetEntries, dailyValidations, taskMappings, totalSupplementaryMerged, attendanceSummary)
  const sourceStats = calculateSourceStats(sourceEntries, monthEntries)
  const validationReport = generateValidationReport(timesheetEntries, validationIssues, dailyValidations, taskMappings, dayAttendanceList)
  
  return {
    entries: timesheetEntries,
    summary,
    validationReport,
    sourceStats,
    taskMappings,
    dailyValidations,
    unresolvedAllocations,
    dayAttendance: dayAttendanceList,
    attendanceSummary,
  }
}

function createAbsenceEntry(
  date: Date, 
  dateFormatted: string, 
  type: 'Saturday' | 'Sunday' | 'Leave' | 'Public Holiday' | 'Half Day Leave' | 'Compensatory Off', 
  isWknd: boolean,
  attendanceStatus?: AttendanceStatus
): TimesheetEntry {
  return {
    date, dateFormatted,
    module: '', mappingKey: '', subject: '', taskId: '', taskDetails: '',
    hours: 0,
    originalHours: 0,
    hoursBeforeNormalization: 0,
    supplementaryAllocatedHours: 0,
    normalizationAdjustment: 0,
    isNormalized: false,
    hasNormalizationWarning: false,
    taskType: type,
    absenceMarking: type,
    isWeekend: isWknd,
    isLeave: type === 'Leave' || type === 'Half Day Leave',
    isHoliday: type === 'Public Holiday',
    isHalfDayLeave: type === 'Half Day Leave',
    isCompensatoryOff: type === 'Compensatory Off',
    supplementaryHoursMerged: 0,
    sourceEntries: [],
    validationIssues: [],
    manuallyEdited: false,
    hasUnresolvedAllocation: false,
    attendanceStatus: attendanceStatus ?? type as AttendanceStatus,
  }
}

function calculateAttendanceSummary(
  dayAttendance: DayAttendance[],
  manualEntries: ManualWorkEntry[]
): AttendanceSummary {
  const totalCalendarDays = dayAttendance.length
  
  const confirmedWorkingDays = dayAttendance.filter(d => {
    const status = d.confirmedStatus ?? d.suggestedStatus
    return status === 'Working Day'
  }).length
  
  const saturdays = dayAttendance.filter(d => d.dayNumber === 6).length
  const sundays = dayAttendance.filter(d => d.dayNumber === 0).length
  
  const fullDayLeave = dayAttendance.filter(d => {
    const status = d.confirmedStatus ?? d.suggestedStatus
    return status === 'Leave'
  }).length
  
  const halfDayLeave = dayAttendance.filter(d => {
    const status = d.confirmedStatus ?? d.suggestedStatus
    return status === 'Half Day Leave'
  }).length
  
  const publicHolidays = dayAttendance.filter(d => {
    const status = d.confirmedStatus ?? d.suggestedStatus
    return status === 'Public Holiday'
  }).length
  
  const compensatoryOff = dayAttendance.filter(d => {
    const status = d.confirmedStatus ?? d.suggestedStatus
    return status === 'Compensatory Off'
  }).length
  
  const missingSourceDates = dayAttendance.filter(d => !d.hasSourceRecords && !d.isWeekend).length
  const unconfirmedDates = dayAttendance.filter(d => d.requiresConfirmation).length
  const incompleteDays = dayAttendance.filter(d => d.isIncomplete).length
  const manualEntryCount = manualEntries.length
  
  // Calculate hours
  const expectedMonthlyHours = dayAttendance.reduce((sum, d) => {
    const status = d.confirmedStatus ?? d.suggestedStatus
    return sum + getExpectedHours(status)
  }, 0)
  
  const originalSourceHours = dayAttendance.reduce((sum, d) => sum + d.sourceHours, 0)
  const manuallyAddedHours = manualEntries.reduce((sum, e) => sum + e.hours, 0)
  const finalActualHours = originalSourceHours + manuallyAddedHours
  const remainingDiscrepancy = expectedMonthlyHours - finalActualHours
  
  return {
    totalCalendarDays,
    confirmedWorkingDays,
    saturdays,
    sundays,
    fullDayLeave,
    halfDayLeave,
    publicHolidays,
    compensatoryOff,
    missingSourceDates,
    unconfirmedDates,
    incompleteDays,
    manualEntryCount,
    expectedMonthlyHours: Math.round(expectedMonthlyHours * 100) / 100,
    originalSourceHours: Math.round(originalSourceHours * 100) / 100,
    manuallyAddedHours: Math.round(manuallyAddedHours * 100) / 100,
    finalActualHours: Math.round(finalActualHours * 100) / 100,
    remainingDiscrepancy: Math.round(remainingDiscrepancy * 100) / 100,
  }
}

function calculateSummary(
  entries: TimesheetEntry[],
  dailyValidations: DailyHoursValidation[],
  taskMappings: TaskMapping[],
  supplementaryMerged: number,
  attendanceSummary: AttendanceSummary
): ProcessingSummary {
  const workEntries = entries.filter(e => !e.isWeekend && !e.isLeave && !e.isHoliday && !e.isCompensatoryOff)
  const workingDays = attendanceSummary.confirmedWorkingDays + Math.floor(attendanceSummary.halfDayLeave)
  
  const totalTestingHours = workEntries.filter(e => e.taskType === 'Testing').reduce((s, e) => s + e.hours, 0)
  const totalDocHours = workEntries.filter(e => e.taskType === 'Documentation').reduce((s, e) => s + e.hours, 0)
  const actualHours = Math.round((totalTestingHours + totalDocHours) * 100) / 100
  const expectedHours = workingDays * EXPECTED_DAILY_HOURS
  
  const daysAt8 = dailyValidations.filter(d => !d.isExempt && d.status === 'valid').length
  const daysBelow8 = dailyValidations.filter(d => !d.isExempt && d.status === 'insufficient').length
  const daysAbove8 = dailyValidations.filter(d => !d.isExempt && d.status === 'excess').length
  
  return {
    expectedWorkingHours: expectedHours,
    actualWorkingHours: actualHours,
    totalTestingHours: Math.round(totalTestingHours * 100) / 100,
    totalDocumentationHours: Math.round(totalDocHours * 100) / 100,
    supplementaryHoursMerged: Math.round(supplementaryMerged * 100) / 100,
    missingHours: Math.max(0, Math.round((expectedHours - actualHours) * 100) / 100),
    excessHours: Math.max(0, Math.round((actualHours - expectedHours) * 100) / 100),
    daysAt8Hours: daysAt8,
    daysBelow8Hours: daysBelow8,
    daysAbove8Hours: daysAbove8,
    leaveDays: entries.filter(e => e.isLeave).length,
    weekendDays: entries.filter(e => e.isWeekend).length,
    unmappedTasks: taskMappings.filter(t => t.requiresTaskId && !t.userTaskId).length,
    unresolvedAllocations: entries.filter(e => e.hasUnresolvedAllocation).length,
    workingDays,
    totalTaskEntries: workEntries.length,
  }
}

function calculateSourceStats(allEntries: SourceWorkLogEntry[], monthEntries: SourceWorkLogEntry[]): SourceStats {
  const dates = monthEntries.map(e => e.dateSpent)
  const activitiesBreakdown: Record<string, number> = {}
  
  for (const entry of monthEntries) {
    activitiesBreakdown[entry.activity] = Math.round(((activitiesBreakdown[entry.activity] || 0) + entry.units) * 100) / 100
  }
  
  return {
    totalRecords: monthEntries.length,
    totalHours: Math.round(monthEntries.reduce((sum, e) => sum + e.units, 0) * 100) / 100,
    dateRange: {
      from: dates.length ? new Date(Math.min(...dates.map(d => d.getTime()))) : new Date(),
      to: dates.length ? new Date(Math.max(...dates.map(d => d.getTime()))) : new Date(),
    },
    uniqueDates: new Set(monthEntries.map(e => e.dateSpent.toISOString().split('T')[0])).size,
    activitiesBreakdown,
    testingRecords: monthEntries.filter(e => e.activity === 'Testing').length,
    testDesignRecords: monthEntries.filter(e => e.activity === 'Test Design').length,
    supplementaryRecords: monthEntries.filter(e => !PRIMARY_ACTIVITIES.includes(e.activity as any)).length,
  }
}

function generateValidationReport(
  entries: TimesheetEntry[],
  globalIssues: ValidationIssue[],
  dailyValidations: DailyHoursValidation[],
  taskMappings: TaskMapping[],
  dayAttendance: DayAttendance[]
): ValidationReport {
  const allIssues = [...globalIssues, ...entries.flatMap(e => e.validationIssues)]
  
  const errors = allIssues.filter(i => i.type === 'error')
  const warnings = allIssues.filter(i => i.type === 'warning')
  const infos = allIssues.filter(i => i.type === 'info')
  
  const dailyHoursIssues = dailyValidations.filter(d => !d.isExempt && d.status !== 'valid').length
  const unmappedTaskIds = taskMappings.filter(t => t.requiresTaskId && !t.userTaskId).length
  const unconfirmedAttendance = dayAttendance.filter(d => d.requiresConfirmation).length
  
  return {
    errors, warnings, infos,
    isValid: errors.length === 0,
    canApprove: errors.length === 0 && dailyHoursIssues === 0 && unconfirmedAttendance === 0,
    dailyHoursIssues,
    unmappedTaskIds,
    unconfirmedAttendance,
    hasUnconfirmedDates: unconfirmedAttendance > 0,
  }
}

// Full month names for filename generation
const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

/**
 * Sanitize a string for use in filenames
 * Removes or replaces invalid characters
 */
export function sanitizeFilename(str: string): string {
  return str
    .replace(/[<>:"/\\|?*]/g, '') // Remove invalid filename characters
    .replace(/\s+/g, '_')          // Replace spaces with underscores
    .replace(/_{2,}/g, '_')        // Replace multiple underscores with single
    .replace(/^_|_$/g, '')         // Remove leading/trailing underscores
    .trim()
}

/**
 * Generate standardized timesheet filename
 * Format: EmployeeID_Timesheet_Month_Year.xlsx
 * Example: EMP1024_Timesheet_November_2026.xlsx
 */
export function generateTimesheetFilename(
  employeeId: string,
  month: number,
  year: number
): string {
  const sanitizedEmployeeId = sanitizeFilename(employeeId)
  const monthName = FULL_MONTH_NAMES[month]
  
  if (!sanitizedEmployeeId) {
    throw new Error('Employee ID is required for filename generation')
  }
  
  return `${sanitizedEmployeeId}_Timesheet_${monthName}_${year}.xlsx`
}

export async function exportToExcel(
  entries: TimesheetEntry[],
  summary: ProcessingSummary,
  employeeCode: string,
  month: number,
  year: number
): Promise<Blob> {
  for (const entry of entries) {
    if (entry.absenceMarking || entry.hasUnresolvedAllocation) continue
    const error = taskIdError(entry.taskId || '')
    if (error) throw new Error(error)
  }
  const XLSX = await import('xlsx')
  const XLSXStyle = await import('xlsx-js-style').then(m => m.default).catch(() => XLSX)
  
  const wb = XLSX.utils.book_new()
  
  const rows: any[][] = [
    ['Date', 'Module', 'Activity', 'Task ID', 'Task Details', 'Hours', 'Task Type', 'Absence Marking', 'Employee Code'],
  ]
  
  for (const [index, entry] of entries.entries()) {
    // Task Type should only be Testing or Documentation, not Saturday/Sunday/Leave
    const taskType = (entry.taskType === 'Testing' || entry.taskType === 'Documentation') ? entry.taskType : ''
    
    rows.push([
      entry.dateFormatted,
      entry.module,
      entry.subject || entry.taskDetails,
      entry.taskId,
      entry.taskDetails,
      entry.hours ? Number(entry.hours.toFixed(2)) : (entry.absenceMarking ? 0 : ''),
      taskType,
      entry.absenceMarking || '',
      index === 0 ? employeeCode : '',
    ])
  }
  
  const ws = XLSX.utils.aoa_to_sheet(rows)
  for (let row = 1; row < rows.length; row++) {
    const cell = ws[XLSX.utils.encode_cell({ r: row, c: 3 })]
    if (cell) {
      cell.t = 's'
      cell.z = '@'
    }
  }
  
  ws['!cols'] = [
    { wch: 12 }, { wch: 18 }, { wch: 60 }, { wch: 12 },
    { wch: 80 }, { wch: 8 }, { wch: 18 }, { wch: 16 }, { wch: 14 },
  ]
  
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  
  const buffer = XLSXStyle.write(wb, { bookType: 'xlsx', type: 'array' })
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
