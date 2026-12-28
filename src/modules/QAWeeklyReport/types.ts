export type SupportStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed'

export const isSupportStatus = (status: string): status is SupportStatus => {
  return ['Open', 'In Progress', 'Resolved', 'Closed'].includes(status)
}

export interface SupportTicket {
  id: string
  taskId: string
  description: string
  assignedQA: string
  status: SupportStatus
  priority: 'Critical' | 'High' | 'Medium' | 'Low'
  remarks: string
  // Values for QA Daily Update columns mapped to "Create New" during
  // Import from DUP, keyed by the DUP column's stable internal_key (never by
  // its editable display name, so a later rename doesn't break the mapping).
  customFields?: Record<string, any>
}

export type ReleaseStatus = 'Not Started' | 'In Progress' | 'Pass' | 'Fail' | 'Blocked'

export const isReleaseStatus = (status: string): status is ReleaseStatus => {
  return ['Not Started', 'In Progress', 'Pass', 'Fail', 'Blocked'].includes(status)
}

export interface ReleaseItem {
  id: string
  taskId: string
  featureName: string
  assignee: string
  status: ReleaseStatus
  priority: 'Critical' | 'High' | 'Medium' | 'Low'
  remarks: string
  // Values for QA Daily Update columns mapped to "Create New" during
  // Import from DUP, keyed by the DUP column's stable internal_key.
  customFields?: Record<string, any>
}

export interface ProductionIssueBlock {
  productionIssues: number
  fixesForValidation: number
  escapedDefects: number
  /** Computed total — sum of the 3 fields above */
  support: number
}

export interface DefectMetrics {
  reported: number
  open: number
  fixed: number
  closed: number
}

export interface HistoricalDefectOptimization {
  previousFixedBugCount: number
  latestFixedBugCount: number
  trackingSince: string
  reducedBugs?: number
  improvementPercentage?: number
  executiveSummary?: string
}

export interface HistoricalDefect {
  id: string
  metric: string
  previous: number
  latest: number
}

export interface NextPriority {
  id: string
  title: string
  description: string
  owner: string
  dueDate: string
}

export interface TimelineNode {
  id: string
  week: string
  healthScore: number
  emails: number
  features: number
  fixes: number
  openDefects: number
  closedDefects: number
  emailChange?: string
  rawForm?: QAReportForm
}

export interface ProjectConfig {
  id?: string
  projectName: string
  projectCode: string
  description?: string
  status: 'Active' | 'Inactive'
  isActive: boolean
  createdBy?: string
  createdAt?: string
  updatedAt?: string
  deletedAt?: string | null
}

export interface QAReportForm {
  projectId?: string
  projectName: string
  reportTitle: string
  meetingWith?: string
  weekStart: string
  weekEnd: string
  subtitle: string
  supportEmails: number
  newFeatures: number
  codeFixes: number
  lastWeek: ProductionIssueBlock
  monthToDate: ProductionIssueBlock
  newFeatureTeam: string[]
  supportTeam: string[]
  automationTeam: string[]
  supportTickets: SupportTicket[]
  releaseItems: ReleaseItem[]
  releaseBugStatus?: any // ReleaseBugAnalytics — stored as JSON
  taskWiseStatus?: any // TaskWiseAnalytics — stored as JSON
  teamCapacity?: any // TeamCapacityData — stored as JSON
  defectsLastWeek: DefectMetrics
  defectsMTD: DefectMetrics
  historicalDefectOptimization?: HistoricalDefectOptimization
  historicalDefects: HistoricalDefect[]
  nextPriorities: NextPriority[]
  showHistoricalAnalytics?: boolean
  showTimeline?: boolean
  customTimeline?: TimelineNode[]
  dashboardSections?: Record<string, boolean>
  /** @deprecated Prefer supportColumnSchema — kept for backward compatibility with older saved reports */
  visibleSupportColumns?: Record<string, boolean>
  /** @deprecated Prefer releaseColumnSchema — kept for backward compatibility with older saved reports */
  visibleReleaseColumns?: Record<string, boolean>
  /** Unified Support & Exception Log column schema (builtins + Create New customs, order + visibility) */
  supportColumnSchema?: import('./qaReportColumnSchema').QAReportTableColumn[]
  /** Unified Release Testing Log column schema */
  releaseColumnSchema?: import('./qaReportColumnSchema').QAReportTableColumn[]
}

