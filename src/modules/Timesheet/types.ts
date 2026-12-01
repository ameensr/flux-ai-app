// src/modules/Timesheet/types.ts

// Parsed source reference from "Logged for" column
export interface ParsedSourceReference {
  referenceType: string // Task, Sub-Task, Testing, Bug, etc.
  referenceId: string | null // The numeric ID after #
  subject: string // Full subject after the colon
  originalLoggedFor: string // Complete original value
}

export interface SourceWorkLogEntry {
  dateSpent: Date
  dateSerial: number
  user: string
  activity: string // Testing, Test Design, Meeting/Discussion, etc.
  rawActivity?: string // Original Activity cell, including any Task ID text
  activityTaskIds?: string[] // Candidate IDs extracted from Activity
  loggedFor: string // Contains task reference like "Sub-Task #16670: Description"
  comment: string
  project: string
  units: number // Decimal hours (4.50 = 4 hours 30 minutes)
  costType: string
  rawRow: Record<string, any>
  // Parsed reference fields
  parsedRef: ParsedSourceReference
  mappingKey: string // Unique key for grouping: project|refType|refId
}

// Task mapping for Task ID assignment - grouped by source reference
export interface TaskMapping {
  mappingKey: string // Unique composite key
  sourceProject: string
  sourceReferenceType: string
  sourceReferenceId: string | null
  originalLoggedFor: string // First occurrence for display
  sourceSubject: string
  activities: string[] // Testing, Test Design
  entryCount: number
  totalHours: number
  testingHours: number
  documentationHours: number
  userTaskId: string // User-entered Task ID
  suggestedTaskIds?: string[] // Candidate IDs from Activity; not applied until confirmed
  requiresTaskId: boolean
  sourceRecords: { date: string; activity: string; hours: number; comment: string }[]
}

export interface DailyHoursValidation {
  date: Date
  dateFormatted: string
  expectedHours: number
  actualHours: number
  originalHours: number // Before normalization
  difference: number
  status: 'valid' | 'insufficient' | 'excess'
  isExempt: boolean // Weekend/Leave exempt from 8-hour rule
  isNormalized: boolean
  normalizationApplied: boolean // True if normalization was possible
  normalizationWarnings: string[] // Warnings if normalization couldn't be fully applied
  toleranceApplied: boolean // True if rounding tolerance was used
  toleranceAmount: number // Amount of tolerance adjustment
  dailyNormalizationAdjustment: number // Total adjustment for the day
  breakdown: {
    testingHours: number
    documentationHours: number
    supplementaryMerged: number
  }
  sourceActivities: { activity: string; hours: number }[]
}

export interface TimesheetEntry {
  date: Date
  dateFormatted: string
  module: string
  mappingKey: string // Links to TaskMapping
  subject: string // Display subject
  taskId: string // User-entered only, never auto-extracted
  taskDetails: string
  hours: number // Normalized hours (displayed and exported)
  originalHours: number // Source hours before any processing
  hoursBeforeNormalization: number // After supplementary merge, before normalization
  supplementaryAllocatedHours: number // Hours allocated from supplementary activities
  normalizationAdjustment: number // Difference: hours - hoursBeforeNormalization
  isNormalized: boolean // True if hours were adjusted
  hasNormalizationWarning: boolean // True if normalization couldn't be fully applied
  taskType: 'Testing' | 'Documentation' | 'Saturday' | 'Sunday' | 'Leave' | 'Public Holiday' | 'Half Day Leave' | 'Compensatory Off'
  absenceMarking?: string
  employeeCode?: string
  isWeekend: boolean
  isLeave: boolean
  isHoliday: boolean
  isHalfDayLeave?: boolean
  isCompensatoryOff?: boolean
  supplementaryHoursMerged: number // Hours merged from Meeting/Discussion and other activities
  sourceEntries: SourceWorkLogEntry[]
  validationIssues: ValidationIssue[]
  manuallyEdited: boolean
  hasUnresolvedAllocation: boolean // Supplementary hours without Testing task
  isManualEntry?: boolean // True if this entry was manually added by user
  attendanceStatus?: AttendanceStatus // User-confirmed attendance status
}

export interface ValidationIssue {
  type: 'error' | 'warning' | 'info'
  field: string
  message: string
  autoResolvable: boolean
  details?: Record<string, any>
}

