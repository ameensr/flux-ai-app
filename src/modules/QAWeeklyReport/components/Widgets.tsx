import React, { useState, useEffect, useMemo } from 'react'
import ReactDOM from 'react-dom'
import { GlassCard } from '@/components/ui/GlassCard'
import { useQAReportStore } from '../store'
import { usePermissions } from '@/hooks/usePermissions'
import { useTheme } from '@/context/ThemeContext'
import { Trash2, ExternalLink, Search, Copy, Pencil, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from '@/hooks/use-toast'
import { createFormSnapshot, getReportDisplayName, isPassStatus } from '../types'
import { SaveReportNameModal, type SaveReportConfirmPayload } from './SaveReportNameModal'

// ── Pie Chart ─────────────────────────────────────────────────────────────────

interface PieSlice { label: string; value: number; color: string; hex: string }

export function PieChart({ slices }: { slices: PieSlice[] }) {
  const { isDark } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)
  const total = slices.reduce((s, x) => s + x.value, 0)
  if (total === 0) {
    return (
      <div className="flex items-center justify-center w-full h-full">
        <svg viewBox="0 0 100 100" className="w-32 h-32">
          <circle cx="50" cy="50" r="36" fill="none" stroke={isDark ? 'rgba(120,152,186,0.16)' : '#E5EAF0'} strokeWidth="14" />
        </svg>
      </div>
    )
  }
  let angle = -90
  const paths = slices.map((slice, i) => {
    const deg = (slice.value / total) * 360
    const start = angle
    angle += deg
    const r = 38
    const cx = 50, cy = 50
    const a1 = (start * Math.PI) / 180
    const a2 = ((start + deg) * Math.PI) / 180
    const x1 = cx + r * Math.cos(a1)
    const y1 = cy + r * Math.sin(a1)
    const x2 = cx + r * Math.cos(a2)
    const y2 = cy + r * Math.sin(a2)
    const large = deg > 180 ? 1 : 0
    const midA = ((start + deg / 2) * Math.PI) / 180
    const tx = cx + (r * 0.65) * Math.cos(midA)
    const ty = cy + (r * 0.65) * Math.sin(midA)
    const isHovered = hovered === i
    const scale = isHovered ? 1.05 : 1
    return (
      <g key={slice.label}
        style={{ transformOrigin: '50px 50px', transform: `scale(${scale})`, transition: 'transform 0.2s' }}
        onMouseEnter={() => setHovered(i)}
        onMouseLeave={() => setHovered(null)}
      >
        <path
          d={`M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} Z`}
          fill={slice.hex}
          opacity={hovered !== null && !isHovered ? 0.45 : 0.94}
          style={{ transition: 'opacity 0.2s' }}
        />
        {isHovered && (
          <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle"
            fontSize="6" fontWeight="bold" fill="#FFFFFF" style={{ pointerEvents: 'none' }}>
            {Math.round((slice.value / total) * 100)}%
          </text>
        )}
      </g>
    )
  })

  const active = hovered !== null ? slices[hovered] : null
  const centerFill = isDark ? '#101A28' : '#FFFFFF'
  const textFill = isDark ? '#F1F5F9' : '#111827'
  const mutedFill = isDark ? '#9CB0C9' : '#7B8492'

  return (
    <div className="relative flex items-center justify-center">
      <svg viewBox="0 0 100 100" className="w-36 h-36">
        {paths}
        <circle cx="50" cy="50" r="20" fill={centerFill} />
        {active ? (
          <>
            <text x="50" y="47" textAnchor="middle" fontSize="8" fontWeight="bold" fill={textFill}>{active.value}</text>
            <text x="50" y="56" textAnchor="middle" fontSize="4.5" fill={mutedFill}>{active.label.split(' ')[0]}</text>
          </>
        ) : (
          <>
            <text x="50" y="47" textAnchor="middle" fontSize="9" fontWeight="bold" fill={textFill}>{total}</text>
            <text x="50" y="56" textAnchor="middle" fontSize="4.5" fill={mutedFill}>Total</text>
          </>
        )}
      </svg>
    </div>
  )
}

