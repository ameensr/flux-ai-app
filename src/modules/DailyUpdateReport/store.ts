import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { useAppStore } from '@/store/useAppStore'
import { useColumnConfigStore } from './columnConfigStore'
import type { SupportLogRecord, ReleaseTestingRecord, DropdownConfig, ConfigCategory, ColumnConfig } from './types'

// Default seed values for dropdown configs in case database fetching fails or is not setup yet
const DEFAULT_CONFIGS: Omit<DropdownConfig, 'id'>[] = [
  { category: 'branch', value: 'main', is_active: true, sort_order: 1 },
  { category: 'branch', value: 'develop', is_active: true, sort_order: 2 },
  { category: 'branch', value: 'release/v2.4', is_active: true, sort_order: 3 },
  { category: 'branch', value: 'feature/auth', is_active: true, sort_order: 4 },
  { category: 'qa', value: 'Ameen S.', is_active: true, sort_order: 1 },
  { category: 'qa', value: 'Sarah Jenkins', is_active: true, sort_order: 2 },
  { category: 'qa', value: 'Michael Ross', is_active: true, sort_order: 3 },
  { category: 'qa', value: 'Emily Taylor', is_active: true, sort_order: 4 },
  { category: 'testing_status', value: 'Passed', is_active: true, sort_order: 1 },
  { category: 'testing_status', value: 'Failed', is_active: true, sort_order: 2 },
  { category: 'testing_status', value: 'Blocked', is_active: true, sort_order: 3 },
  { category: 'testing_status', value: 'In Progress', is_active: true, sort_order: 4 },
  { category: 'testing_status', value: 'Pending', is_active: true, sort_order: 5 },
  { category: 'testing_status', value: 'Not Executed', is_active: true, sort_order: 6 },
  { category: 'retesting_status', value: 'Open', is_active: true, sort_order: 1 },
  { category: 'retesting_status', value: 'Retesting', is_active: true, sort_order: 2 },
  { category: 'retesting_status', value: 'Fixed', is_active: true, sort_order: 3 },
  { category: 'retesting_status', value: 'Closed', is_active: true, sort_order: 4 },
  { category: 'smoke_status', value: 'Pass', is_active: true, sort_order: 1 },
  { category: 'smoke_status', value: 'Fail', is_active: true, sort_order: 2 },
  { category: 'smoke_status', value: 'Blocked', is_active: true, sort_order: 3 },
  { category: 'smoke_status', value: 'Not Executed', is_active: true, sort_order: 4 },
  { category: 'issue_source', value: 'Internal Testing', is_active: true, sort_order: 1 },
  { category: 'issue_source', value: 'Customer Report', is_active: true, sort_order: 2 },
  { category: 'issue_source', value: 'Production', is_active: true, sort_order: 3 },
  { category: 'issue_source', value: 'Staging', is_active: true, sort_order: 4 },
  { category: 'priority', value: 'Critical', is_active: true, sort_order: 1 },
  { category: 'priority', value: 'High', is_active: true, sort_order: 2 },
  { category: 'priority', value: 'Medium', is_active: true, sort_order: 3 },
  { category: 'priority', value: 'Low', is_active: true, sort_order: 4 },
]

interface DailyReportState {
  supportRows: SupportLogRecord[]
  releaseRows: ReleaseTestingRecord[]
  dropdownConfigs: DropdownConfig[]
  loading: boolean
  syncing: boolean
  isDbAvailable: boolean
  syncStatus: 'synced' | 'saving' | 'local' | 'error'
  selectedProjectId: string
  projects: Array<{ id: string; project_name: string; project_code: string }>
  projectMembers: string[] // Array of user IDs who are members of the selected project
  userProjectRole: 'owner' | 'lead' | 'member' | 'viewer' | null // Current user's role in selected project
  isProjectViewer: boolean // Quick check if user is a viewer (read-only)
  deletedRowIds: string[] // Track row IDs that need to be deleted from database

  // Actions
  fetchDropdownConfigs: () => Promise<void>
  saveDropdownConfig: (config: Omit<DropdownConfig, 'id'> & { id?: string }) => Promise<void>
  deleteDropdownConfig: (id: string) => Promise<void>
  reorderDropdownConfigs: (category: ConfigCategory, configs: DropdownConfig[]) => Promise<void>

  fetchProjects: () => Promise<void>
  /** @internal actual fetchProjects body — do not call directly, use fetchProjects() which single-flights it */
  _fetchProjectsImpl: () => Promise<void>
  setSelectedProjectId: (projectId: string) => Promise<void>
  fetchProjectMembers: (projectId: string) => Promise<void>
  fetchUserProjectRole: (projectId: string) => Promise<void>
  fetchReportRows: (opts?: { force?: boolean }) => Promise<void>
  setSupportRows: (rows: SupportLogRecord[], forceSync?: boolean) => Promise<void>
  setReleaseRows: (rows: ReleaseTestingRecord[], forceSync?: boolean) => Promise<void>
  /** Recompute row.errors from the current Customize Columns option lists. */
  revalidateRowErrors: () => void
  syncRowsToDatabase: () => Promise<void>
  overdueOnlyFilter: boolean
  setOverdueOnlyFilter: (val: boolean) => void
  markRowsForDeletion: (rowIds: string[], tableName: 'support' | 'release') => void
}

// Debounce helper for database syncing
let syncTimeout: ReturnType<typeof setTimeout> | null = null