export interface ProcessingResult {
  entries: TimesheetEntry[]
  summary: ProcessingSummary
  validationReport: ValidationReport
  sourceStats: SourceStats
  taskMappings: TaskMapping[]
  dailyValidations: DailyHoursValidation[]
  unresolvedAllocations: UnresolvedAllocation[]
  dayAttendance: DayAttendance[] // New: attendance confirmation data
  attendanceSummary: AttendanceSummary // New: attendance summary
}

export interface UnresolvedAllocation {
  date: Date
  dateFormatted: string
  activity: string
  hours: number
  comment: string
  reason: string
}

export interface ProcessingSummary {
  expectedWorkingHours: number
  actualWorkingHours: number
  totalTestingHours: number
  totalDocumentationHours: number
  supplementaryHoursMerged: number
  missingHours: number
  excessHours: number
  daysAt8Hours: number
  daysBelow8Hours: number
  daysAbove8Hours: number
  leaveDays: number
  weekendDays: number
  unmappedTasks: number
  unresolvedAllocations: number
  workingDays: number
  totalTaskEntries: number
}

export interface SourceStats {
  totalRecords: number
  totalHours: number
  dateRange: { from: Date; to: Date }
  uniqueDates: number
  activitiesBreakdown: Record<string, number>
  testingRecords: number
  testDesignRecords: number
  supplementaryRecords: number
}

export interface ValidationReport {
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  infos: ValidationIssue[]
  isValid: boolean
  canApprove: boolean
  dailyHoursIssues: number
  unmappedTaskIds: number
  unconfirmedAttendance: number // New: count of dates needing confirmation
  hasUnconfirmedDates: boolean // New: flag for blocking approval
}

export interface TimesheetTemplate {
  id: string
  name: string
  fileName: string
  uploadedAt: Date
  isDefault: boolean
  columnMapping: ColumnMapping
}

export interface TimesheetReference {
  id: string
  name: string
  fileName: string
  uploadedAt: Date
  isApproved: boolean
  approvedAt?: Date
  approvedBy?: string
  month: number
  year: number
}

export interface ColumnMapping {
  date: string
  module: string
  activity: string
  taskId: string
  taskDetails: string
  hours: string
  taskType: string
  absenceMarking?: string
  employeeCode?: string
}

export interface TimesheetDraft {
  id: string
  userId: string
  employeeId: string // Employee ID for filename generation
  month: number
  year: number
  status: 'draft' | 'pending_review' | 'approved' | 'exported'
  entries: TimesheetEntry[]
  sourceEntries?: SourceWorkLogEntry[]
  taskMappings: TaskMapping[]
  dayAttendance?: DayAttendance[] // New: save attendance confirmations
  manualEntries?: ManualWorkEntry[] // New: save manual entries
  sourceFileName: string
  templateId?: string
  createdAt: Date
  updatedAt: Date
  approvedAt?: Date
  exportedAt?: Date
}

export interface SavedTaskIdMapping {
  id: string
  userId: string
  mappingKey: string // project|refType|refId
  userTaskId: string
  lastUsed: Date
  createdAt: Date
}

export interface GenerationStep {
  id: string
  label: string
  status: 'pending' | 'active' | 'completed' | 'error'
  progress?: number
  message?: string
}

// Primary activities that generate independent entries
export const PRIMARY_ACTIVITIES = ['Testing', 'Test Design'] as const
export type PrimaryActivity = typeof PRIMARY_ACTIVITIES[number]

// Activity to Task Type mapping
export const ACTIVITY_TO_TASK_TYPE: Record<string, 'Testing' | 'Documentation'> = {
  'Testing': 'Testing',
  'Test Design': 'Documentation',
}

// All other activities are supplementary and merge into Testing
export const SUPPLEMENTARY_ACTIVITIES = ['Meeting/Discussion', 'Review', 'Analysis', 'Development', 'Support', 'Documentation', 'Training', 'Other Activity'] as const

// Check if an activity requires Task ID mapping
export function activityRequiresTaskId(activity: string): boolean {
  return PRIMARY_ACTIVITIES.includes(activity as PrimaryActivity)
}

// Parse the "Logged for" column to extract source reference
export function parseLoggedFor(loggedFor: string): ParsedSourceReference {
  const original = loggedFor.trim()
  
  // Pattern: "RefType #ID: Subject" or "RefType #ID - Subject"
  // Supports: Task, Sub-Task, Testing, Bug, Feature, Story, Epic, etc.
  const refPattern = /^([\w-]+)\s*#(\d+)\s*[:\-]\s*(.*)$/i
  const match = original.match(refPattern)
  
  if (match) {
    return {
      referenceType: match[1].trim(),
      referenceId: match[2],
      subject: match[3].trim(),
      originalLoggedFor: original,
    }
  }
  
  // Fallback: no reference pattern found
  return {
    referenceType: 'Unknown',
    referenceId: null,
    subject: original,
    originalLoggedFor: original,
  }
}

