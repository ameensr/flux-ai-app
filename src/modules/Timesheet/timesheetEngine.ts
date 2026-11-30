// src/modules/Timesheet/timesheetEngine.ts
import type {
  SourceWorkLogEntry, TimesheetEntry, ProcessingResult, ProcessingSummary,
  SourceStats, ValidationReport, ValidationIssue, TaskMapping,
  DailyHoursValidation, UnresolvedAllocation,
} from './types'
import { PRIMARY_ACTIVITIES, EXPECTED_DAILY_HOURS, activityRequiresTaskId, parseLoggedFor, generateMappingKey } from './types'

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

// Balanced normalization to 0.5-hour increments preserving daily total
export function normalizeHours(hours: number[]): { normalized: number[]; adjustments: number[]; success: boolean } {
  if (hours.length === 0) return { normalized: [], adjustments: [], success: true }
  
  const originalTotal = hours.reduce((sum, h) => sum + h, 0)
  const roundedTotal = Math.round(originalTotal * 100) / 100
  
  // Check if total is divisible by 0.5
  const totalDivisible = Math.abs((roundedTotal * 2) - Math.round(roundedTotal * 2)) < 0.001
  
  if (!totalDivisible) {
    // Cannot fully normalize - return original with no changes
    return {
      normalized: hours.map(h => Math.round(h * 100) / 100),
      adjustments: hours.map(() => 0),
      success: false,
    }
  }
  
  // Round each to nearest 0.5
  const rounded = hours.map(h => Math.round(h * 2) / 2)
  const roundedSum = rounded.reduce((sum, h) => sum + h, 0)
  let diff = Math.round((roundedTotal - roundedSum) * 2) / 2 // Difference in 0.5 increments
  
  if (Math.abs(diff) < 0.001) {
    // Already balanced
    return {
      normalized: rounded,
      adjustments: hours.map((h, i) => Math.round((rounded[i] - h) * 100) / 100),
      success: true,
    }
  }
  
  // Calculate rounding errors and sort by largest remainder
  const errors = hours.map((h, i) => ({
    index: i,
    original: h,
    rounded: rounded[i],
    error: h - rounded[i], // Positive = rounded down, negative = rounded up
  }))
  
  // Sort by error magnitude (largest first for adjustment)
  if (diff > 0) {
    // Need to add hours - prioritize entries that were rounded down the most
    errors.sort((a, b) => b.error - a.error)
  } else {
    // Need to subtract hours - prioritize entries that were rounded up the most
    errors.sort((a, b) => a.error - b.error)
  }
  
  const result = [...rounded]
  const step = diff > 0 ? 0.5 : -0.5
  let idx = 0
  
  while (Math.abs(diff) >= 0.25 && idx < errors.length) {
    const entry = errors[idx]
    const newVal = result[entry.index] + step
    
    // Don't reduce below 0.5 for positive entries, don't go negative
    if (newVal >= 0.5 || (newVal >= 0 && hours[entry.index] < 0.5)) {
      result[entry.index] = newVal
      diff -= step
    }
    idx++
  }
  
  return {
    normalized: result,
    adjustments: hours.map((h, i) => Math.round((result[i] - h) * 100) / 100),
    success: Math.abs(diff) < 0.001,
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
    const parsedRef = parseLoggedFor(loggedForStr)
    const mappingKey = generateMappingKey(projectStr, parsedRef)
    
    entries.push({
      dateSpent: date,
      dateSerial,
      user: String(user),
      activity: String(activity),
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
  taskIdMap: Map<string, string> = new Map()
): ProcessingResult {
  const validationIssues: ValidationIssue[] = []
  const unresolvedAllocations: UnresolvedAllocation[] = []
  
  // Filter entries for target month
  const monthEntries = sourceEntries.filter(entry => {
    const d = entry.dateSpent
    return d.getMonth() === targetMonth && d.getFullYear() === targetYear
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
  
  const timesheetEntries: TimesheetEntry[] = []
  const dailyValidations: DailyHoursValidation[] = []
  let totalSupplementaryMerged = 0
  
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
  
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(targetYear, targetMonth, day)
    const dateKey = date.toISOString().split('T')[0]
    const dayEntries = entriesByDate.get(dateKey) || []
    const dateFormatted = formatDate(date)
    
    const isSat = isSaturday(date)
    const isSun = isSunday(date)
    const isWknd = isSat || isSun
    
    if (dayEntries.length === 0) {
      if (isWknd) {
        timesheetEntries.push(createAbsenceEntry(date, dateFormatted, isSat ? 'Saturday' : 'Sunday', isWknd))
        dailyValidations.push({
          date, dateFormatted, expectedHours: 0, actualHours: 0, originalHours: 0, difference: 0,
          status: 'valid', isExempt: true, isNormalized: false, normalizationApplied: false,
          breakdown: { testingHours: 0, documentationHours: 0, supplementaryMerged: 0 },
          sourceActivities: [],
        })
      } else {
        timesheetEntries.push(createAbsenceEntry(date, dateFormatted, 'Leave', false))
        dailyValidations.push({
          date, dateFormatted, expectedHours: EXPECTED_DAILY_HOURS, actualHours: 0, originalHours: 0, difference: -EXPECTED_DAILY_HOURS,
          status: 'insufficient', isExempt: true, isNormalized: false, normalizationApplied: false,
          breakdown: { testingHours: 0, documentationHours: 0, supplementaryMerged: 0 },
          sourceActivities: [],
        })
      }
      continue
    }
    
    const testingEntries = dayEntries.filter(e => e.activity === 'Testing')
    const testDesignEntries = dayEntries.filter(e => e.activity === 'Test Design')
    const supplementaryEntries = dayEntries.filter(e => !PRIMARY_ACTIVITIES.includes(e.activity as any))
    
    const totalSupplementaryHours = supplementaryEntries.reduce((sum, e) => sum + e.units, 0)
    const totalTestingHours = testingEntries.reduce((sum, e) => sum + e.units, 0)
    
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
          normalizationAdjustment: 0,
          isNormalized: false,
          taskType: 'Testing',
          isWeekend: isWknd, isLeave: false, isHoliday: false,
          supplementaryHoursMerged: supplementaryToMerge,
          sourceEntries: [entry, ...supplementaryEntries.map(e => ({ ...e }))],
          validationIssues: [],
          manuallyEdited: false,
          hasUnresolvedAllocation: false,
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
        normalizationAdjustment: 0,
        isNormalized: false,
        taskType: 'Documentation',
        isWeekend: isWknd, isLeave: false, isHoliday: false,
        supplementaryHoursMerged: 0,
        sourceEntries: [entry],
        validationIssues: [],
        manuallyEdited: false,
        hasUnresolvedAllocation: false,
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
        normalizationAdjustment: 0,
        isNormalized: false,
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
      })
    }
    
    // Get day's work entries for normalization
    const dayWorkEntries = timesheetEntries.filter(e => e.dateFormatted === dateFormatted && !e.isWeekend && !e.isLeave)
    
    // Apply balanced normalization to day's entries
    if (dayWorkEntries.length > 0) {
      const originalHoursArr = dayWorkEntries.map(e => e.hoursBeforeNormalization)
      const { normalized, adjustments, success } = normalizeHours(originalHoursArr)
      
      for (let i = 0; i < dayWorkEntries.length; i++) {
        dayWorkEntries[i].hours = normalized[i]
        dayWorkEntries[i].normalizationAdjustment = adjustments[i]
        dayWorkEntries[i].isNormalized = Math.abs(adjustments[i]) > 0.001
      }
    }
    
    // Daily validation
    const dayTimesheetEntries = timesheetEntries.filter(e => e.dateFormatted === dateFormatted && !e.isWeekend && !e.isLeave)
    const actualDayHours = dayTimesheetEntries.reduce((sum, e) => sum + e.hours, 0)
    const originalDayHours = dayTimesheetEntries.reduce((sum, e) => sum + e.hoursBeforeNormalization, 0)
    const roundedActual = Math.round(actualDayHours * 100) / 100
    const difference = Math.round((roundedActual - EXPECTED_DAILY_HOURS) * 100) / 100
    const wasNormalized = dayTimesheetEntries.some(e => e.isNormalized)
    
    dailyValidations.push({
      date, dateFormatted,
      expectedHours: isWknd ? 0 : EXPECTED_DAILY_HOURS,
      actualHours: roundedActual,
      originalHours: Math.round(originalDayHours * 100) / 100,
      difference,
      status: isWknd ? 'valid' : (Math.abs(difference) < 0.01 ? 'valid' : (difference < 0 ? 'insufficient' : 'excess')),
      isExempt: isWknd,
      isNormalized: wasNormalized,
      normalizationApplied: wasNormalized,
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
  const summary = calculateSummary(timesheetEntries, dailyValidations, taskMappings, totalSupplementaryMerged)
  const sourceStats = calculateSourceStats(sourceEntries, monthEntries)
  const validationReport = generateValidationReport(timesheetEntries, validationIssues, dailyValidations, taskMappings)
  
  return {
    entries: timesheetEntries,
    summary,
    validationReport,
    sourceStats,
    taskMappings,
    dailyValidations,
    unresolvedAllocations,
  }
}

function createAbsenceEntry(date: Date, dateFormatted: string, type: 'Saturday' | 'Sunday' | 'Leave' | 'Public Holiday', isWknd: boolean): TimesheetEntry {
  return {
    date, dateFormatted,
    module: '', mappingKey: '', subject: '', taskId: '', taskDetails: '',
    hours: 0,
    originalHours: 0,
    hoursBeforeNormalization: 0,
    normalizationAdjustment: 0,
    isNormalized: false,
    taskType: type,
    absenceMarking: type,
    isWeekend: isWknd,
    isLeave: type === 'Leave',
    isHoliday: type === 'Public Holiday',
    supplementaryHoursMerged: 0,
    sourceEntries: [],
    validationIssues: [],
    manuallyEdited: false,
    hasUnresolvedAllocation: false,
  }
}

function calculateSummary(
  entries: TimesheetEntry[],
  dailyValidations: DailyHoursValidation[],
  taskMappings: TaskMapping[],
  supplementaryMerged: number
): ProcessingSummary {
  const workEntries = entries.filter(e => !e.isWeekend && !e.isLeave && !e.isHoliday)
  const workingDays = dailyValidations.filter(d => !d.isExempt).length
  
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
  taskMappings: TaskMapping[]
): ValidationReport {
  const allIssues = [...globalIssues, ...entries.flatMap(e => e.validationIssues)]
  
  const errors = allIssues.filter(i => i.type === 'error')
  const warnings = allIssues.filter(i => i.type === 'warning')
  const infos = allIssues.filter(i => i.type === 'info')
  
  const dailyHoursIssues = dailyValidations.filter(d => !d.isExempt && d.status !== 'valid').length
  const unmappedTaskIds = taskMappings.filter(t => t.requiresTaskId && !t.userTaskId).length
  
  return {
    errors, warnings, infos,
    isValid: errors.length === 0,
    canApprove: errors.length === 0 && dailyHoursIssues === 0,
    dailyHoursIssues,
    unmappedTaskIds,
  }
}

export async function exportToExcel(
  entries: TimesheetEntry[],
  summary: ProcessingSummary,
  employeeCode: string,
  month: number,
  year: number
): Promise<Blob> {
  const XLSX = await import('xlsx')
  const XLSXStyle = await import('xlsx-js-style').then(m => m.default).catch(() => XLSX)
  
  const wb = XLSX.utils.book_new()
  
  const rows: any[][] = [
    ['Date', 'Module', 'Activity', 'Task ID', 'Task Details', 'Hours', 'Task Type', 'Absence Marking', 'Employee Code'],
  ]
  
  for (const entry of entries) {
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
      entry.employeeCode || employeeCode,
    ])
  }
  
  const ws = XLSX.utils.aoa_to_sheet(rows)
  
  ws['!cols'] = [
    { wch: 12 }, { wch: 18 }, { wch: 60 }, { wch: 12 },
    { wch: 80 }, { wch: 8 }, { wch: 18 }, { wch: 16 }, { wch: 14 },
  ]
  
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  
  const buffer = XLSXStyle.write(wb, { bookType: 'xls', type: 'array' })
  return new Blob([buffer], { type: 'application/vnd.ms-excel' })
}
