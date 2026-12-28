import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import { useAppStore } from '@/store/useAppStore'
import { ensureFormData } from './types'
import type { QAReportForm, SavedReport, ProjectConfig } from './types'
import { cacheProjectBoardroomConfig, resolveBoardroomAnimationEnabled } from '@/modules/ProjectHub/projectConfig'

const defaultForm = (): QAReportForm => ({
  projectId: '',
  projectName: '', reportTitle: 'Weekly QA Status Report', meetingWith: '', weekStart: '', weekEnd: '', subtitle: '',
  supportEmails: 0, newFeatures: 0, codeFixes: 0,
  lastWeek: { productionIssues: 0, fixesForValidation: 0, escapedDefects: 0, support: 0 },
  monthToDate: { productionIssues: 0, fixesForValidation: 0, escapedDefects: 0, support: 0 },
  newFeatureTeam: [], supportTeam: [], automationTeam: [],
  supportTickets: [], releaseItems: [],
  defectsLastWeek: { reported: 0, open: 0, fixed: 0, closed: 0 },
  defectsMTD: { reported: 0, open: 0, fixed: 0, closed: 0 },
  historicalDefects: [], nextPriorities: [],
  showHistoricalAnalytics: true,
  showTimeline: true,
  customTimeline: [],
})

export interface SaveReportOptions {
  saveMode?: 'create' | 'update'
  fallbackToCreateOnRls?: boolean
}

interface QAReportStore {
  form: QAReportForm
  setForm: (patch: Partial<QAReportForm>) => void
  resetForm: (projectId?: string, projectName?: string) => void
  generatedReport: string
  setGeneratedReport: (md: string) => void
  savedReports: SavedReport[]
  saveReport: (report: SavedReport, options?: SaveReportOptions) => Promise<void>
  deleteReport: (id: string) => Promise<void>
  fetchReports: (projectId?: string) => Promise<void>
  historySearch: string
  setHistorySearch: (s: string) => void

  // Project Master actions
  projects: ProjectConfig[]
  fetchProjects: (activeOnly?: boolean) => Promise<void>
  saveProject: (project: ProjectConfig) => Promise<void>
  deleteProject: (id: string) => Promise<void>
}

