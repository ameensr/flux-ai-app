// src/modules/Timesheet/store.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import { recoverDraftSourceEntries } from './recoverDraftSourceEntries'
import { isValidTaskId } from './taskIdValidation'
import type {
  TimesheetEntry, TimesheetDraft, TimesheetTemplate, TimesheetReference,
  ProcessingResult, SourceWorkLogEntry, GenerationStep, TaskMapping,
  DailyHoursValidation, DayAttendance, ManualWorkEntry, AttendanceStatus,
} from './types'

interface TimesheetState {
  currentStep: number
  steps: GenerationStep[]
  selectedMonth: number
  selectedYear: number
  employeeId: string
  sourceFile: File | null
  sourceFileName: string
  sourceEntries: SourceWorkLogEntry[]
  sourceStats: { totalRecords: number; totalHours: number; dateRange: string } | null
  selectedTemplate: TimesheetTemplate | null
  activeReference: TimesheetReference | null
  isProcessing: boolean
  processingProgress: number
  processingMessage: string
  processingResult: ProcessingResult | null
  entries: TimesheetEntry[]
  taskMappings: TaskMapping[]
  dailyValidations: DailyHoursValidation[]
  dayAttendance: DayAttendance[]
  manualEntries: ManualWorkEntry[]
  currentDraft: TimesheetDraft | null
  drafts: TimesheetDraft[]
  templates: TimesheetTemplate[]
  references: TimesheetReference[]
  history: TimesheetDraft[]
  savedTaskIdMappings: Map<string, string> // mappingKey -> userTaskId

  setStep: (step: number) => void
  nextStep: () => void
  prevStep: () => void
  setStepStatus: (stepId: string, status: GenerationStep['status'], message?: string) => void
  setSelectedPeriod: (month: number, year: number) => void
  setEmployeeId: (id: string) => void
  setSourceFile: (file: File | null) => void
  setSourceEntries: (entries: SourceWorkLogEntry[]) => void
  setSourceStats: (stats: { totalRecords: number; totalHours: number; dateRange: string } | null) => void
  setSelectedTemplate: (template: TimesheetTemplate | null) => void
  setActiveReference: (reference: TimesheetReference | null) => void
  setProcessing: (isProcessing: boolean, progress?: number, message?: string) => void
  setProcessingResult: (result: ProcessingResult | null) => void
  setEntries: (entries: TimesheetEntry[]) => void
  updateEntry: (index: number, updates: Partial<TimesheetEntry>) => void
  setTaskMappings: (mappings: TaskMapping[]) => void
  updateTaskMapping: (mappingKey: string, userTaskId: string) => void
  setCurrentDraft: (draft: TimesheetDraft | null) => void
  
  // Attendance management
  setDayAttendance: (attendance: DayAttendance[]) => void
  confirmAttendance: (dateKey: string, status: AttendanceStatus, note?: string) => void
  addManualEntry: (entry: ManualWorkEntry) => void
  updateManualEntry: (entryId: string, updates: Partial<ManualWorkEntry>) => void
  removeManualEntry: (entryId: string) => void
  getConfirmedAttendanceMap: () => Map<string, DayAttendance>
  
  saveDraft: () => Promise<void>
  deleteDraft: (draftId: string) => Promise<void>
  clearDrafts: () => Promise<void>
  resetAllData: () => Promise<void>
  loadDraft: (draftId: string) => void
  loadDraftsFromDb: () => Promise<void>
  addTemplate: (template: TimesheetTemplate) => void
  removeTemplate: (templateId: string) => void
  setDefaultTemplate: (templateId: string) => void
  addReference: (reference: TimesheetReference) => void
  approveReference: (referenceId: string) => void
  reset: () => void
  getTaskIdMap: () => Map<string, string>
  