// ── Dashboard Widgets ─────────────────────────────────────────────────────────

export const DashboardWidgets: React.FC = () => {
  const { form } = useQAReportStore()
  const { isDark } = useTheme()
  const { defectsLastWeek: d, releaseItems } = form
  const total = d.reported || 1
  const closedPct = Math.round((d.closed / total) * 100)
  const passCount = releaseItems.filter(i => isPassStatus(i.status)).length

  const slices: PieSlice[] = [
    { label: 'Support Tickets', value: form.supportEmails, color: 'bg-[#142B4A] dark:bg-[#7898BA]', hex: isDark ? '#7898BA' : '#142B4A' },
    { label: 'New Features', value: form.newFeatures, color: 'bg-[#7898BA]', hex: isDark ? '#9EB8D4' : '#7898BA' },
    { label: 'Code Fixes', value: form.codeFixes, color: 'bg-[#5E82AA]', hex: '#5E82AA' },
    { label: 'Reported', value: d.reported, color: 'bg-[#C85A5A]', hex: isDark ? '#DC7373' : '#C85A5A' },
    { label: 'Open Defects', value: d.open, color: 'bg-[#D4953A]', hex: isDark ? '#DFAA52' : '#D4953A' },
    { label: 'Closed Defects', value: d.closed, color: 'bg-[#2F7A5D] dark:bg-[#4EAD87]', hex: isDark ? '#4EAD87' : '#2F7A5D' },
  ]

  return (
    <GlassCard hoverEffect={false} className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="label-xs">Weekly Metrics</span>
        <span className="text-[11px] font-bold text-[#2F7A5D] dark:text-[#4EAD87]">{closedPct}% closure rate</span>
      </div>

      <div className="flex items-center gap-4">
        <PieChart slices={slices} />
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          {slices.map(s => (
            <div key={s.label} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.hex }} />
                <span className="text-[11px] text-text-muted truncate">{s.label}</span>
              </div>
              <span className="text-xs font-bold text-text-primary shrink-0">{s.value}</span>
            </div>
          ))}
        </div>
      </div>

      {releaseItems.length > 0 && (
        <div className="pt-2 border-t border-border">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-text-muted">Release Pass Rate</span>
            <span className="text-sm font-bold text-[#2F7A5D] dark:text-[#4EAD87]">{passCount}/{releaseItems.length}</span>
          </div>
          <div className="h-2 bg-surface-secondary rounded-full overflow-hidden">
            <div className="h-full bg-[#2F7A5D] dark:bg-[#4EAD87] rounded-full transition-all duration-700"
              style={{ width: `${releaseItems.length ? Math.round((passCount / releaseItems.length) * 100) : 0}%` }} />
          </div>
        </div>
      )}
    </GlassCard>
  )
}

// ── Mini Bar Chart ────────────────────────────────────────────────────────────