// Monotonic counter guarding fetchReportRows against out-of-order network
// responses. If two calls overlap (e.g. a stray extra caller races the
// members/role-sequenced call in setSelectedProjectId), whichever request's
// response arrives LAST would otherwise win regardless of which one was
// actually started last — including an earlier call that ran with
// stale/incomplete project-member filters and resolves with an empty or
// wrong result AFTER the correct one already populated the rows. Each call
// captures the counter value at its start and only commits its result if
// that value is still current by the time it resolves.
let reportRowsFetchSeq = 0
const lastSyncedSupportSig = new Map<string, string>()
const lastSyncedReleaseSig = new Map<string, string>()

function rowPayloadSignature(item: Record<string, unknown>): string {
  const keys = Object.keys(item).filter(k => k !== 'created_at' && k !== 'updated_at' && k !== 'errors').sort()
  const obj: Record<string, unknown> = {}
  for (const k of keys) {
    const v = item[k]
    obj[k] = v === '' ? null : (v ?? null)
  }
  return JSON.stringify(obj)
}

// Single-flight guard for fetchProjects. React 18 StrictMode intentionally
// double-invokes effects in development (mount → cleanup → mount again),
// which fires two back-to-back fetchProjects() calls with no await between
// them — harmless in production (StrictMode's double-invoke is dev-only),
// but in dev it doubles every query, doubles the auto-select side effect,
// and clutters the console. If a call is already in flight, later callers
// just await the same promise instead of starting a redundant one.
let fetchProjectsInFlight: Promise<void> | null = null

// Looks up a system column's currently-resolved option list (Project →
// Organization Default, same resolution the table itself uses) by its
// internal_key. Returns null if the column isn't option-based / not found,
// in which case the caller skips validation for that field entirely rather
// than false-flagging it — this mirrors the old "dropdownConfigs has no
// rows for this category yet" graceful-degradation behavior.
const getColumnOptionValues = (tableKey: 'support' | 'release', internalKey: string): string[] | null => {
  const columns = useColumnConfigStore.getState().getColumns(tableKey)
  const col = columns.find(c => c.internal_key === internalKey)
  if (!col || !col.dropdown_options || col.dropdown_options.length === 0) return null
  return col.dropdown_options.map(o => o.label.toLowerCase())
}

/**
 * Flush any custom-column values entered on unsaved `temp-*` rows once the DB insert
 * returns real row UUIDs, keeping store cache & `daily_report_custom_field_values` in sync.
 */
async function flushTempCustomFieldValues(
  tableKey: 'support' | 'release',
  projectId: string | null,
  tempBySortOrder: Map<number, string>,
  insertedRows: Array<{ id: string; sort_order?: number }>,
): Promise<void> {
  if (tempBySortOrder.size === 0 || insertedRows.length === 0) return
  const configStore = useColumnConfigStore.getState()
  const columns = configStore.getColumns(tableKey)
  const cache = configStore.getCustomFieldValues(tableKey, projectId)
  const colByInternalKey = new Map(columns.map(c => [c.internal_key, c]))

  const migrated: Record<string, Record<string, any>> = {}
  const staleTempIds: string[] = []
  const dbRows: Array<{ row_id: string; table_key: 'support' | 'release'; column_id: string; value: any }> = []

  for (const row of insertedRows) {
    if (!row.id || row.sort_order == null) continue
    const tempId = tempBySortOrder.get(row.sort_order)
    if (!tempId) continue
    const pending = cache[tempId]
    if (!pending) continue

    staleTempIds.push(tempId)
    migrated[row.id] = { ...pending }

    for (const [internalKey, value] of Object.entries(pending)) {
      if (value === undefined || value === null || value === '') continue
      const col = colByInternalKey.get(internalKey)
      if (!col || col.id.startsWith('fallback-')) continue
      dbRows.push({
        row_id: row.id,
        table_key: tableKey,
        column_id: col.id,
        value,
      })
    }
  }

  if (Object.keys(migrated).length > 0) {
    configStore.mergeCustomFieldValues(tableKey, projectId, migrated)
    configStore.clearCustomFieldValuesForRows(tableKey, projectId, staleTempIds)
  }

  if (dbRows.length > 0) {
    const { error } = await supabase
      .from('daily_report_custom_field_values')
      .upsert(dbRows, { onConflict: 'row_id,column_id' })
    if (error) {
      console.warn('[DailyReportStore] Failed to flush temp custom field values:', error)
    }
  }
}

// Helper function to validate rows and add errors property. Dropdown/status
// values are now validated against each system column's own dropdown_options
// (Customize Columns drawer) instead of the centralized
// daily_report_dropdown_configs table — see migration 057.
const applyRowErrors = <T extends object>(row: T, rowErrors: string[]): T => {
  const next = { ...row } as T & { errors?: string[] }
  if (rowErrors.length > 0) next.errors = rowErrors
  else delete next.errors
  return next
}

const validateSupportRow = (row: SupportLogRecord): SupportLogRecord => {
  const rowErrors: string[] = []

  const branches = getColumnOptionValues('support', 'branch')
  const qas = getColumnOptionValues('support', 'qa')
  const testingStatuses = getColumnOptionValues('support', 'testing_status')
  const retestingStatuses = getColumnOptionValues('support', 'retesting_status')
  const issueSources = getColumnOptionValues('support', 'issue_source')

  if (row.branch && branches && !branches.includes(row.branch.toLowerCase())) {
    rowErrors.push(`Branch '${row.branch}' is not configured.`)
  }
  if (row.qa && qas && !qas.includes(row.qa.toLowerCase())) {
    rowErrors.push(`QA '${row.qa}' is not configured.`)
  }
  if (row.testing_status && testingStatuses && !testingStatuses.includes(row.testing_status.toLowerCase())) {
    rowErrors.push(`Testing Status '${row.testing_status}' is not configured.`)
  }
  if (row.retesting_status && retestingStatuses && !retestingStatuses.includes(row.retesting_status.toLowerCase())) {
    rowErrors.push(`Retesting Status '${row.retesting_status}' is not configured.`)
  }
  if (row.issue_source && issueSources && !issueSources.includes(row.issue_source.toLowerCase())) {
    rowErrors.push(`Issue Source '${row.issue_source}' is not configured.`)
  }

  return applyRowErrors(row, rowErrors)
}