export const useQAReportStore = create<QAReportStore>()(
  persist(
    (set, get) => ({
      form: defaultForm(),
      setForm: (patch) => set((s) => {
        const next = { ...s.form, ...patch }
        try { localStorage.setItem('current-qa-report-data', JSON.stringify(next)) } catch { /* non-critical */ }
        return { form: next }
      }),
      resetForm: (projectId, projectName) => set(() => {
        const resetData = {
          ...defaultForm(),
          projectId: projectId || '',
          projectName: projectName || ''
        }
        try { localStorage.setItem('current-qa-report-data', JSON.stringify(resetData)) } catch { /* non-critical */ }
        return {
          form: resetData,
          generatedReport: ''
        }
      }),
      generatedReport: '',
      setGeneratedReport: (md) => set({ generatedReport: md }),
      savedReports: [],
      projects: [],

      fetchProjects: async (activeOnly = true) => {
        try {
          const user = useAppStore.getState().user
          const role = useAppStore.getState().role
          const isAdmin = role === 'admin' || role === 'super_admin'

          let data: { id: string; name: string; project_code: string; description?: string; status: string; metadata?: Record<string, unknown> | null; created_by: string; created_at: string; updated_at: string }[] | null = null
          let error: { message: string } | null = null

          if (isAdmin) {
            let query = supabase
              .from('projects')
              .select('id, name, project_code, description, status, metadata, created_by, created_at, updated_at')

            if (activeOnly) {
              query = query.eq('status', 'active')
            }

            const response = await query.order('name', { ascending: true })
            data = response.data
            error = response.error
          } else if (user?.id) {
            // Managers and other roles: only projects they belong to (RLS 065 also enforces)
            let query = supabase
              .from('project_members')
              .select(`
                projects!inner (
                  id, name, project_code, description, status, metadata, created_by, created_at, updated_at
                )
              `)
              .eq('user_id', user.id)

            if (activeOnly) {
              query = query.eq('projects.status', 'active')
            }

            const response = await query
            error = response.error
            const byId = new Map<string, { id: string; name: string; project_code: string; description?: string; status: string; metadata?: Record<string, unknown> | null; created_by: string; created_at: string; updated_at: string }>()
            for (const row of (response.data || []) as unknown as { projects: { id: string; name: string; project_code: string; description?: string; status: string; metadata?: Record<string, unknown> | null; created_by: string; created_at: string; updated_at: string } }[]) {
              const p = row.projects
              if (p?.id) byId.set(p.id, p)
            }
            data = Array.from(byId.values()).sort((a, b) =>
              String(a.name || '').localeCompare(String(b.name || ''))
            )
          } else {
            data = []
          }

          if (error) throw error
          if (data) {
            const mapped: ProjectConfig[] = data.map(p => {
              cacheProjectBoardroomConfig(
                p.id,
                p.name,
                resolveBoardroomAnimationEnabled(p.metadata),
              )
              return {
                id: p.id,
                projectName: p.name,
                projectCode: p.project_code,
                description: p.description || '',
                status: p.status === 'active' ? 'Active' : 'Inactive',
                isActive: p.status === 'active',
                createdBy: p.created_by,
                createdAt: p.created_at,
                updatedAt: p.updated_at,
                deletedAt: null
              }
            })
            set({ projects: mapped })
          }
        } catch (e) {
          console.error('Error fetching projects from Supabase:', String(e).replace(/[\r\n]/g, ' '))
        }
      },

      saveProject: async (project) => {
        const user = useAppStore.getState().user
        if (!user) return
        try {
          const payload: {
            name: string
            project_code: string
            description: string | undefined
            status: string
            updated_at: string
            created_by?: string
            created_at?: string
          } = {
            name: project.projectName,
            project_code: project.projectCode,
            description: project.description,
            status: project.status === 'Active' ? 'active' : 'archived',
            updated_at: new Date().toISOString(),
          }
          if (project.id) {
            const { error } = await supabase
              .from('projects')
              .update(payload)
              .eq('id', project.id)
            if (error) throw error
          } else {
            payload.created_by = user.id
            payload.created_at = new Date().toISOString()
            const { error } = await supabase
              .from('projects')
              .insert(payload)
            if (error) throw error
          }
          await get().fetchProjects(false)
        } catch (e) {
          console.error('Error saving project to Supabase:', String(e).replace(/[\r\n]/g, ' '))
          throw e
        }
      },

      deleteProject: async (id) => {
        try {
          const { error } = await supabase
            .from('projects')
            .update({
              status: 'archived'
            })
            .eq('id', id)
          if (error) throw error
          await get().fetchProjects(false)
        } catch (e) {
          console.error('Error archiving project from Supabase:', String(e).replace(/[\r\n]/g, ' '))
          throw e
        }
      },

      saveReport: async (report, options) => {
        const user = useAppStore.getState().user
        if (!user) {
          throw new Error('User not authenticated')
        }

        // Validate required fields
        if (!report.projectId) {
          throw new Error('Project ID is required to save the report')
        }

        let persistedId = report.id
        let persistedUserId = report.userId || user.id
        const reportName = (report.name || '').trim() || undefined
        const baseFields = {
          week: report.week,
          project: report.project,
          project_id: report.projectId,
          generated_date: report.generatedDate,
          created_by: report.createdBy,
          // Persist custom name inside form_data (no DB migration required)
          markdown: report.markdown,
          form_data: {
            ...report.form,
            projectId: report.projectId,
            projectName: report.project,
            __reportName: reportName ?? null,
          },
          status: report.status,
        }

        const isExplicitUpdate =
          options?.saveMode === 'update' ||
          (!options?.saveMode && get().savedReports.some(r => r.id === report.id))

        try {
          if (isExplicitUpdate) {
            // Explicit UPDATE omits user_id so we never trigger ownership conflicts on team rows.
            const { data: updatedRows, error: updateError } = await supabase
              .from('weekly_reports')
              .update(baseFields)
              .eq('id', report.id)
              .select('id, user_id')

            if (updateError) {
              if (updateError.code === '42501' && options?.fallbackToCreateOnRls) {
                const freshId = crypto.randomUUID()
                const { error: insertError } = await supabase
                  .from('weekly_reports')
                  .insert({ id: freshId, user_id: user.id, ...baseFields })
                if (insertError) {
                  console.error('Supabase error saving report:', insertError)
                  throw new Error(`Failed to save report: ${insertError.message}`)
                }
                persistedId = freshId
                persistedUserId = user.id
              } else {
                console.error('Supabase error saving report:', updateError)
                throw new Error(`Failed to save report: ${updateError.message}`)
              }
            } else if (!updatedRows || updatedRows.length === 0) {
              // RLS USING filtered the row out cleanly (0 rows updated) -> fall back or surface permission error.
              if (options?.fallbackToCreateOnRls) {
                const freshId = crypto.randomUUID()
                const { error: insertError } = await supabase
                  .from('weekly_reports')
                  .insert({ id: freshId, user_id: user.id, ...baseFields })
                if (insertError) {
                  console.error('Supabase error saving report:', insertError)
                  throw new Error(`Failed to save report: ${insertError.message}`)
                }
                persistedId = freshId
                persistedUserId = user.id
              } else {
                throw new Error('You can only update reports you created unless you have Manager or QA Lead access.')
              }
            } else {
              persistedUserId = (updatedRows[0] as { user_id?: string }).user_id || persistedUserId
            }
          } else {
            const { error: insertError } = await supabase
              .from('weekly_reports')
              .insert({
                id: report.id,
                user_id: user.id,
                ...baseFields,
              })
            if (insertError) {
              console.error('Supabase error saving report:', insertError)
              throw new Error(`Failed to save report: ${insertError.message}`)
            }
          }
        } catch (e) {
          console.error('Error saving report to Supabase:', String(e).replace(/[\r\n]/g, ' '))
          throw e // Re-throw to propagate to UI
        }

        // Maintain local store cache — keep last 50, never auto-delete from Supabase
        const normalized: SavedReport = {
          ...report,
          id: persistedId,
          userId: persistedUserId,
          name: reportName,
        }
        set((s) => {
          const merged = [normalized, ...s.savedReports.filter(r => r.id !== persistedId)]
          return { savedReports: merged.slice(0, 50) }
        })
      },

      deleteReport: async (id) => {
        const user = useAppStore.getState().user
        if (!user) {
          throw new Error('User not authenticated')
        }
        try {
          const { error } = await supabase
            .from('weekly_reports')
            .delete()
            .eq('id', id)
          if (error) throw error
        } catch (e) {
          console.error('Error deleting report from Supabase:', String(e).replace(/[\r\n]/g, ' '))
          throw e // Re-throw so the UI doesn't show a false "deleted" state
        }
        // Only drop from local cache after the DB delete actually succeeded
        set((s) => ({ savedReports: s.savedReports.filter(r => r.id !== id) }))
      },

      fetchReports: async (projectId) => {
        const user = useAppStore.getState().user
        if (!user) return
        try {
          // No longer filtering by user_id here - let RLS policies handle visibility
          // This allows managers and QA leads to see team reports from shared projects
          let query = supabase
            .from('weekly_reports')
            .select('*')

          if (projectId) {
            query = query.eq('project_id', projectId)
          }

          const { data, error } = await query
            .order('generated_date', { ascending: false })
            .limit(50) // Increased limit to show more team reports

          if (error) throw error
          if (data) {
            const mapped: SavedReport[] = data.map(r => {
              const rawName = r.form_data?.__reportName
              const name = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : undefined
              const { __reportName: _omit, ...formWithoutName } = (r.form_data || {}) as Record<string, unknown>
              return {
                id: r.id,
                userId: r.user_id,
                name,
                week: r.week,
                project: r.project,
                projectId: r.project_id,
                generatedDate: r.generated_date,
                createdBy: r.created_by,
                markdown: r.markdown,
                form: ensureFormData({ ...formWithoutName, projectId: r.project_id, projectName: r.project }),
                status: r.status as 'Draft' | 'Final'
              }
            })
            set({ savedReports: mapped })
          }
        } catch (e) {
          console.error('Error fetching reports from Supabase:', String(e).replace(/[\r\n]/g, ' '))
        }
      },
      historySearch: '',
      setHistorySearch: (s) => set({ historySearch: s }),
    }),
    { name: 'qa-report-store', partialize: (s) => ({ savedReports: s.savedReports }) }
  )
)
