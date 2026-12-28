import React, { useState, useEffect, useRef } from 'react'
import ReactDOM from 'react-dom'
import { useQAReportStore } from '../store'
import type { ReleaseItem } from '../types'
import { isPassStatus } from '../types'
import { useDailyReportStore } from '@/modules/DailyUpdateReport/store'
import { useColumnConfigStore } from '@/modules/DailyUpdateReport/columnConfigStore'
import { toast } from '@/hooks/use-toast'
import { Plus, Trash2, Copy, Download, Upload, Search, Columns, Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTheme } from '@/context/ThemeContext'
import { ColumnMappingModal } from './ColumnMappingModal'
import { ImportFromQAOHModal } from './ImportFromQAOHModal'
import { applyReleaseMapping, mergeReleaseImport, type MappingEntry } from '../dupImportMapping'
import { importReleaseTasks } from '../qaohImportMapping'
import type { ReleaseTask } from '@/modules/ReleaseTaskTracker/types'
import { usePermissions } from '@/hooks/usePermissions'
import {
  applyVisibilityToSchema,
  buildDestinationColumnsFromMapping,
  ensureAssigneeColumnInSchema,
  hydrateSchemaFromLegacy,
  mergeColumnSchemas,
  orderedVisibleColumns,
  visibilityMapFromSchema,
} from '../qaReportColumnSchema'
import { fetchProjectDropdownsByCategory } from '@/modules/ProjectHub/projectDropdownService'

const newItem = (): ReleaseItem => ({
  id: crypto.randomUUID(), taskId: '', featureName: '', assignee: '',
  status: 'Not Started', priority: 'Medium', remarks: '',
})

const sel = 'bg-transparent border-none focus:outline-none text-[12.5px] text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 w-full'
const cell = 'px-3 py-2.5'