const validateReleaseRow = (row: ReleaseTestingRecord): ReleaseTestingRecord => {
  const rowErrors: string[] = []

  const qas = getColumnOptionValues('release', 'qa')
  const testingStatuses = getColumnOptionValues('release', 'testing_status')
  const smokeStatuses = getColumnOptionValues('release', 'smoke_testing_status')

  if (row.qa && qas && !qas.includes(row.qa.toLowerCase())) {
    rowErrors.push(`QA '${row.qa}' is not configured.`)
  }
  if (row.testing_status && testingStatuses && !testingStatuses.includes(row.testing_status.toLowerCase())) {
    rowErrors.push(`Testing Status '${row.testing_status}' is not configured.`)
  }
  if (row.smoke_testing_status && smokeStatuses && !smokeStatuses.includes(row.smoke_testing_status.toLowerCase())) {
    rowErrors.push(`Smoke Status '${row.smoke_testing_status}' is not configured.`)
  }

  return applyRowErrors(row, rowErrors)
}

export const useDailyReportStore = create<DailyReportState>((set, get) => ({
  supportRows: [],
  releaseRows: [],
  dropdownConfigs: [],
  loading: false,
  syncing: false,
  isDbAvailable: true,
  syncStatus: 'synced',
  overdueOnlyFilter: false,
  selectedProjectId: '',
  projects: [],
  projectMembers: [],
  userProjectRole: null,
  isProjectViewer: false,
  deletedRowIds: [],

  setOverdueOnlyFilter: (val: boolean) => set({ overdueOnlyFilter: val }),
  setSelectedProjectId: async (projectId: string) => {
    set({ selectedProjectId: projectId })
    if (projectId) {
      await Promise.all([
        get().fetchProjectMembers(projectId),
        get().fetchUserProjectRole(projectId)
      ])
      await get().fetchReportRows()
    } else {
      set({
        supportRows: [],
        releaseRows: [],
        projectMembers: [],
        userProjectRole: null,
        isProjectViewer: false,
        syncStatus: 'synced'
      })
      localStorage.removeItem('flux-daily-support-rows')
      localStorage.removeItem('flux-daily-release-rows')
    }
  },

  fetchProjects: async () => {
    if (fetchProjectsInFlight) return fetchProjectsInFlight
    fetchProjectsInFlight = get()._fetchProjectsImpl().finally(() => {
      fetchProjectsInFlight = null
    })
    return fetchProjectsInFlight
  },

  _fetchProjectsImpl: async () => {
    try {
      if (syncTimeout) {
      clearTimeout(syncTimeout)
      syncTimeout = null
    }

    const user = useAppStore.getState().user
      const role = useAppStore.getState().role

      if (!user) {
        set({ projects: [] })
        return
      }

      const isSuperAdmin = role === 'admin' || role === 'super_admin'

      let data: { id: string; name: string; project_code: string }[] = []
      let error: { message: string; details?: string; hint?: string } | null = null

      if (isSuperAdmin) {
        const response = await supabase
          .from('projects')
          .select('id, name, project_code')
          .eq('status', 'active')
          .order('name', { ascending: true })

        data = response.data || []
        error = response.error
      } else {
        const memberResponse = await supabase
          .from('project_members')
          .select(`
              project_id,
              project_role,
              projects!inner (
                id,
                name,
                project_code,
                status
              )
            `)
          .eq('user_id', user.id)
          .eq('projects.status', 'active')

        const byId = new Map<string, any>()

        if (memberResponse.data) {
          for (const item of memberResponse.data as any[]) {
            byId.set(item.projects.id, {
              id: item.projects.id,
              name: item.projects.name,
              project_code: item.projects.project_code,
              project_role: item.project_role,
            })
          }
        }

        data = Array.from(byId.values())
        error = memberResponse.error
      }

      if (error) throw error

      if (data) {
        const mapped = data.map(p => ({
          id: p.id,
          project_name: p.name,
          project_code: p.project_code
        }))
        set({ projects: mapped })

        const currentProjectId = get().selectedProjectId
        if (!currentProjectId && mapped.length > 0) {
          await get().setSelectedProjectId(mapped[0].id)
        } else if (currentProjectId && !mapped.find(p => p.id === currentProjectId)) {
          await get().setSelectedProjectId('')
        }
      }
    } catch (e) {
      console.error('[DailyReportStore] Failed to fetch projects:', e)
      set({ projects: [] })
    }
  },

  fetchProjectMembers: async (projectId: string) => {
    try {
      const { data, error } = await supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', projectId)

      if (error) throw error
      if (data) {
        const memberIds = data.map(m => m.user_id)
        set({ projectMembers: memberIds })
      }
    } catch (e) {
      console.error('[DailyReportStore] Failed to fetch project members:', e)
      set({ projectMembers: [] })
    }
  },

  fetchUserProjectRole: async (projectId: string) => {
    try {
      if (syncTimeout) {
      clearTimeout(syncTimeout)
      syncTimeout = null
    }

    const user = useAppStore.getState().user
      if (!user || !projectId) {
        set({ userProjectRole: null, isProjectViewer: false })
        return
      }

      const { data, error } = await supabase
        .from('project_members')
        .select('project_role')
        .eq('project_id', projectId)
        .eq('user_id', user.id)
        .single()

      if (error) {
        console.error('[DailyReportStore] Failed to fetch user project role:', error)
        set({ userProjectRole: null, isProjectViewer: false })
        return
      }

      if (data) {
        const role = data.project_role as 'owner' | 'lead' | 'member' | 'viewer'
        set({ userProjectRole: role, isProjectViewer: role === 'viewer' })
      } else {
        set({ userProjectRole: null, isProjectViewer: false })
      }
    } catch (e) {
      console.error('[DailyReportStore] Failed to fetch user project role:', e)
      set({ userProjectRole: null, isProjectViewer: false })
    }
  },

  fetchDropdownConfigs: async () => {
    set({ loading: true })
    try {
      const { data, error } = await supabase
        .from('daily_report_dropdown_configs')
        .select('*')
        .order('sort_order', { ascending: true })

      if (error || !data || data.length === 0) {
        // Use seed values with temporary IDs
        const seeded: DropdownConfig[] = DEFAULT_CONFIGS.map((c, i) => ({
          ...c,
          id: `seed-${c.category}-${i}`
        }))
        set({ dropdownConfigs: seeded, isDbAvailable: !error })
      } else {
        set({ dropdownConfigs: data as DropdownConfig[], isDbAvailable: true })
      }
    } catch (e) {
      console.warn('[DailyReportStore] Failed to fetch configs, using fallback seed data.', e)
      const seeded: DropdownConfig[] = DEFAULT_CONFIGS.map((c, i) => ({
        ...c,
        id: `seed-${c.category}-${i}`
      }))
      set({ dropdownConfigs: seeded, isDbAvailable: false })
    } finally {
      set({ loading: false })
    }
  },

  saveDropdownConfig: async (config) => {
    if (syncTimeout) {
      clearTimeout(syncTimeout)
      syncTimeout = null
    }

    const user = useAppStore.getState().user
    // Check if this is a real database record (not seed or local)
    const isEdit = !!config.id && !config.id.startsWith('seed-') && !config.id.startsWith('local-')

    if (get().isDbAvailable && user) {
      const payload: {
        category: string
        value: string
        is_active: boolean
        sort_order: number
        updated_by: string
        updated_at: string
        id?: string
        created_by?: string
        created_at?: string
      } = {
        category: config.category,
        value: config.value,
        is_active: config.is_active,
        sort_order: config.sort_order,
        updated_by: user.id,
        updated_at: new Date().toISOString()
      }

      if (isEdit) {
        payload.id = config.id
      } else {
        payload.created_by = user.id
        payload.created_at = new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('daily_report_dropdown_configs')
        .upsert(payload)
        .select()

      if (error) {
        console.error('[DailyReportStore] saveDropdownConfig failed:', String(error).replace(/[\r\n]/g, ' '))
        throw error
      }

      // If we successfully saved to the database, update the local state with the database record
      if (data && data.length > 0) {
        set((state) => {
          let nextConfigs = [...state.dropdownConfigs]
          if (isEdit) {
            // Update existing database record
            nextConfigs = nextConfigs.map(c => c.id === config.id ? data[0] as DropdownConfig : c)
          } else {
            // Replace local/seed record with database record
            if (config.id) {
              nextConfigs = nextConfigs.map(c => c.id === config.id ? data[0] as DropdownConfig : c)
            } else {
              nextConfigs.push(data[0] as DropdownConfig)
            }
          }
          return { dropdownConfigs: nextConfigs.sort((a, b) => a.sort_order - b.sort_order) }
        })
        return
      }
    }

    // Fallback: Update local state only (when DB is not available or insert/update failed)
    set((state) => {
      let nextConfigs = [...state.dropdownConfigs]
      if (config.id && (isEdit || config.id.startsWith('seed-') || config.id.startsWith('local-'))) {
        nextConfigs = nextConfigs.map(c => c.id === config.id ? { ...c, ...config } as DropdownConfig : c)
      } else {
        const newConfig: DropdownConfig = {
          ...config,
          id: config.id || `local-${config.category}-${Math.random().toString(36).substr(2, 9)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
        nextConfigs.push(newConfig)
      }
      return { dropdownConfigs: nextConfigs.sort((a, b) => a.sort_order - b.sort_order) }
    })
  },

  deleteDropdownConfig: async (id) => {
    if (get().isDbAvailable && !id.startsWith('seed-') && !id.startsWith('local-')) {
      const { error } = await supabase
        .from('daily_report_dropdown_configs')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('[DailyReportStore] deleteDropdownConfig failed:', String(error).replace(/[\r\n]/g, ' '))
        throw error
      }
    }

    set((state) => ({
      dropdownConfigs: state.dropdownConfigs.filter(c => c.id !== id)
    }))
  },

  reorderDropdownConfigs: async (category, configs) => {
    // Reassign sort orders
    const updated = configs.map((c, i) => ({ ...c, sort_order: i + 1 }))

    // Update locally
    set((state) => ({
      dropdownConfigs: state.dropdownConfigs
        .filter(c => c.category !== category)
        .concat(updated)
        .sort((a, b) => a.sort_order - b.sort_order)
    }))

    // Sync database orders
    if (get().isDbAvailable) {
      if (syncTimeout) {
      clearTimeout(syncTimeout)
      syncTimeout = null
    }

    const user = useAppStore.getState().user
      if (user) {
        try {
          const promises = updated
            .filter(c => !c.id.startsWith('seed-') && !c.id.startsWith('local-'))
            .map(c => supabase
              .from('daily_report_dropdown_configs')
              .update({ sort_order: c.sort_order, updated_by: user.id })
              .eq('id', c.id)
            )
          await Promise.all(promises)
        } catch (e) {
          console.error('[DailyReportStore] Failed to update sort orders in database:', e)
        }
      }
    }
  },

  fetchReportRows: async (opts) => {
    const force = !!opts?.force
    const seq = ++reportRowsFetchSeq
    set({ loading: true })
    if (syncTimeout) {
      clearTimeout(syncTimeout)
      syncTimeout = null
    }

    const user = useAppStore.getState().user
    const role = useAppStore.getState().role
    const selectedProjectId = get().selectedProjectId
    const projectMembers = get().projectMembers

    if (!selectedProjectId) {
      set({
        supportRows: [],
        releaseRows: [],
        loading: false,
        syncStatus: 'synced',
        projectMembers: [],
        userProjectRole: null,
        isProjectViewer: false
      })
      localStorage.removeItem('flux-daily-support-rows')
      localStorage.removeItem('flux-daily-release-rows')
      return
    }

    // Check if there are unsaved changes BEFORE loading localStorage
    const currentSyncStatus = get().syncStatus
    const hasUnsavedChanges = currentSyncStatus === 'saving' || currentSyncStatus === 'local' || currentSyncStatus === 'error'

    // Only load localStorage if there are unsaved changes
    // This prevents "flash" of stale/unfiltered data from appearing
    // CRITICAL: Include 'error' status to prevent data loss after failed sync (e.g., validation warnings)
    // Import-from-DUP passes force:true and wants DB rows, not a local draft.
    if (hasUnsavedChanges && !force) {
      const localSupport = localStorage.getItem('flux-daily-support-rows')
      const localRelease = localStorage.getItem('flux-daily-release-rows')

      if (localSupport) set({ supportRows: JSON.parse(localSupport) })
      if (localRelease) set({ releaseRows: JSON.parse(localRelease) })
    }

    if (user) {
      try {
        // Determine data visibility based on:
        // 1. System role (admin, manager, qa_lead, etc.)
        // 2. Project role (owner, lead, member, viewer)
        //
        // VISIBILITY RULES:
        // - Admins/Managers/QA Leads: See all project member data
        // - Project members (including viewers): See all project member data
        // - Non-team roles without project membership: See only own data

        const teamRoles = ['manager', 'qa_lead', 'admin', 'super_admin']
        const isTeamRole = teamRoles.includes(role)
        const userProjectRole = get().userProjectRole

        const supportQuery = supabase
          .from('daily_support_logs')
          .select('*')
          .order('sort_order', { ascending: true })
        const releaseQuery = supabase
          .from('daily_release_testing_status')
          .select('*')
          .order('sort_order', { ascending: true })

        // Filter by project if selected
        if (selectedProjectId) {
          supportQuery.eq('project_id', selectedProjectId)
          releaseQuery.eq('project_id', selectedProjectId)
        }

        // CRITICAL FIX: Check if user has a project role (viewer, member, lead, owner)
        // If they have ANY project role, they should see all project member data
        const hasProjectRole = userProjectRole !== null && ['viewer', 'member', 'lead', 'owner'].includes(userProjectRole)

        if ((isTeamRole || hasProjectRole) && projectMembers.length > 0) {
          supportQuery.in('user_id', projectMembers)
          releaseQuery.in('user_id', projectMembers)
        } else if (!isTeamRole && !hasProjectRole) {
          supportQuery.eq('user_id', user.id)
          releaseQuery.eq('user_id', user.id)
        }

        const [supportRes, releaseRes] = await Promise.all([supportQuery, releaseQuery])

        // A newer fetchReportRows() call has started since this one began —
        // discard this response entirely rather than let an out-of-order
        // network reply stomp the latest (correct) data with stale or
        // wrongly-filtered rows.
        if (seq !== reportRowsFetchSeq) return

        // Only update from database if there are no unsaved changes
        // (unless force — used by QA Report Import from DUP)
        if (!hasUnsavedChanges || force) {
          if (!supportRes.error) {
            const dbSupportRows = (supportRes.data || []) as SupportLogRecord[]
            // Re-validate rows to add errors property for unconfigured values
            const validatedRows = dbSupportRows.map(row => validateSupportRow(row))
            lastSyncedSupportSig.clear()
            validatedRows.forEach((row) => {
              if (row.id && !row.id.startsWith('temp-')) {
                lastSyncedSupportSig.set(row.id, rowPayloadSignature(row as unknown as Record<string, unknown>))
              }
            })
            set({ supportRows: validatedRows })

            // ⚠️ Don't write to localStorage for viewers (read-only, no sync needed)
            if (!get().isProjectViewer) {
              localStorage.setItem('flux-daily-support-rows', JSON.stringify(validatedRows))
            }
          }

          if (!releaseRes.error) {
            const dbReleaseRows = (releaseRes.data || []) as ReleaseTestingRecord[]
            // Re-validate rows to add errors property for unconfigured values
            const validatedRows = dbReleaseRows.map(row => validateReleaseRow(row))
            lastSyncedReleaseSig.clear()
            validatedRows.forEach((row) => {
              if (row.id && !row.id.startsWith('temp-')) {
                lastSyncedReleaseSig.set(row.id, rowPayloadSignature(row as unknown as Record<string, unknown>))
              }
            })
            set({ releaseRows: validatedRows })

            // ⚠️ Don't write to localStorage for viewers (read-only, no sync needed)
            if (!get().isProjectViewer) {
              localStorage.setItem('flux-daily-release-rows', JSON.stringify(validatedRows))
            }
          }
        } else {
          // unsaved changes — skip DB overwrite
        }

        set({ isDbAvailable: true, syncStatus: hasUnsavedChanges ? currentSyncStatus : 'synced' })
      } catch (e) {
        if (seq !== reportRowsFetchSeq) return
        console.warn('[DailyReportStore] Failed to fetch report rows from database, working in Local Draft Mode.', e)
        set({ isDbAvailable: false, syncStatus: 'local' })
      } finally {
        // Only the most recent call is allowed to clear the loading flag —
        // if a stale call's response happens to resolve while a newer call
        // is still in flight, leave `loading: true` so the UI keeps showing
        // the loading state until the ACTIVE fetch actually finishes.
        if (seq === reportRowsFetchSeq) set({ loading: false })
      }
    } else {
      if (seq === reportRowsFetchSeq) set({ loading: false, syncStatus: 'local' })
    }
  },

  setSupportRows: async (rows, forceSync = false) => {
    // ⚠️ CRITICAL: Viewers cannot modify data (read-only)
    if (get().isProjectViewer) {
      console.warn('[DailyReportStore] Viewer mode - cannot modify support rows (read-only)')
      return
    }

    // Track which rows were deleted (have real UUIDs and are no longer in the new rows array)
    const currentRows = get().supportRows
    const currentIds = new Set(currentRows.map(r => r.id).filter(id => !id.startsWith('temp-')))
    const newIds = new Set(rows.map(r => r.id).filter(id => !id.startsWith('temp-')))

    // Find IDs that were in current but not in new = deleted rows
    const deletedIds = Array.from(currentIds).filter(id => !newIds.has(id))

    if (deletedIds.length > 0) {
      set({
        supportRows: rows,
        syncStatus: 'saving',
        deletedRowIds: deletedIds
      })
    } else {
      set({ supportRows: rows, syncStatus: 'saving', deletedRowIds: [] })
    }
    localStorage.setItem('flux-daily-support-rows', JSON.stringify(rows))

    if (forceSync) {
      await get().syncRowsToDatabase()
    } else {
      // Trigger debounced save
      if (syncTimeout) clearTimeout(syncTimeout)
      syncTimeout = setTimeout(() => {
        get().syncRowsToDatabase()
      }, 3000)
    }
  },

  setReleaseRows: async (rows, forceSync = false) => {
    // ⚠️ CRITICAL: Viewers cannot modify data (read-only)
    if (get().isProjectViewer) {
      console.warn('[DailyReportStore] Viewer mode - cannot modify release rows (read-only)')
      return
    }

    // Track which rows were deleted (have real UUIDs and are no longer in the new rows array)
    const currentRows = get().releaseRows
    const currentIds = new Set(currentRows.map(r => r.id).filter(id => !id.startsWith('temp-')))
    const newIds = new Set(rows.map(r => r.id).filter(id => !id.startsWith('temp-')))

    // Find IDs that were in current but not in new = deleted rows
    const deletedIds = Array.from(currentIds).filter(id => !newIds.has(id))

    if (deletedIds.length > 0) {
      set({
        releaseRows: rows,
        syncStatus: 'saving',
        deletedRowIds: deletedIds
      })
    } else {
      set({ releaseRows: rows, syncStatus: 'saving', deletedRowIds: [] })
    }
    localStorage.setItem('flux-daily-release-rows', JSON.stringify(rows))

    if (forceSync) {
      await get().syncRowsToDatabase()
    } else {
      // Trigger debounced save
      if (syncTimeout) clearTimeout(syncTimeout)
      syncTimeout = setTimeout(() => {
        get().syncRowsToDatabase()
      }, 3000)
    }
  },

  revalidateRowErrors: () => {
    const supportRows = get().supportRows.map(validateSupportRow)
    const releaseRows = get().releaseRows.map(validateReleaseRow)
    set({ supportRows, releaseRows })
    if (!get().isProjectViewer) {
      localStorage.setItem('flux-daily-support-rows', JSON.stringify(supportRows))
      localStorage.setItem('flux-daily-release-rows', JSON.stringify(releaseRows))
    }
  },

  syncRowsToDatabase: async () => {
    if (syncTimeout) {
      clearTimeout(syncTimeout)
      syncTimeout = null
    }

    const user = useAppStore.getState().user
    const isProjectViewer = get().isProjectViewer

    if (isProjectViewer) {
      set({ syncStatus: 'synced', syncing: false })
      return
    }

    if (!user || !get().isDbAvailable) {
      set({ syncStatus: 'local' })
      return
    }

    set({ syncing: true, syncStatus: 'saving' })
    try {
      const selectedProjectId = get().selectedProjectId
      const deletedRowIds = get().deletedRowIds

      // STEP 1: Delete rows that were explicitly removed from state
      if (deletedRowIds.length > 0) {
        const deletePromises = [
          supabase.from('daily_support_logs').delete().in('id', deletedRowIds),
          supabase.from('daily_release_testing_status').delete().in('id', deletedRowIds)
        ]
        const deleteResults = await Promise.all(deletePromises)
        deleteResults.forEach((result, idx) => {
          if (result.error) {
            const tableName = idx === 0 ? 'daily_support_logs' : 'daily_release_testing_status'
            console.warn(`[DailyReportStore] Delete from ${tableName} had error:`, result.error)
          }
        })
        set({ deletedRowIds: [] })
      }

      // STEP 2: UPSERT remaining rows (updates existing, inserts new)
      // ⚠️ CRITICAL: We need to handle rows differently based on whether they have real IDs
      // - Rows with real IDs (from DB): UPDATE via upsert
      // - Rows with temp IDs (new): INSERT via upsert
      // - All rows get updated sort_order

      const tempSupportBySortOrder = new Map<number, string>()
      get().supportRows.forEach((r, i) => {
        if (r.id?.startsWith('temp-')) tempSupportBySortOrder.set(i + 1, r.id)
      })
      const tempReleaseBySortOrder = new Map<number, string>()
      get().releaseRows.forEach((r, i) => {
        if (r.id?.startsWith('temp-')) tempReleaseBySortOrder.set(i + 1, r.id)
      })

      const supportPayload = get().supportRows.map((r, i) => {
        const item: Record<string, unknown> & { id?: string } = { ...r, sort_order: i + 1 }

        // Preserve original user_id if it exists (maintain row ownership)
        if (!item.user_id) {
          item.user_id = user.id // Assign current user for new rows
        }

        // Set project_id to currently selected project (critical for filtering!)
        if (selectedProjectId) {
          item.project_id = selectedProjectId
        }

        // ⚠️ CRITICAL FIX: Only delete temp IDs (new rows)
        // Keep real UUIDs so UPSERT can match and UPDATE existing rows
        // This prevents RLS violations when Members try to update other users' rows
        const hasRealId = item.id && !item.id.startsWith('temp-')

        if (!hasRealId) {
          // New row - delete temp ID so database generates UUID
          delete item.id
        }
        // else: Keep the real ID for UPSERT matching

        // Remove timestamp fields - let database generate these
        delete item.created_at
        delete item.updated_at

        // Remove obsolete team_id field
        delete item.team_id

        // Remove client-side validation errors property (not a DB column!)
        delete item.errors

        // Replace empty strings with null for numeric SQL columns
        if (item.tc_count === '') item.tc_count = null
        if (item.estimation_hrs === '') item.estimation_hrs = null
        if (item.blocked_hours === '') item.blocked_hours = null
        if (item.retesting_estimation_hrs === '') item.retesting_estimation_hrs = null

        // Replace empty strings with null for date columns too!
        if (item.received_date === '') item.received_date = null
        if (item.actual_start_date === '') item.actual_start_date = null
        if (item.planned_end_date === '') item.planned_end_date = null
        if (item.actual_end_date === '') item.actual_end_date = null

        // Remove any undefined values
        Object.keys(item).forEach(key => {
          if (item[key] === undefined) {
            delete item[key]
          }
        })

        return item
      })

      const releasePayload = get().releaseRows.map((r, i) => {
        const item: Record<string, unknown> & { id?: string } = { ...r, sort_order: i + 1 }

        // Preserve original user_id if it exists (maintain row ownership)
        if (!item.user_id) {
          item.user_id = user.id // Assign current user for new rows
        }

        // Set project_id to currently selected project (critical for filtering!)
        if (selectedProjectId) {
          item.project_id = selectedProjectId
        }

        // ⚠️ CRITICAL FIX: Only delete temp IDs, keep real UUIDs
        const hasRealId = item.id && !item.id.startsWith('temp-')

        if (!hasRealId) {
          delete item.id
        }

        // Remove timestamp fields
        delete item.created_at
        delete item.updated_at

        // Remove obsolete team_id field
        delete item.team_id

        // Remove client-side validation errors property (not a DB column!)
        delete item.errors

        if (item.initial_round_estimation_hrs === '') item.initial_round_estimation_hrs = null
        if (item.smoke_testing_estimation_hrs === '') item.smoke_testing_estimation_hrs = null
        if (item.overall_estimation_hrs === '') item.overall_estimation_hrs = null

        // Remove any undefined values
        Object.keys(item).forEach(key => {
          if (item[key] === undefined) {
            delete item[key]
          }
        })

        return item
      })

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const insertPromises: Array<Promise<any>> = []

      const existingSupportRows = supportPayload.filter(r => r.id && !(r.id as string).startsWith('temp-'))
      const dirtySupportRows = existingSupportRows.filter(
        row => lastSyncedSupportSig.get(row.id as string) !== rowPayloadSignature(row)
      )
      const unchangedSupportRows = get().supportRows.filter(
        r => r.id && !r.id.startsWith('temp-') && lastSyncedSupportSig.get(r.id) === rowPayloadSignature(
          supportPayload.find(p => p.id === r.id) || (r as unknown as Record<string, unknown>)
        )
      )
      const newSupportRows = supportPayload.filter(r => !r.id || (r.id as string).startsWith('temp-'))

      const existingReleaseRows = releasePayload.filter(r => r.id && !(r.id as string).startsWith('temp-'))
      const dirtyReleaseRows = existingReleaseRows.filter(
        row => lastSyncedReleaseSig.get(row.id as string) !== rowPayloadSignature(row)
      )
      const unchangedReleaseRows = get().releaseRows.filter(
        r => r.id && !r.id.startsWith('temp-') && lastSyncedReleaseSig.get(r.id) === rowPayloadSignature(
          releasePayload.find(p => p.id === r.id) || (r as unknown as Record<string, unknown>)
        )
      )
      const newReleaseRows = releasePayload.filter(r => !r.id || (r.id as string).startsWith('temp-'))

      // UPDATE only dirty existing rows (will pass UPDATE policy)
      // ⚠️ CRITICAL: Use individual UPDATE operations, NOT UPSERT
      // UPSERT checks INSERT policy even with onConflict, causing RLS violations
      if (dirtySupportRows.length > 0) {
        const updatePromises = dirtySupportRows.map(row =>
          Promise.resolve(
            supabase
              .from('daily_support_logs')
              .update(row)
              .eq('id', row.id as string)
              .select()
              .single()
          )
        )
        insertPromises.push(Promise.all(updatePromises))
      }

      // INSERT new rows (will pass INSERT policy)
      if (newSupportRows.length > 0) {
        const cleanedNewSupport = newSupportRows.map(r => {
          const clean = { ...r }
          if (typeof clean.id === 'string' && clean.id.startsWith('temp-')) {
            delete clean.id
          }
          return clean
        })

        insertPromises.push(
          Promise.resolve(
            supabase
              .from('daily_support_logs')
              .insert(cleanedNewSupport)
              .select()
          )
        )
      }

      if (dirtyReleaseRows.length > 0) {
        const updatePromises = dirtyReleaseRows.map(row =>
          Promise.resolve(
            supabase
              .from('daily_release_testing_status')
              .update(row)
              .eq('id', row.id as string)
              .select()
              .single()
          )
        )
        insertPromises.push(Promise.all(updatePromises))
      }

      // INSERT new release rows
      if (newReleaseRows.length > 0) {
        const cleanedNewRelease = newReleaseRows.map(r => {
          const clean = { ...r }
          if (typeof clean.id === 'string' && clean.id.startsWith('temp-')) {
            delete clean.id
          }
          return clean
        })

        insertPromises.push(
          Promise.resolve(
            supabase
              .from('daily_release_testing_status')
              .insert(cleanedNewRelease)
              .select()
          )
        )
      }

      const results = await Promise.all(insertPromises)

      let hasErrors = false
      let resIdx = 0

      const stateUpdate: Partial<DailyReportState> = { syncing: false }

      const syncedSupportRows: SupportLogRecord[] = [...unchangedSupportRows]

      if (dirtySupportRows.length > 0) {
        const res = results[resIdx++] as { error?: unknown; data?: unknown }[] | null
        if (Array.isArray(res)) {
          const allData: SupportLogRecord[] = []
          let hasUpdateError = false
          res.forEach((singleRes, idx) => {
            if (singleRes.error) {
              console.error(`[DailyReportStore] Support row update failed (row ${idx}):`, singleRes.error)
              hasUpdateError = true
            } else if (singleRes.data) {
              allData.push(singleRes.data as SupportLogRecord)
            }
          })
          if (hasUpdateError) hasErrors = true
          else {
            allData.forEach(r => lastSyncedSupportSig.set(r.id, rowPayloadSignature(r as unknown as Record<string, unknown>)))
            syncedSupportRows.push(...allData)
          }
        }
      }

      if (newSupportRows.length > 0) {
        const res = results[resIdx++] as { error?: unknown; data?: unknown[] } | null
        if (res?.error) {
          console.error('[DailyReportStore] New support logs insert failed:', res.error)
          hasErrors = true
        } else if (res?.data) {
          const inserted = res.data as SupportLogRecord[]
          inserted.forEach(r => lastSyncedSupportSig.set(r.id, rowPayloadSignature(r as unknown as Record<string, unknown>)))
          syncedSupportRows.push(...inserted)
          await flushTempCustomFieldValues('support', selectedProjectId || null, tempSupportBySortOrder, inserted)
        }
      }

      // Update state with all synced support rows
      if (syncedSupportRows.length > 0) {
        const validatedRows = syncedSupportRows
          .map(row => validateSupportRow(row))
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

        stateUpdate.supportRows = validatedRows
        localStorage.setItem('flux-daily-support-rows', JSON.stringify(validatedRows))
      } else if (supportPayload.length === 0) {
        lastSyncedSupportSig.clear()
        stateUpdate.supportRows = []
        localStorage.setItem('flux-daily-support-rows', JSON.stringify([]))
      }

      const syncedReleaseRows: ReleaseTestingRecord[] = [...unchangedReleaseRows]

      if (dirtyReleaseRows.length > 0) {
        const res = results[resIdx++] as { error?: unknown; data?: unknown }[] | null
        if (Array.isArray(res)) {
          const allData: ReleaseTestingRecord[] = []
          let hasUpdateError = false
          res.forEach((singleRes, idx) => {
            if (singleRes.error) {
              console.error(`[DailyReportStore] Release row update failed (row ${idx}):`, singleRes.error)
              hasUpdateError = true
            } else if (singleRes.data) {
              allData.push(singleRes.data as ReleaseTestingRecord)
            }
          })
          if (hasUpdateError) hasErrors = true
          else {
            allData.forEach(r => lastSyncedReleaseSig.set(r.id, rowPayloadSignature(r as unknown as Record<string, unknown>)))
            syncedReleaseRows.push(...allData)
          }
        }
      }

      if (newReleaseRows.length > 0) {
        const res = results[resIdx++] as { error?: unknown; data?: unknown[] } | null
        if (res?.error) {
          console.error('[DailyReportStore] New release logs insert failed:', res.error)
          hasErrors = true
        } else if (res?.data) {
          const inserted = res.data as ReleaseTestingRecord[]
          inserted.forEach(r => lastSyncedReleaseSig.set(r.id, rowPayloadSignature(r as unknown as Record<string, unknown>)))
          syncedReleaseRows.push(...inserted)
          await flushTempCustomFieldValues('release', selectedProjectId || null, tempReleaseBySortOrder, inserted)
        }
      }

      // Update state with all synced release rows
      if (syncedReleaseRows.length > 0) {
        const validatedRows = syncedReleaseRows
          .map(row => validateReleaseRow(row))
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

        stateUpdate.releaseRows = validatedRows
        localStorage.setItem('flux-daily-release-rows', JSON.stringify(validatedRows))
      } else if (releasePayload.length === 0) {
        lastSyncedReleaseSig.clear()
        stateUpdate.releaseRows = []
        localStorage.setItem('flux-daily-release-rows', JSON.stringify([]))
      }

      stateUpdate.syncStatus = hasErrors ? 'error' : 'synced'
      if (hasErrors) {
        console.error('[DailyReportStore] Sync completed with errors.')
      }

      set(stateUpdate)
    } catch (e) {
      console.error('[DailyReportStore] Database Sync failed, falling back to local mode.', e)
      set({ syncStatus: 'error', syncing: false })
    }
  },

  markRowsForDeletion: (rowIds: string[], _tableName: 'support' | 'release') => {
    set({ deletedRowIds: rowIds })
  }
}))
