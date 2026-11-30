// src/modules/Timesheet/store.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  TimesheetEntry, TimesheetDraft, TimesheetTemplate, TimesheetReference,
  ProcessingResult, SourceWorkLogEntry, GenerationStep, TaskMapping,
  DailyHoursValidation,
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
  saveDraft: () => void
  loadDraft: (draftId: string) => void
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
  { id: 'period', label: 'Reporting Period', status: 'pending' },
  { id: 'upload', label: 'Upload Source Work Log', status: 'pending' },
  { id: 'process', label: 'Process Activities', status: 'pending' },
  { id: 'taskMapping', label: 'Task ID Mapping', status: 'pending' },
  { id: 'preview', label: 'Preview & Review', status: 'pending' },
  { id: 'export', label: 'Approve & Export', status: 'pending' },
]

const currentDate = new Date()

const STORAGE_KEY = 'timesheet-store'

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
    if (userTaskId) newSaved.set(mappingKey, userTaskId)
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

  saveDraft: () => {
    const { entries, taskMappings, selectedMonth, selectedYear, sourceFileName, selectedTemplate, currentDraft, drafts } = get()
    const draft: TimesheetDraft = {
      id: currentDraft?.id || crypto.randomUUID(),
      userId: '',
      month: selectedMonth,
      year: selectedYear,
      status: 'draft',
      entries,
      taskMappings,
      sourceFileName,
      templateId: selectedTemplate?.id,
      createdAt: currentDraft?.createdAt || new Date(),
      updatedAt: new Date(),
    }
    const existingIdx = drafts.findIndex(d => d.id === draft.id)
    const newDrafts = existingIdx >= 0 ? drafts.map((d, i) => i === existingIdx ? draft : d) : [...drafts, draft]
    set({ currentDraft: draft, drafts: newDrafts })
  },

  loadDraft: (draftId) => {
    const { drafts } = get()
    const draft = drafts.find(d => d.id === draftId)
    if (draft) {
      set({
        currentDraft: draft,
        entries: draft.entries,
        taskMappings: draft.taskMappings,
        selectedMonth: draft.month,
        selectedYear: draft.year,
        sourceFileName: draft.sourceFileName,
      })
    }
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
    currentDraft: null,
  }),

  getTaskIdMap: () => {
    const { taskMappings, savedTaskIdMappings } = get()
    const map = new Map(savedTaskIdMappings)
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