// Generate stable mapping key from parsed reference
export function generateMappingKey(project: string, parsedRef: ParsedSourceReference): string {
  const normalizedProject = project.trim().toLowerCase()
  const normalizedType = parsedRef.referenceType.toLowerCase()
  const refId = parsedRef.referenceId || `unref_${hashString(parsedRef.originalLoggedFor)}`
  return `${normalizedProject}|${normalizedType}|${refId}`
}

// Simple hash for collision-safe fallback keys
function hashString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(36)
}

export const EXPECTED_DAILY_HOURS = 8.00
export const HALF_DAY_HOURS = 4.00

// Attendance status types with expected hours
export const ATTENDANCE_STATUS = {
  'Working Day': { expectedHours: 8.00, isWorkDay: true, requiresConfirmation: false },
  'Leave': { expectedHours: 0.00, isWorkDay: false, requiresConfirmation: false },
  'Half Day Leave': { expectedHours: 4.00, isWorkDay: true, requiresConfirmation: false },
  'Saturday': { expectedHours: 0.00, isWorkDay: false, requiresConfirmation: false },
  'Sunday': { expectedHours: 0.00, isWorkDay: false, requiresConfirmation: false },
  'Public Holiday': { expectedHours: 0.00, isWorkDay: false, requiresConfirmation: false },
  'Compensatory Off': { expectedHours: 0.00, isWorkDay: false, requiresConfirmation: false },
} as const

export type AttendanceStatus = keyof typeof ATTENDANCE_STATUS

export const ABSENCE_TYPES = ['Leave', 'Public Holiday', 'Saturday', 'Sunday', 'Half Day Leave', 'Compensatory Off'] as const
export type AbsenceType = typeof ABSENCE_TYPES[number]

// Day attendance record for confirmation workflow
export interface DayAttendance {
  date: Date
  dateFormatted: string
  dayOfWeek: string // Monday, Tuesday, etc.
  dayNumber: number // 0-6 (Sunday-Saturday)
  
  // Source data
  sourceHours: number
  hasSourceRecords: boolean
  sourceRecordCount: number
  
  // Suggested vs confirmed status
  suggestedStatus: AttendanceStatus
  confirmedStatus: AttendanceStatus | null
  
  // Validation
  expectedHours: number
  actualHours: number
  hoursDifference: number
  
  // Flags
  requiresConfirmation: boolean
  isConfirmed: boolean
  isWeekend: boolean
  hasWeekendWork: boolean // Weekend with actual work records
  isIncomplete: boolean // Has records but < expected hours
  isExcess: boolean // Has records but > expected hours
  
  // Manual entries
  manualEntries: ManualWorkEntry[]
  
  // Confirmation metadata
  confirmedAt?: Date
  confirmationNote?: string
}

// Manual work entry for missing dates
export interface ManualWorkEntry {
  id: string
  date: Date
  dateFormatted: string
  project: string
  module: string
  taskReference: string // e.g., "Sub-Task #12345"
  taskSubject: string
  taskDetails: string
  taskId: string
  taskType: 'Testing' | 'Documentation'
  hours: number
  isManual: true
  createdAt: Date
}

// Attendance summary for the month
export interface AttendanceSummary {
  totalCalendarDays: number
  confirmedWorkingDays: number
  saturdays: number
  sundays: number
  fullDayLeave: number
  halfDayLeave: number
  publicHolidays: number
  compensatoryOff: number
  missingSourceDates: number
  unconfirmedDates: number
  incompleteDays: number
  manualEntryCount: number
  
  // Hours
  expectedMonthlyHours: number
  originalSourceHours: number
  manuallyAddedHours: number
  finalActualHours: number
  remainingDiscrepancy: number
}

// Decimal hours helper
export function decimalHoursToMinutes(decimalHours: number): number {
  return Math.round(decimalHours * 60)
}

export function formatDecimalHours(decimalHours: number): string {
  const totalMinutes = decimalHoursToMinutes(decimalHours)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

// Legacy compatibility - SubjectMapping is now TaskMapping
export type SubjectMapping = TaskMapping