export const DefectChart: React.FC = () => {
  const { form } = useQAReportStore()
  const { defectsLastWeek: lw, defectsMTD: mtd } = form

  const bars = [
    { label: 'Rep', lw: lw.reported, mtd: mtd.reported },
    { label: 'Open', lw: lw.open, mtd: mtd.open },
    { label: 'Fix', lw: lw.fixed, mtd: mtd.fixed },
    { label: 'Cls', lw: lw.closed, mtd: mtd.closed },
  ]
  const maxVal = Math.max(...bars.flatMap(b => [b.lw, b.mtd]), 1)

  return (
    <GlassCard hoverEffect={false} className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="label-xs">Defect Distribution</span>
        <div className="flex items-center gap-3 text-[10px] text-text-secondary">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#142B4A] dark:bg-[#7898BA] inline-block" /> Last Wk</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#7898BA] dark:bg-[#9EB8D4]/60 inline-block" /> MTD</span>
        </div>
      </div>
      <div className="flex items-end gap-4 h-28">
        {bars.map(b => (
          <div key={b.label} className="flex-1 flex flex-col items-center gap-1.5">
            <div className="w-full flex items-end gap-1.5 h-20">
              <div className="flex-1 bg-[#142B4A] dark:bg-[#7898BA] rounded-full transition-all duration-700" style={{ height: `${Math.max(6, (b.lw / maxVal) * 100)}%` }} />
              <div className="flex-1 bg-[#D8E2EE] dark:bg-white/15 rounded-full transition-all duration-700" style={{ height: `${Math.max(6, (b.mtd / maxVal) * 100)}%` }} />
            </div>
            <span className="text-[10px] font-medium text-text-muted">{b.label}</span>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}

// ── Report History ────────────────────────────────────────────────────────────

export const ReportHistory: React.FC<{ onReportLoaded?: (snapshot: string) => void }> = ({ onReportLoaded }) => {
  const { savedReports, deleteReport, saveReport, setGeneratedReport, setForm, historySearch, setHistorySearch, projects, form, fetchReports } = useQAReportStore()
  const { can } = usePermissions()
  const canDelete = can('qa-report', 'can_delete')
  const [page, setPage] = useState(1)
  const PER_PAGE = 5

  const [searchProject, setSearchProject] = useState(form.projectId || '')
  const [localSearchText, setLocalSearchText] = useState(historySearch)
  const [renaming, setRenaming] = useState<typeof savedReports[0] | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<typeof savedReports[0] | null>(null)

  useEffect(() => {
    if (form.projectId) {
      setSearchProject(form.projectId)
    }
  }, [form.projectId])

  const filtered = savedReports.filter(r => {
    if (searchProject && r.projectId !== searchProject) return false

    if (historySearch) {
      const q = historySearch.toLowerCase()
      const matchText = [getReportDisplayName(r), r.project, r.week, r.createdBy, r.status].some(v =>
        v?.toLowerCase().includes(q),
      )
      if (!matchText) return false
    }

    return true
  })

  const pages = Math.ceil(filtered.length / PER_PAGE)
  const visible = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  const renameExistingNames = useMemo(() => {
    if (!renaming) return []
    return savedReports
      .filter(r => r.projectId === renaming.projectId && r.id !== renaming.id)
      .map(r => getReportDisplayName(r))
  }, [renaming, savedReports])

  const renameRecentNames = useMemo(() => {
    if (!renaming) return []
    const seen = new Set<string>()
    const names: string[] = []
    for (const r of [...savedReports]
      .filter(r => r.projectId === renaming.projectId)
      .sort((a, b) => new Date(b.generatedDate).getTime() - new Date(a.generatedDate).getTime())) {
      const n = getReportDisplayName(r).trim()
      const key = n.toLowerCase()
      if (!n || seen.has(key)) continue
      seen.add(key)
      names.push(n)
      if (names.length >= 12) break
    }
    return names
  }, [renaming, savedReports])

  // Reset to last valid page if current page exceeds available pages
  useEffect(() => {
    if (page > pages && pages > 0) {
      setPage(pages)
    } else if (pages === 0) {
      setPage(1)
    }
  }, [filtered.length, page, pages])

  const open = (r: typeof savedReports[0]) => {
    setGeneratedReport(r.markdown)
    setForm(r.form)
    toast({ title: 'Report Loaded', description: getReportDisplayName(r) })
    if (onReportLoaded) {
      onReportLoaded(createFormSnapshot(r.form))
    }
  }

  const duplicate = async (r: typeof savedReports[0]) => {
    const base = getReportDisplayName(r)
    const newR = {
      ...r,
      id: crypto.randomUUID(),
      name: `${base} (Copy)`,
      generatedDate: new Date().toISOString(),
    }
    try {
      await saveReport(newR, { saveMode: 'create' })
      toast({ title: 'Duplicated', description: `Saved as “${newR.name}”.` })
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Duplicate Failed',
        description: e instanceof Error ? e.message : 'Could not duplicate the report.',
      })
    }
  }

  const handleRenameConfirm = async (payload: SaveReportConfirmPayload) => {
    if (!renaming) return
    const target = renaming
    const statusChanged = target.status !== payload.status
    setRenaming(null)
    try {
      await saveReport({ ...target, name: payload.name, status: payload.status }, { saveMode: 'update' })
      toast({
        title: statusChanged ? 'Report Updated' : 'Report Renamed',
        description: statusChanged
          ? `“${payload.name}” marked as ${payload.status}.`
          : `Updated to “${payload.name}”.`,
      })
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: e instanceof Error ? e.message : 'Could not update the report.',
      })
    }
  }

  const handleDelete = async (r: typeof savedReports[0]) => {
    setConfirmDelete(null)
    try {
      await deleteReport(r.id)
      toast({ title: 'Report Deleted', description: `“${getReportDisplayName(r)}” removed from history.` })
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: e instanceof Error ? e.message : 'Could not delete the report. Please try again.',
      })
    }
  }

  return (
    <section
      aria-label="Report History"
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4"
    >
      {/* Subtle corner glow orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-32 w-32 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Minimal Editorial Header */}
      <div className="relative flex items-end justify-between gap-3 pb-3.5 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
            Saved Snapshots · Archive
          </span>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
            Report History
          </h3>
        </div>

        <div className="text-right leading-none shrink-0">
          <span className="block text-[24px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white">
            {savedReports.length}
          </span>
          <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
            Saved
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="relative flex flex-col gap-2">
        <div className="flex flex-col gap-1 text-left">
          <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
            Project
          </label>
          <select
            value={searchProject}
            onChange={e => {
              const val = e.target.value
              setSearchProject(val)
              fetchReports(val || undefined)
            }}
            className="w-full rounded-2xl border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-[#0B111E]/60 px-3.5 py-2 text-[12px] font-medium text-[#111827] dark:text-slate-100 focus:border-[#7898BA] focus:outline-none transition-colors"
          >
            <option value="" className="bg-white dark:bg-[#0F172A] text-[#111827] dark:text-slate-100">All Projects</option>
            {projects.map(p => (
              <option key={p.id} value={p.id} className="bg-white dark:bg-[#0F172A] text-[#111827] dark:text-slate-100">
                {p.projectName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-[#0B111E]/60 pl-3.5 pr-1.5 py-1 focus-within:border-[#7898BA] transition-colors">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
          <input
            className="bg-transparent text-[12px] text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none w-full"
            placeholder="Search name, project, week…"
            value={localSearchText}
            onChange={e => setLocalSearchText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                setHistorySearch(localSearchText)
              }
            }}
          />
          {localSearchText && (
            <button
              type="button"
              onClick={() => {
                setLocalSearchText('')
                setHistorySearch('')
              }}
              aria-label="Clear report search"
              className="p-1 rounded-full text-[#94A3B8] hover:text-[#142B4A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setHistorySearch(localSearchText)}
            className="px-3 py-1 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] text-[11px] font-semibold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
          >
            Search
          </button>
        </div>
      </div>

      {/* Hairline-Divided Saved Reports List */}
      <div className="relative rounded-2xl border border-[#E5EAF0]/90 dark:border-white/[0.07] bg-white/75 dark:bg-[#0B111E]/45 divide-y divide-[#EEF2F6] dark:divide-white/[0.05] overflow-hidden">
        {visible.length === 0 && (
          <p className="py-7 text-center text-xs text-[#94A3B8] dark:text-slate-500">
            No saved reports match your filter.
          </p>
        )}
        {visible.map(r => {
          const displayName = getReportDisplayName(r)
          const isDraft = r.status === 'Draft'
          return (
            <div
              key={r.id}
              className="group flex items-center justify-between gap-2.5 px-3.5 py-3 hover:bg-[#F8FAFC] dark:hover:bg-white/[0.03] transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => open(r)}
                    className="text-[13px] font-semibold text-[#111827] dark:text-white truncate text-left hover:text-[#142B4A] dark:hover:text-[#9EB8D4] transition-colors cursor-pointer"
                    title={displayName}
                  >
                    {displayName}
                  </button>
                  <span
                    className={cn(
                      'shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-semibold uppercase tracking-wider border',
                      isDraft
                        ? 'border-amber-200/80 bg-amber-50/80 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300'
                        : 'border-emerald-200/80 bg-emerald-50/80 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
                    )}
                  >
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        isDraft ? 'bg-amber-500' : 'bg-emerald-500',
                      )}
                    />
                    {r.status}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#7B8492] dark:text-slate-400 truncate">
                  {r.project}
                  {r.week && r.name ? ` · ${r.week}` : ''}
                  {' · '}
                  {new Date(r.generatedDate).toLocaleDateString()} at {new Date(r.generatedDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>

              <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => open(r)}
                  className="p-1.5 rounded-full hover:bg-[#EEF2F6] dark:hover:bg-white/10 text-[#64748B] hover:text-[#142B4A] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                  title="Open report"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRenaming(r)}
                  className="p-1.5 rounded-full hover:bg-[#EEF2F6] dark:hover:bg-white/10 text-[#64748B] hover:text-[#142B4A] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                  title="Edit name & status"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicate(r)}
                  className="p-1.5 rounded-full hover:bg-[#EEF2F6] dark:hover:bg-white/10 text-[#64748B] hover:text-[#142B4A] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                  title="Duplicate report"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(r)}
                    className="p-1.5 rounded-full hover:bg-rose-500/10 text-[#64748B] hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    title="Delete report"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Minimal Pill Pagination */}
      {pages > 1 && (
        <div className="relative flex items-center justify-center gap-1.5">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPage(i + 1)}
              className={cn(
                'w-7 h-7 rounded-full text-[11px] font-semibold tabular-nums transition-all cursor-pointer',
                page === i + 1
                  ? 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] shadow-xs'
                  : 'border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[#64748B] dark:text-slate-400 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white'
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <SaveReportNameModal
        open={!!renaming}
        mode="rename"
        initialName={renaming ? getReportDisplayName(renaming) : ''}
        initialStatus={renaming?.status || 'Final'}
        existingNames={renameExistingNames}
        recentNames={renameRecentNames}
        ignoreName={renaming ? getReportDisplayName(renaming) : undefined}
        confirmLabel="Save changes"
        title="Edit report"
        description="Update the name or change Draft / Final status."
        onCancel={() => setRenaming(null)}
        onConfirm={handleRenameConfirm}
      />

      {/* Delete confirmation dialog rendered in portal so sticky wrapper never clips */}
      {confirmDelete && ReactDOM.createPortal(
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-report-confirm-title"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="relative w-full max-w-[380px] overflow-hidden rounded-[22px] border border-[#E5EAF0] dark:border-white/[0.1] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/90 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 shadow-[0_22px_50px_-14px_rgba(20,43,74,0.28)] dark:shadow-[0_26px_60px_-14px_rgba(0,0,0,0.75)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="relative px-5 pt-4 pb-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border border-rose-200/80 dark:border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Trash2 className="w-4 h-4" />
              </div>

              <div className="min-w-0 flex-1 pr-6">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
                  Archive Action
                </span>
                <h3
                  id="delete-report-confirm-title"
                  className="mt-0.5 text-[14.5px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white leading-snug"
                >
                  Delete Report
                </h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#64748B] dark:text-slate-400">
                  Remove{' '}
                  <span className="font-semibold text-[#111827] dark:text-white">&ldquo;{getReportDisplayName(confirmDelete)}&rdquo;</span>{' '}
                  from Report History? This cannot be undone.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#64748B] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative flex items-center justify-end gap-2 px-5 py-3 border-t border-[#E5EAF0]/90 dark:border-white/[0.07] bg-white/75 dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="h-8 px-4 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.05] text-[11.5px] font-medium text-[#475569] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDelete)}
                className="h-8 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-semibold transition-colors shadow-xs cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  )
}