export const ReleaseTable: React.FC = () => {
  const { form, setForm } = useQAReportStore()
  const { fetchReportRows } = useDailyReportStore()
  const { getColumns, fetchColumnConfigs } = useColumnConfigStore()
  const { isDark } = useTheme()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [importing, setImporting] = useState(false)
  const [showColumnMenu, setShowColumnMenu] = useState(false)
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 })
  const [showMappingModal, setShowMappingModal] = useState(false)
  const [showQAOHModal, setShowQAOHModal] = useState(false)
  const [importingQAOH, setImportingQAOH] = useState(false)
  const columnButtonRef = useRef<HTMLButtonElement>(null)
  const { can } = usePermissions()

  const [statusOptions, setStatusOptions] = useState<string[]>([])
  const [priorityOptions, setPriorityOptions] = useState<string[]>([])

  useEffect(() => {
    if (!form.projectId) {
      setStatusOptions([])
      setPriorityOptions([])
      return
    }
    Promise.all([
      fetchProjectDropdownsByCategory(form.projectId, 'status'),
      fetchProjectDropdownsByCategory(form.projectId, 'priority'),
    ]).then(([statusRows, priorityRows]) => {
      setStatusOptions(statusRows.map(r => r.value))
      setPriorityOptions(priorityRows.map(r => r.value))
    }).catch(() => {})
  }, [form.projectId])

  const items = form.releaseItems

  const legacyCustomLabels: Record<string, string> = {}
  items.forEach(i => {
    if (!i.customFields) return
    Object.keys(i.customFields).forEach(key => {
      if (!legacyCustomLabels[key]) {
        const col = getColumns('release').find(c => c.internal_key === key)
        legacyCustomLabels[key] = col?.display_name || key
      }
    })
  })

  const columnSchema = hydrateSchemaFromLegacy(
    'release',
    form.releaseColumnSchema,
    form.visibleReleaseColumns,
    legacyCustomLabels,
  )
  const visibleColumnsList = orderedVisibleColumns(columnSchema)
  const visibleColumns = visibilityMapFromSchema(columnSchema)

  useEffect(() => {
    if (showColumnMenu && columnButtonRef.current) {
      const rect = columnButtonRef.current.getBoundingClientRect()
      setDropdownPosition({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right
      })
    }
  }, [showColumnMenu])

  const getPriorityColor = (priority: string) => {
    const normalizedPriority = priority.toLowerCase()
    if (normalizedPriority.includes('critical')) return 'text-rose-600 dark:text-rose-400 font-semibold'
    if (normalizedPriority.includes('high')) return 'text-amber-600 dark:text-amber-400 font-semibold'
    if (normalizedPriority.includes('medium')) return 'text-[#142B4A] dark:text-[#9EB8D4] font-medium'
    if (normalizedPriority.includes('low')) return 'text-emerald-600 dark:text-emerald-400 font-medium'
    return 'text-[#64748B] dark:text-slate-400'
  }

  const getStatusColor = (status: string) => {
    const normalizedStatus = status.toLowerCase()
    if (normalizedStatus.includes('pass')) return 'text-emerald-600 dark:text-emerald-400 font-semibold'
    if (normalizedStatus.includes('fail')) return 'text-rose-600 dark:text-rose-400 font-semibold'
    if (normalizedStatus.includes('blocked')) return 'text-amber-600 dark:text-amber-400 font-semibold'
    if (normalizedStatus.includes('progress')) return 'text-[#142B4A] dark:text-[#9EB8D4] font-medium'
    return 'text-[#64748B] dark:text-slate-400'
  }

  const filtered = items.filter(i => {
    const q = search.toLowerCase()
    if (!q) return true
    const builtin = [i.taskId, i.featureName, i.assignee, i.remarks].some(v => v.toLowerCase().includes(q))
    const custom = Object.values(i.customFields || {}).some(v => String(v ?? '').toLowerCase().includes(q))
    return builtin || custom
  })

  const update = (id: string, patch: Partial<ReleaseItem>) =>
    setForm({ releaseItems: items.map(i => i.id === id ? { ...i, ...patch } : i) })

  const updateCustomField = (id: string, key: string, value: string) =>
    setForm({ releaseItems: items.map(i => i.id === id ? { ...i, customFields: { ...i.customFields, [key]: value } } : i) })

  const addRow = () => setForm({ releaseItems: [...items, newItem()] })

  const deleteSelected = () => {
    const next = selected.size ? items.filter(i => !selected.has(i.id)) : items.slice(0, -1)
    setForm({ releaseItems: next }); setSelected(new Set())
  }

  const duplicate = () => {
    const dupes = items.filter(i => selected.has(i.id)).map(i => ({ ...i, id: crypto.randomUUID() }))
    setForm({ releaseItems: [...items, ...dupes] })
  }

  const exportCSV = () => {
    const header = visibleColumnsList.map(col => col.label).join(',')
    const rows = items.map(i => {
      const values = visibleColumnsList.map(col => {
        if (col.kind === 'custom') return `"${i.customFields?.[col.id] ?? ''}"`
        return `"${(i as any)[col.id] ?? ''}"`
      })
      return values.join(',')
    })
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'release-testing-status.csv'; a.click()
    toast({ title: 'Export successful', description: `Exported ${items.length} rows with ${visibleColumnsList.length} columns to CSV` })
  }

  const toggleColumn = (colId: string) => {
    const nextSchema = applyVisibilityToSchema(columnSchema, colId)
    setForm({
      releaseColumnSchema: nextSchema,
      visibleReleaseColumns: visibilityMapFromSchema(nextSchema),
    })
  }

  const importFromDailyReport = async () => {
    if (!form.projectId) {
      toast({ variant: 'destructive', title: 'No project selected', description: 'Select a project for this QA report before importing from Daily Update Report.' })
      return
    }
    setImporting(true)
    try {
      if (useDailyReportStore.getState().selectedProjectId !== form.projectId) {
        await useDailyReportStore.getState().setSelectedProjectId(form.projectId)
      } else if (useDailyReportStore.getState().syncStatus === 'saving') {
        await useDailyReportStore.getState().syncRowsToDatabase()
      }
      await fetchReportRows({ force: true })
      const rows = useDailyReportStore.getState().releaseRows
      if (!rows.length) {
        toast({ title: 'No daily report data', description: 'Release Testing Log in Daily Update Report is empty for this project.' })
        return
      }
      await fetchColumnConfigs('release', form.projectId)
      setShowMappingModal(true)
    } finally {
      setImporting(false)
    }
  }

  const handleMappingConfirm = async (mapping: Record<string, MappingEntry>, _remember: boolean, destinationOrder: string[]) => {
    setShowMappingModal(false)
    setImporting(true)
    try {
      if (useDailyReportStore.getState().syncStatus === 'saving') {
        await useDailyReportStore.getState().syncRowsToDatabase()
      }
      await fetchReportRows({ force: true })
      const rows = useDailyReportStore.getState().releaseRows
      const columns = getColumns('release')
      const { items: mappedItems } = await applyReleaseMapping(rows, columns, mapping)

      const { rows: mergedRows, added, updated } = mergeReleaseImport(items, mappedItems)
      if (!added && !updated) {
        toast({ title: 'Nothing to import', description: 'No Release rows were returned from Daily Update Report.' })
        return
      }

      const incomingSchema = ensureAssigneeColumnInSchema(
        'release',
        buildDestinationColumnsFromMapping('release', columns, mapping, destinationOrder),
        mergedRows.some(r => !!r.assignee),
      )
      const nextSchema = items.length === 0
        ? incomingSchema
        : mergeColumnSchemas(columnSchema, incomingSchema)

      setForm({
        releaseItems: mergedRows,
        releaseColumnSchema: nextSchema,
        visibleReleaseColumns: visibilityMapFromSchema(nextSchema),
      })
      const parts = [
        added ? `${added} added` : null,
        updated ? `${updated} updated` : null,
      ].filter(Boolean).join(', ')
      toast({ title: 'Imported from Daily Report', description: `${parts} in Release Testing Log.` })
    } finally {
      setImporting(false)
    }
  }

  const toggleSelect = (id: string) => setSelected(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
  })

  const passRate = items.length ? Math.round(items.filter(i => isPassStatus(i.status)).length / items.length * 100) : 0

  return (
    <section
      aria-label="Release Testing Log"
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Minimal Editorial Header & Action Strip */}
      <div className="relative flex flex-col gap-3 pb-3.5 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-end gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
                Release QA Matrix
              </span>
              <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
                Release Testing Log
              </h3>
            </div>

            {items.length > 0 && visibleColumns.status !== false && (
              <span
                className="mb-0.5 inline-flex items-center rounded-full border border-emerald-200/80 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 cursor-help"
                title={`Based on completed status: ${items.filter(i => isPassStatus(i.status)).length} passed out of ${items.length} total items`}
              >
                {passRate}% Pass Rate
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.04] focus-within:border-[#7898BA] transition-colors">
              <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
              <input
                className="bg-transparent text-[12px] text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none w-28 sm:w-32"
                placeholder="Search items…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] hover:opacity-90 transition-all cursor-pointer"
              title="Add new row"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteSelected}
              className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[#64748B] hover:text-rose-600 hover:border-rose-200 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
              title="Delete selected rows"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={duplicate}
              disabled={selected.size === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[11px] font-medium text-[#5E6B7D] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white transition-colors disabled:opacity-35 cursor-pointer"
              title="Duplicate selected rows"
            >
              <Copy className="w-3 h-3" /> Dupe
            </button>
            <button
              type="button"
              onClick={exportCSV}
              className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[#5E6B7D] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white transition-colors cursor-pointer"
              title="Export to CSV"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              ref={columnButtonRef}
              type="button"
              onClick={() => setShowColumnMenu(!showColumnMenu)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[11px] font-medium text-[#5E6B7D] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white transition-colors cursor-pointer"
              title="Customize columns"
            >
              <Columns className="w-3 h-3" /> Columns
            </button>
          </div>
        </div>

        {/* Quiet Import Strip */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={importFromDailyReport}
            disabled={importing}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA]/90 dark:bg-white/[0.04] text-[11px] font-medium text-[#142B4A] dark:text-slate-300 hover:border-[#7898BA] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            title="Import data from Daily Update Report"
          >
            <Upload className={`w-3 h-3 text-[#7898BA] ${importing ? 'animate-spin' : ''}`} />
            {importing ? 'Loading…' : 'Import from DUP'}
          </button>
          {can('release-tracker', 'can_view') && (
            <button
              type="button"
              onClick={() => {
                if (!form.projectId) {
                  toast({ variant: 'destructive', title: 'No project selected', description: 'Select a project for this QA report before importing from QAOH.' })
                  return
                }
                setShowQAOHModal(true)
              }}
              disabled={importingQAOH}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA]/90 dark:bg-white/[0.04] text-[11px] font-medium text-[#142B4A] dark:text-slate-300 hover:border-[#7898BA] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
              title="Import data from QA Operations Hub — Release Task Register"
            >
              <Upload className={`w-3 h-3 text-[#7898BA] ${importingQAOH ? 'animate-spin' : ''}`} />
              {importingQAOH ? 'Loading…' : 'Import From QAOH'}
            </button>
          )}
        </div>
      </div>

      {showColumnMenu && ReactDOM.createPortal(
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setShowColumnMenu(false)} />
          <div
            className={cn(
              "fixed w-56 rounded-2xl shadow-2xl z-[9999] backdrop-blur-xl border max-h-80 overflow-y-auto",
              isDark
                ? "bg-[#111827]/95 border-white/15"
                : "bg-white/95 border-[#E5EAF0]"
            )}
            style={{
              top: `${dropdownPosition.top}px`,
              right: `${dropdownPosition.right}px`
            }}
          >
            <div className={cn(
              "px-3.5 py-2.5 border-b sticky top-0 z-10",
              isDark ? "bg-[#111827] border-white/10" : "bg-white border-[#E5EAF0]"
            )}>
              <p className={cn(
                "text-[10px] font-semibold uppercase tracking-[0.12em]",
                isDark ? "text-slate-300" : "text-[#5E6B7D]"
              )}>Visible Columns</p>
            </div>
            <div className="py-1">
              {columnSchema.map(col => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => toggleColumn(col.id)}
                  className={cn(
                    "w-full px-3.5 py-2 text-left text-xs transition-all flex items-center justify-between cursor-pointer",
                    isDark
                      ? "text-slate-300 hover:text-white hover:bg-white/5"
                      : "text-[#334155] hover:text-[#111827] hover:bg-[#F4F7FA]"
                  )}
                >
                  <span className="flex-1 truncate">{col.label}</span>
                  {visibleColumns[col.id] ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                  ) : (
                    <EyeOff className={cn(
                      "w-3.5 h-3.5 flex-shrink-0",
                      isDark ? "text-slate-600" : "text-slate-300"
                    )} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </>,
        document.body
      )}

      {/* Minimal Editorial Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-white/80 dark:bg-[#0B111E]/55">
        <table className="w-full text-sm min-w-[640px]">
          <thead>
            <tr className="bg-[#F6F8FB]/90 dark:bg-white/[0.03] border-b border-[#E5EAF0] dark:border-white/[0.07] text-left">
              <th className="px-3 py-2.5 w-8">
                <input
                  type="checkbox"
                  className="accent-[#142B4A] dark:accent-[#7898BA] rounded"
                  onChange={e => setSelected(e.target.checked ? new Set(items.map(i => i.id)) : new Set())}
                />
              </th>
              {visibleColumnsList.map(col => (
                <th key={col.id} className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F6] dark:divide-white/[0.05]">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={visibleColumnsList.length + 1} className="text-center py-9 text-[#94A3B8] dark:text-slate-500 text-xs">
                  No items logged. Click + to add a row or import above.
                </td>
              </tr>
            )}
            {filtered.map(item => (
              <tr key={item.id} className={cn('hover:bg-[#F8FAFC] dark:hover:bg-white/[0.025] transition-colors', selected.has(item.id) && 'bg-[#EEF3F9]/75 dark:bg-[#7898BA]/10')}>
                <td className={cell}>
                  <input
                    type="checkbox"
                    className="accent-[#142B4A] dark:accent-[#7898BA] rounded"
                    checked={selected.has(item.id)}
                    onChange={() => toggleSelect(item.id)}
                  />
                </td>
                {visibleColumnsList.map(col => {
                  if (col.kind === 'custom') {
                    return (
                      <td key={col.id} className={cell}>
                        <input
                          className={sel}
                          value={item.customFields?.[col.id] ?? ''}
                          onChange={e => updateCustomField(item.id, col.id, e.target.value)}
                          placeholder={col.label}
                        />
                      </td>
                    )
                  }
                  if (col.id === 'taskId') {
                    return <td key={col.id} className={cell}><input className={`${sel} font-mono text-[12px]`} value={item.taskId} onChange={e => update(item.id, { taskId: e.target.value })} placeholder="RT-001" /></td>
                  }
                  if (col.id === 'featureName') {
                    return <td key={col.id} className={cell}><input className={sel} value={item.featureName} onChange={e => update(item.id, { featureName: e.target.value })} placeholder="Feature name" /></td>
                  }
                  if (col.id === 'assignee') {
                    return <td key={col.id} className={cell}><input className={sel} value={item.assignee} onChange={e => update(item.id, { assignee: e.target.value })} placeholder="Name" /></td>
                  }
                  if (col.id === 'status') {
                    return (
                      <td key={col.id} className={cell}>
                        <select className={`w-full rounded-lg border border-[#E5EAF0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#111827] px-2 py-1 text-[11.5px] focus:border-[#7898BA] focus:outline-none ${getStatusColor(item.status)}`} value={item.status} onChange={e => update(item.id, { status: e.target.value as any })}>
                          {statusOptions.length > 0
                            ? statusOptions.map(s => <option key={s} value={s}>{s}</option>)
                            : <option value={item.status}>{item.status || '—'}</option>
                          }
                        </select>
                      </td>
                    )
                  }
                  if (col.id === 'priority') {
                    return (
                      <td key={col.id} className={cell}>
                        <select className={`w-full rounded-lg border border-[#E5EAF0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#111827] px-2 py-1 text-[11.5px] focus:border-[#7898BA] focus:outline-none ${getPriorityColor(item.priority)}`} value={item.priority} onChange={e => update(item.id, { priority: e.target.value as any })}>
                          {priorityOptions.length > 0
                            ? priorityOptions.map(p => <option key={p} value={p}>{p}</option>)
                            : <option value={item.priority}>{item.priority || '—'}</option>
                          }
                        </select>
                      </td>
                    )
                  }
                  if (col.id === 'remarks') {
                    return <td key={col.id} className={cell}><input className={sel} value={item.remarks} onChange={e => update(item.id, { remarks: e.target.value })} placeholder="Remarks" /></td>
                  }
                  return null
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] tabular-nums text-[#7B8492] dark:text-slate-400">
        {items.length} item{items.length !== 1 ? 's' : ''} · {visibleColumnsList.length} of {columnSchema.length} columns visible
      </p>

      <ColumnMappingModal
        open={showMappingModal}
        onClose={() => setShowMappingModal(false)}
        tableKey="release"
        columns={getColumns('release')}
        projectId={form.projectId || null}
        onConfirm={handleMappingConfirm}
      />

      <ImportFromQAOHModal
        open={showQAOHModal}
        onClose={() => setShowQAOHModal(false)}
        tableKey="release"
        projectId={form.projectId || ''}
        onConfirm={(records) => {
          setShowQAOHModal(false)
          setImportingQAOH(true)
          try {
            const { rows: mergedRows, added, updated } = importReleaseTasks(items, records as ReleaseTask[])
            if (!added && !updated) {
              toast({ title: 'Nothing to import', description: 'All selected records are already present in the Release Testing Log.' })
              return
            }
            setForm({ releaseItems: mergedRows })
            const parts = [added ? `${added} added` : null, updated ? `${updated} updated` : null].filter(Boolean).join(', ')
            toast({ title: 'Imported from QAOH', description: `${parts} in Release Testing Log.` })
          } finally {
            setImportingQAOH(false)
          }
        }}
      />
    </section>
  )
}