export interface SavedReport {
  id: string
  /** Supabase owner user_id of this saved row (when known). */
  userId?: string
  /** User-facing report name (editable on save / in history). Falls back to week range. */
  name?: string
  week: string
  project: string
  projectId?: string
  generatedDate: string
  createdBy: string
  markdown: string
  form: QAReportForm
  status: 'Draft' | 'Final'
}

/** Suggested name when saving — prefers form reportTitle so Header and History stay aligned. */
export function defaultReportName(
  form: Pick<QAReportForm, 'projectName' | 'reportTitle' | 'weekStart' | 'weekEnd'>,
): string {
  const title = (form.reportTitle || '').trim()
  if (title) return title

  const fmt = (d: string) => {
    if (!d) return ''
    try {
      return new Date(d.includes('T') ? d : `${d}T00:00:00`).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return d
    }
  }
  const period =
    form.weekStart && form.weekEnd
      ? `${fmt(form.weekStart)} – ${fmt(form.weekEnd)}`
      : fmt(form.weekStart) || 'Untitled week'
  const project = (form.projectName || 'Project').trim()
  return `${project} — ${period}`
}

/** Whether the current user may UPDATE an existing SavedReport row under RLS 065. */
export function canModifySavedReport(
  report: Pick<SavedReport, 'userId'>,
  currentUserId: string | undefined,
  currentUserRole: string | undefined,
): boolean {
  if (!currentUserId) return false
  if (['admin', 'super_admin', 'manager', 'qa_lead'].includes(currentUserRole || '')) return true
  if (!report.userId) return false
  return report.userId === currentUserId
}

/** Most recent saved report for the same project + week dates (for update-existing). */
export function findMatchingWeekReport(
  reports: SavedReport[],
  projectId: string | undefined,
  weekStart: string,
  weekEnd: string,
  editableBy?: { userId?: string; role?: string },
): SavedReport | undefined {
  if (!projectId || !weekStart || !weekEnd) return undefined
  const matches = reports.filter(r => {
    if (
      r.projectId !== projectId ||
      r.form?.weekStart !== weekStart ||
      r.form?.weekEnd !== weekEnd
    ) {
      return false
    }
    if (editableBy) {
      return canModifySavedReport(r, editableBy.userId, editableBy.role)
    }
    return true
  })
  if (!matches.length) return undefined
  return [...matches].sort(
    (a, b) => new Date(b.generatedDate).getTime() - new Date(a.generatedDate).getTime(),
  )[0]
}

/** Display label for history / rails — prefers custom name, then week range. */
export function getReportDisplayName(
  r: Pick<SavedReport, 'name' | 'week' | 'project'> & { form?: Pick<QAReportForm, 'weekStart' | 'weekEnd'> },
): string {
  const custom = (r.name || '').trim()
  if (custom) return custom
  if (r.week?.trim()) return r.week.trim()
  if (r.form?.weekStart && r.form?.weekEnd) return `${r.form.weekStart} – ${r.form.weekEnd}`
  return r.project || 'Untitled report'
}