  // Legacy compatibility
  subjectMappings: TaskMapping[]
  setSubjectMappings: (mappings: TaskMapping[]) => void
  updateSubjectTaskId: (subject: string, project: string, taskId: string) => void
  getSubjectTaskIdMap: () => Map<string, string>
}

const initialSteps: GenerationStep[] = [
  { id: 'upload', label: 'Upload', status: 'pending' },
  { id: 'review', label: 'Review', status: 'pending' },
  { id: 'taskMapping', label: 'Map Tasks', status: 'pending' },
  { id: 'export', label: 'Export', status: 'pending' },
]

const currentDate = new Date()

const STORAGE_KEY = 'timesheet-store'
let lastDraftSave: Promise<void> = Promise.resolve()
let draftListRevision = 0

async function deleteDraftRows(draftId?: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('User not authenticated')

  let query = supabase.from('timesheet_drafts').delete().eq('user_id', user.id)
  if (draftId) query = query.eq('id', draftId)
  const { error } = await query
  if (error) throw error
}

export const useTimesheetStore = create<TimesheetState>()(
  persist(
    (set, get) => ({
  currentStep: 0,
  steps: [...initialSteps],
  selectedMonth: currentDate.getMonth(),
  selectedYear: currentDate.getFullYear(),
  employeeId: '',
  sourceFile: null,
  sourceFileName: '',
  sourceEntries: [],
  sourceStats: null,
  selectedTemplate: null,
  activeReference: null,
  isProcessing: false,
  processingProgress: 0,
  processingMessage: '',
  processingResult: null,
  entries: [],
  taskMappings: [],
  dailyValidations: [],
  dayAttendance: [],
  manualEntries: [],
  currentDraft: null,
  drafts: [],
  templates: [],
  references: [],
  history: [],
  savedTaskIdMappings: new Map(),

  // Legacy compatibility
  get subjectMappings() { return get().taskMappings },

  setStep: (step) => set({ currentStep: step }),

  nextStep: () => {
    const { currentStep, steps } = get()
    if (currentStep < steps.length - 1) {
      const newSteps = [...steps]
      newSteps[currentStep].status = 'completed'
      if (currentStep + 1 < steps.length) newSteps[currentStep + 1].status = 'active'
      set({ currentStep: currentStep + 1, steps: newSteps })
    }
  },

  prevStep: () => {
    const { currentStep, steps } = get()
    if (currentStep > 0) {
      const newSteps = [...steps]
      newSteps[currentStep].status = 'pending'
      newSteps[currentStep - 1].status = 'active'
      set({ currentStep: currentStep - 1, steps: newSteps })
    }
  },

  setStepStatus: (stepId, status, message) => {
    const { steps } = get()
    set({ steps: steps.map(s => s.id === stepId ? { ...s, status, message } : s) })
  },

  setSelectedPeriod: (month, year) => set({ selectedMonth: month, selectedYear: year }),
  setEmployeeId: (id) => set({ employeeId: id }),
  setSourceFile: (file) => set({ sourceFile: file, sourceFileName: file?.name || '' }),
  setSourceEntries: (entries) => set({ sourceEntries: entries }),
  setSourceStats: (stats) => set({ sourceStats: stats }),
  setSelectedTemplate: (template) => set({ selectedTemplate: template }),
  setActiveReference: (reference) => set({ activeReference: reference }),

  setProcessing: (isProcessing, progress = 0, message = '') => set({
    isProcessing, processingProgress: progress, processingMessage: message,
  }),

  setProcessingResult: (result) => set({
    processingResult: result,
    entries: result?.entries || [],
    taskMappings: result?.taskMappings || [],
    dailyValidations: result?.dailyValidations || [],
    dayAttendance: result?.dayAttendance || [],
  }),

  setEntries: (entries) => set({ entries }),

  updateEntry: (index, updates) => {
    const { entries } = get()
    const newEntries = [...entries]
    newEntries[index] = { ...newEntries[index], ...updates, manuallyEdited: true }
    set({ entries: newEntries })
  },

  setTaskMappings: (mappings) => set({ taskMappings: mappings }),

  updateTaskMapping: (mappingKey, userTaskId) => {
    const { taskMappings, entries, savedTaskIdMappings } = get()
    
    // Update task mapping
    const newMappings = taskMappings.map(m =>
      m.mappingKey === mappingKey ? { ...m, userTaskId } : m
    )
    
    // Update all entries with this mappingKey
    const newEntries = entries.map(e =>
      e.mappingKey === mappingKey ? { ...e, taskId: userTaskId } : e
    )
    
    // Save to persistent mappings
    const newSaved = new Map(savedTaskIdMappings)
    if (isValidTaskId(userTaskId)) newSaved.set(mappingKey, userTaskId)
    else newSaved.delete(mappingKey)
    
    set({ taskMappings: newMappings, entries: newEntries, savedTaskIdMappings: newSaved })
  },

  // Legacy compatibility methods
  setSubjectMappings: (mappings) => set({ taskMappings: mappings }),
  
  updateSubjectTaskId: (subject, project, taskId) => {
    // Find mapping by subject and project for legacy compatibility
    const { taskMappings } = get()
    const mapping = taskMappings.find(m => 
      m.sourceSubject === subject && m.sourceProject === project
    )
    if (mapping) {
      get().updateTaskMapping(mapping.mappingKey, taskId)
    }
  },

  setCurrentDraft: (draft) => set({ currentDraft: draft }),

  // Attendance management
  setDayAttendance: (attendance) => set({ dayAttendance: attendance }),
  
  confirmAttendance: (dateKey, status, note) => {
    const { dayAttendance } = get()
    const newAttendance = dayAttendance.map(d => {
      if (new Date(d.date).toISOString().split('T')[0] === dateKey) {
        const expectedHours = status === 'Working Day' ? 8 : status === 'Half Day Leave' ? 4 : 0
        return {
          ...d,
          confirmedStatus: status,
          expectedHours,
          hoursDifference: d.actualHours - expectedHours,
          requiresConfirmation: false,
          isConfirmed: true,
          confirmedAt: new Date(),
          confirmationNote: note,
        }
      }
      return d
    })
    set({ dayAttendance: newAttendance })
  },
  
  addManualEntry: (entry) => {
    const { manualEntries, dayAttendance } = get()
    const newManualEntries = [...manualEntries, entry]
    
    // Update dayAttendance to include manual entry hours
    const newAttendance = dayAttendance.map(d => {
      if (d.dateFormatted === entry.dateFormatted) {
        const dayManualHours = newManualEntries
          .filter(e => e.dateFormatted === entry.dateFormatted)
          .reduce((sum, e) => sum + e.hours, 0)
        return {
          ...d,
          actualHours: d.sourceHours + dayManualHours,
          hoursDifference: (d.sourceHours + dayManualHours) - d.expectedHours,
          manualEntries: newManualEntries.filter(e => e.dateFormatted === entry.dateFormatted),
        }
      }
      return d
    })
    
    set({ manualEntries: newManualEntries, dayAttendance: newAttendance })
  },
  
  updateManualEntry: (entryId, updates) => {
    const { manualEntries } = get()
    const newManualEntries = manualEntries.map(e =>
      e.id === entryId ? { ...e, ...updates } : e
    )
    set({ manualEntries: newManualEntries })
  },
  
  removeManualEntry: (entryId) => {
    const { manualEntries, dayAttendance } = get()
    const entryToRemove = manualEntries.find(e => e.id === entryId)
    const newManualEntries = manualEntries.filter(e => e.id !== entryId)
    
    // Update dayAttendance
    if (entryToRemove) {
      const newAttendance = dayAttendance.map(d => {
        if (d.dateFormatted === entryToRemove.dateFormatted) {
          const dayManualHours = newManualEntries
            .filter(e => e.dateFormatted === entryToRemove.dateFormatted)
            .reduce((sum, e) => sum + e.hours, 0)
          return {
            ...d,
            actualHours: d.sourceHours + dayManualHours,
            hoursDifference: (d.sourceHours + dayManualHours) - d.expectedHours,
            manualEntries: newManualEntries.filter(e => e.dateFormatted === entryToRemove.dateFormatted),
          }
        }
        return d
      })
      set({ manualEntries: newManualEntries, dayAttendance: newAttendance })
    } else {
      set({ manualEntries: newManualEntries })
    }
  },
  
  getConfirmedAttendanceMap: () => {
    const { dayAttendance } = get()
    const map = new Map<string, DayAttendance>()
    for (const d of dayAttendance) {
      if (d.isConfirmed) {
        map.set(new Date(d.date).toISOString().split('T')[0], d)
      }
    }
    return map
  },

  saveDraft: () => {
    const operation = (async () => {
    const { entries, sourceEntries, taskMappings, selectedMonth, selectedYear, sourceFileName, selectedTemplate, currentDraft, drafts, employeeId, dayAttendance, manualEntries } = get()
    
    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('User not authenticated')
    
    const matchingDraft = currentDraft?.month === selectedMonth && currentDraft?.year === selectedYear && currentDraft?.status === 'draft'
      ? currentDraft
      : drafts.find(d => d.month === selectedMonth && d.year === selectedYear && d.status === 'draft')
    let existingDraftRow: { id: string; created_at: string } | null = null
    if (!matchingDraft) {
      const { data, error } = await supabase.from('timesheet_drafts')
        .select('id, created_at')
        .eq('user_id', user.id)
        .eq('month', selectedMonth)
        .eq('year', selectedYear)
        .eq('status', 'draft')
        .maybeSingle()
      if (error) throw error
      existingDraftRow = data
    }
    const draftId = matchingDraft?.id || existingDraftRow?.id || crypto.randomUUID()
    const now = new Date()
    const draftSourceEntries = sourceEntries.map(entry => ({ ...entry, rawRow: {} }))
    
    // Upsert to Supabase
    const { error } = await supabase
      .from('timesheet_drafts')
      .upsert({
        id: draftId,
        user_id: user.id,
        month: selectedMonth,
        year: selectedYear,
        status: 'draft',
        entries: JSON.stringify({ entries, sourceEntries: draftSourceEntries, taskMappings, dayAttendance, manualEntries, employeeId }),
        source_file_name: sourceFileName || null,
        template_id: selectedTemplate?.id || null,
        processing_summary: {},
        validation_report: {},
        updated_at: now.toISOString(),
      }, { onConflict: 'id' })
    
    if (error) throw error
    
    const draft: TimesheetDraft = {
      id: draftId,
      userId: user.id,
      employeeId: employeeId || matchingDraft?.employeeId || '',
      month: selectedMonth,
      year: selectedYear,
      status: 'draft',
      entries,
      sourceEntries: draftSourceEntries,
      taskMappings,
      dayAttendance,
      manualEntries,
      sourceFileName,
      templateId: selectedTemplate?.id,
      createdAt: matchingDraft?.createdAt || (existingDraftRow ? new Date(existingDraftRow.created_at) : now),
      updatedAt: now,
    }
    const latestDrafts = get().drafts
    const existingIdx = latestDrafts.findIndex(d => d.id === draft.id)
    const newDrafts = existingIdx >= 0 ? latestDrafts.map((d, i) => i === existingIdx ? draft : d) : [...latestDrafts, draft]
    set({ currentDraft: draft, drafts: newDrafts })
    })()
    lastDraftSave = operation
    return operation
  },

  deleteDraft: async (draftId) => {
    await lastDraftSave.catch(() => {})
    await deleteDraftRows(draftId)
    draftListRevision++
    if (get().currentDraft?.id === draftId) get().reset()
    set({ drafts: get().drafts.filter(draft => draft.id !== draftId) })
  },

  clearDrafts: async () => {
    await lastDraftSave.catch(() => {})
    await deleteDraftRows()
    draftListRevision++
    get().reset()
    set({ drafts: [] })
  },

  resetAllData: async () => {
    await lastDraftSave.catch(() => {})
    await deleteDraftRows()
    draftListRevision++
    get().reset()
    set({
      employeeId: '', drafts: [], savedTaskIdMappings: new Map(),
      templates: [], references: [], history: [], selectedTemplate: null, activeReference: null,
      selectedMonth: new Date().getMonth(), selectedYear: new Date().getFullYear(),
    })
  },

  loadDraft: (draftId) => {
    const { drafts, steps } = get()
    const draft = drafts.find(d => d.id === draftId)
    if (draft) {
      // Mark first step as completed, set to review step
      const newSteps = [...steps]
      newSteps[0].status = 'completed'
      newSteps[1].status = 'active'
      
      // Calculate summary from entries
      const totalHours = draft.entries.reduce((sum, e) => sum + (e.hours || 0), 0)
      const workingEntries = draft.entries.filter(e => !e.isWeekend && !e.isLeave && !e.isHoliday)
      const workingDays = new Set(workingEntries.map(e => e.dateFormatted)).size
      
      set({
        currentStep: 1, // Go to Review step
        steps: newSteps,
        currentDraft: draft,
        sourceFile: null,
        entries: draft.entries,
        sourceEntries: draft.sourceEntries?.length
          ? draft.sourceEntries.map(entry => ({ ...entry, dateSpent: new Date(entry.dateSpent) }))
          : recoverDraftSourceEntries(draft.entries),
        taskMappings: draft.taskMappings,
        dayAttendance: draft.dayAttendance || [],
        manualEntries: draft.manualEntries || [],
        selectedMonth: draft.month,
        selectedYear: draft.year,
        sourceFileName: draft.sourceFileName || 'Loaded from draft',
        employeeId: draft.employeeId || '',
        // Create a minimal processingResult so UI shows data
        processingResult: {
          entries: draft.entries,
          taskMappings: draft.taskMappings,
          dayAttendance: draft.dayAttendance || [],
          dailyValidations: [],
          unresolvedAllocations: [],
          sourceStats: {
            totalRecords: draft.entries.length,
            totalHours,
            dateRange: { from: new Date(), to: new Date() },
            uniqueDates: workingDays,
            activitiesBreakdown: {},
            testingRecords: 0,
            testDesignRecords: 0,
            supplementaryRecords: 0,
          },
          attendanceSummary: {
            totalCalendarDays: 0,
            confirmedWorkingDays: workingDays,
            saturdays: 0,
            sundays: 0,
            fullDayLeave: draft.entries.filter(e => e.isLeave).length,
            halfDayLeave: 0,
            publicHolidays: 0,
            compensatoryOff: 0,
            missingSourceDates: 0,
            unconfirmedDates: 0,
            incompleteDays: 0,
            manualEntryCount: 0,
            expectedMonthlyHours: totalHours,
            originalSourceHours: totalHours,
            manuallyAddedHours: 0,
            finalActualHours: totalHours,
            remainingDiscrepancy: 0,
          },
          summary: {
            totalTaskEntries: draft.entries.length,
            actualWorkingHours: totalHours,
            expectedWorkingHours: totalHours,
            workingDays,
            leaveDays: draft.entries.filter(e => e.isLeave).length,
            weekendDays: draft.entries.filter(e => e.isWeekend).length,
            totalTestingHours: draft.entries.filter(e => e.taskType === 'Testing').reduce((s, e) => s + (e.hours || 0), 0),
            totalDocumentationHours: draft.entries.filter(e => e.taskType === 'Documentation').reduce((s, e) => s + (e.hours || 0), 0),
            supplementaryHoursMerged: 0,
            daysAt8Hours: 0,
            daysBelow8Hours: 0,
            daysAbove8Hours: 0,
            missingHours: 0,
            excessHours: 0,
            unmappedTasks: 0,
            unresolvedAllocations: 0,
          },
          validationReport: {
            canApprove: true,
            isValid: true,
            errors: [],
            warnings: [],
            infos: [],
            dailyHoursIssues: 0,
            unmappedTaskIds: 0,
            unconfirmedAttendance: 0,
            hasUnconfirmedDates: false,
          },
        },
        sourceStats: {
          totalRecords: draft.entries.length,
          totalHours,
          dateRange: 'Loaded from draft',
        },
      })
    }
  },

  loadDraftsFromDb: async () => {
    const revision = draftListRevision
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    
    const { data, error } = await supabase
      .from('timesheet_drafts')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
    
    if (error || !data) return
    
    const drafts: TimesheetDraft[] = data.map(row => {
      const parsed = typeof row.entries === 'string' ? JSON.parse(row.entries) : row.entries
      return {
        id: row.id,
        userId: row.user_id,
        employeeId: parsed.employeeId || '',
        month: row.month,
        year: row.year,
        status: row.status,
        entries: parsed.entries || [],
        sourceEntries: parsed.sourceEntries || [],
        taskMappings: parsed.taskMappings || [],
        dayAttendance: parsed.dayAttendance || [],
        manualEntries: parsed.manualEntries || [],
        sourceFileName: row.source_file_name || '',
        templateId: row.template_id,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
      }
    })
    if (revision === draftListRevision) set({ drafts })
  },

  addTemplate: (template) => set(s => ({ templates: [...s.templates, template] })),
  removeTemplate: (templateId) => set(s => ({
    templates: s.templates.filter(t => t.id !== templateId),
    selectedTemplate: s.selectedTemplate?.id === templateId ? null : s.selectedTemplate,
  })),
  setDefaultTemplate: (templateId) => set(s => ({
    templates: s.templates.map(t => ({ ...t, isDefault: t.id === templateId })),
  })),
  addReference: (reference) => set(s => ({ references: [...s.references, reference] })),
  approveReference: (referenceId) => {
    const { references } = get()
    const updated = references.map(r => ({ ...r, isApproved: r.id === referenceId, approvedAt: r.id === referenceId ? new Date() : r.approvedAt }))
    set({ references: updated, activeReference: updated.find(r => r.id === referenceId) || null })
  },

  reset: () => set({
    currentStep: 0,
    steps: [...initialSteps],
    sourceFile: null,
    sourceFileName: '',
    sourceEntries: [],
    sourceStats: null,
    isProcessing: false,
    processingProgress: 0,
    processingMessage: '',
    processingResult: null,
    entries: [],
    taskMappings: [],
    dailyValidations: [],
    dayAttendance: [],
    manualEntries: [],
    currentDraft: null,
  }),

  getTaskIdMap: () => {
    const { taskMappings, savedTaskIdMappings } = get()
    const map = new Map([...savedTaskIdMappings].filter(([, id]) => isValidTaskId(id)))
    for (const m of taskMappings) {
      if (m.userTaskId) map.set(m.mappingKey, m.userTaskId)
    }
    return map
  },

  // Legacy compatibility
  getSubjectTaskIdMap: () => get().getTaskIdMap(),
}),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
        employeeId: state.employeeId,
        drafts: state.drafts,
        savedTaskIdMappings: Array.from(state.savedTaskIdMappings.entries()),
      }),
      onRehydrateStorage: () => (state) => {
        // Convert savedTaskIdMappings back to Map after rehydration
        if (state && Array.isArray(state.savedTaskIdMappings)) {
          state.savedTaskIdMappings = new Map(state.savedTaskIdMappings as any)
        }
      },
    }
  )
)