export const ensureFormData = (form: any): QAReportForm => {
  const f = form || {}
  return {
    projectId: f.projectId || '',
    projectName: f.projectName || '',
    reportTitle: f.reportTitle || 'Weekly QA Status Report',
    meetingWith: f.meetingWith || '',
    weekStart: f.weekStart || '',
    weekEnd: f.weekEnd || '',
    subtitle: f.subtitle || '',
    supportEmails: Number(f.supportEmails) || 0,
    newFeatures: Number(f.newFeatures) || 0,
    codeFixes: Number(f.codeFixes) || 0,
    lastWeek: (() => {
      // Migrate legacy fields → new 3-field structure
      const lw = f.lastWeek || {}
      const productionIssues = Number(lw.productionIssues ?? lw.escapedIssue ?? lw.codeFix) || 0
      const fixesForValidation = Number(lw.fixesForValidation ?? lw.supportFix ?? lw.changeRequest) || 0
      const escapedDefects = Number(lw.escapedDefects ?? lw.dataIssue ?? lw.backendUpdation) || 0
      return {
        productionIssues,
        fixesForValidation,
        escapedDefects,
        support: productionIssues + fixesForValidation + escapedDefects,
      }
    })(),
    monthToDate: (() => {
      const mtd = f.monthToDate || {}
      const productionIssues = Number(mtd.productionIssues ?? mtd.escapedIssue ?? mtd.codeFix) || 0
      const fixesForValidation = Number(mtd.fixesForValidation ?? mtd.supportFix ?? mtd.changeRequest) || 0
      const escapedDefects = Number(mtd.escapedDefects ?? mtd.dataIssue ?? mtd.backendUpdation) || 0
      return {
        productionIssues,
        fixesForValidation,
        escapedDefects,
        support: productionIssues + fixesForValidation + escapedDefects,
      }
    })(),
    newFeatureTeam: Array.isArray(f.newFeatureTeam) ? f.newFeatureTeam.filter(Boolean) : [],
    supportTeam: Array.isArray(f.supportTeam) ? f.supportTeam.filter(Boolean) : [],
    automationTeam: Array.isArray(f.automationTeam) ? f.automationTeam.filter(Boolean) : [],
    supportTickets: Array.isArray(f.supportTickets) ? f.supportTickets.filter(Boolean).map((t: any) => ({
      id: t?.id || crypto.randomUUID(),
      taskId: t?.taskId || '',
      description: t?.description || '',
      assignedQA: t?.assignedQA || '',
      status: t?.status || 'Open',
      priority: t?.priority || 'Medium',
      remarks: t?.remarks || '',
      customFields: t?.customFields || undefined
    })) : [],
    releaseItems: Array.isArray(f.releaseItems) ? f.releaseItems.filter(Boolean).map((item: any) => ({
      id: item?.id || crypto.randomUUID(),
      taskId: item?.taskId || '',
      featureName: item?.featureName || '',
      assignee: item?.assignee || '',
      status: item?.status || 'Not Started',
      priority: item?.priority || 'Medium',
      remarks: item?.remarks || '',
      customFields: item?.customFields || undefined
    })) : [],
    releaseBugStatus: f.releaseBugStatus || null,
    taskWiseStatus: f.taskWiseStatus || null,
    teamCapacity: f.teamCapacity || null,
    defectsLastWeek: {
      reported: Number(f.defectsLastWeek?.reported) || 0,
      open: Number(f.defectsLastWeek?.open) || 0,
      fixed: Number(f.defectsLastWeek?.fixed) || 0,
      closed: Number(f.defectsLastWeek?.closed) || 0,
    },
    defectsMTD: {
      reported: Number(f.defectsMTD?.reported) || 0,
      open: Number(f.defectsMTD?.open) || 0,
      fixed: Number(f.defectsMTD?.fixed) || 0,
      closed: Number(f.defectsMTD?.closed) || 0,
    },
    historicalDefectOptimization: f.historicalDefectOptimization ? {
      previousFixedBugCount: Number(f.historicalDefectOptimization.previousFixedBugCount) || 0,
      latestFixedBugCount: Number(f.historicalDefectOptimization.latestFixedBugCount) || 0,
      trackingSince: f.historicalDefectOptimization.trackingSince || '',
      reducedBugs: Number(f.historicalDefectOptimization.reducedBugs) || undefined,
      improvementPercentage: Number(f.historicalDefectOptimization.improvementPercentage) || undefined,
      executiveSummary: f.historicalDefectOptimization.executiveSummary || undefined,
    } : undefined,
    historicalDefects: Array.isArray(f.historicalDefects) ? f.historicalDefects.filter(Boolean).map((hd: any) => ({
      id: hd?.id || crypto.randomUUID(),
      metric: hd?.metric || '',
      previous: Number(hd?.previous) || 0,
      latest: Number(hd?.latest) || 0
    })) : [],
    nextPriorities: Array.isArray(f.nextPriorities) ? f.nextPriorities.filter(Boolean).map((np: any) => ({
      id: np?.id || crypto.randomUUID(),
      title: np?.title || '',
      description: np?.description || '',
      owner: np?.owner || '',
      dueDate: np?.dueDate || ''
    })) : [],
    showHistoricalAnalytics: f.showHistoricalAnalytics !== false,
    showTimeline: f.showTimeline !== false,
    customTimeline: Array.isArray(f.customTimeline) ? f.customTimeline.filter(Boolean).map((t: any) => ({
      id: t?.id || crypto.randomUUID(),
      week: t?.week || '',
      healthScore: Number(t?.healthScore) || 0,
      emails: Number(t?.emails) || 0,
      features: Number(t?.features) || 0,
      fixes: Number(t?.fixes) || 0,
      openDefects: Number(t?.openDefects) || 0,
      closedDefects: Number(t?.closedDefects) || 0,
      emailChange: t?.emailChange || '➜',
      rawForm: t?.rawForm
    })) : [],
    dashboardSections: f.dashboardSections || null,
    visibleSupportColumns: f.visibleSupportColumns || undefined,
    visibleReleaseColumns: f.visibleReleaseColumns || undefined,
    supportColumnSchema: Array.isArray(f.supportColumnSchema) ? f.supportColumnSchema : undefined,
    releaseColumnSchema: Array.isArray(f.releaseColumnSchema) ? f.releaseColumnSchema : undefined,
  }
}

export function canonicalStringify(obj: any): string {
  if (obj === null || obj === undefined) {
    return 'null';
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalStringify).join(',') + ']';
  }
  if (typeof obj === 'object') {
    const keys = Object.keys(obj).sort();
    const parts = keys.map(k => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`);
    return '{' + parts.join(',') + '}';
  }
  return JSON.stringify(obj);
}

export function createFormSnapshot(form: QAReportForm): string {
  const normalized = ensureFormData(form)
  const snapshot = { ...normalized }
  delete (snapshot as any).dashboardSections // Exclude display preferences
  delete (snapshot as any).showHistoricalAnalytics
  delete (snapshot as any).showTimeline
  delete (snapshot as any).visibleSupportColumns
  delete (snapshot as any).visibleReleaseColumns
  delete (snapshot as any).supportColumnSchema
  delete (snapshot as any).releaseColumnSchema
  return canonicalStringify(snapshot)
}

export function isPassStatus(status: string | null | undefined): boolean {
  if (!status) return false
  const normalized = status.toLowerCase()
  return ['passed', 'pass', 'completed', 'success'].some(v => normalized.includes(v))
}

export function isFailStatus(status: string | null | undefined): boolean {
  if (!status) return false
  const normalized = status.toLowerCase()
  return ['fail', 'failed', 'failure'].some(v => normalized.includes(v))
}

export function isBlockedStatus(status: string | null | undefined): boolean {
  if (!status) return false
  const normalized = status.toLowerCase()
  return normalized.includes('blocked')
}

/** Release Testing Log — In Progress matcher (case-insensitive). */
export function isInProgressStatus(status: string | null | undefined): boolean {
  if (!status) return false
  const s = status.toLowerCase().trim()
  if (!s) return false
  return (
    s === 'in progress' ||
    s === 'in-progress' ||
    s === 'inprogress' ||
    s === 'wip' ||
    s.includes('in progress') ||
    s.includes('in-progress')
  )
}

/** Release Testing Log — Not Started / Not Executed matcher (case-insensitive). */
export function isNotStartedStatus(status: string | null | undefined): boolean {
  if (!status) return false
  const s = status.toLowerCase().trim()
  if (!s) return false
  return (
    s === 'not started' ||
    s === 'not-started' ||
    s === 'notstarted' ||
    s === 'not executed' ||
    s === 'not-executed' ||
    s === 'notexecuted' ||
    s === 'todo' ||
    s === 'to do' ||
    s === 'pending' ||
    s.includes('not started') ||
    s.includes('not-started') ||
    s.includes('not executed') ||
    s.includes('not-executed')
  )
}

/**
 * Support & Exception Log Status → counts toward "Resolved Tickets" KPI.
 * Case-insensitive; covers Resolved/Closed and shared testing_status aliases
 * (Pass, Completed, Done, …). Skips Unresolved / Reopened / open states.
 */
export function isResolvedSupportStatus(status: string | null | undefined): boolean {
  if (!status) return false
  const s = status.toLowerCase().trim()
  if (!s) return false
  if (/(unresolved|not\s+resolved|reopened)/.test(s)) return false
  return /\b(resolved|closed|done|completed|fixed|verified|passed|pass|success)\b/.test(s)
}
