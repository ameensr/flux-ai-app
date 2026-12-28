import React, { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'
import { useQAReportStore } from '../store'
import { useAppStore } from '@/store/useAppStore'
import { toast } from '@/hooks/use-toast'
import { X, Save, CheckCircle2, Eye, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GestureSheet } from '@/components/ui/GestureSheet'
import { defaultReportName, findMatchingWeekReport, getReportDisplayName } from '../types'
import { SaveReportNameModal, type SaveReportConfirmPayload } from './SaveReportNameModal'

// Minimal markdown -> HTML for the drawer preview with proper table & list wrappers
function mdToHtml(md: string): string {
  const lines = md.split('\n')
  const out: string[] = []
  let inTable = false
  let inList = false

  const closeTable = () => {
    if (inTable) {
      out.push('</tbody></table></div>')
      inTable = false
    }
  }
  const closeList = () => {
    if (inList) {
      out.push('</ul>')
      inList = false
    }
  }

  for (const raw of lines) {
    const line = raw
    if (/^### /.test(line)) {
      closeTable()
      closeList()
      out.push(`<h3 class="drw-h3">${applyInline(line.slice(4))}</h3>`)
      continue
    }
    if (/^## /.test(line)) {
      closeTable()
      closeList()
      out.push(`<h2 class="drw-h2">${applyInline(line.slice(3))}</h2>`)
      continue
    }
    if (/^# /.test(line)) {
      closeTable()
      closeList()
      out.push(`<h1 class="drw-h1">${applyInline(line.slice(2))}</h1>`)
      continue
    }
    if (/^---$/.test(line)) {
      closeTable()
      closeList()
      out.push('<hr class="drw-hr" />')
      continue
    }
    if (/^\|/.test(line)) {
      closeList()
      const cells = line.split('|').slice(1, -1)
      if (cells.every(c => /^[-: ]+$/.test(c.trim()))) continue
      const isFirstDataRow = !inTable
      const tag = isFirstDataRow ? 'th' : 'td'
      const row =
        '<tr>' +
        cells.map(c => `<${tag} class="drw-${tag}">${applyInline(c.trim())}</${tag}>`).join('') +
        '</tr>'
      if (!inTable) {
        out.push('<div class="drw-table-wrap"><table class="drw-table"><thead>')
        inTable = true
        out.push(row)
        out.push('</thead><tbody>')
        continue
      }
      out.push(row)
      continue
    }

    closeTable()

    if (/^[*-] /.test(line)) {
      if (!inList) {
        out.push('<ul class="drw-ul">')
        inList = true
      }
      out.push(`<li class="drw-li">${applyInline(line.slice(2))}</li>`)
      continue
    }
    if (/^\d+\. /.test(line)) {
      if (!inList) {
        out.push('<ul class="drw-ul">')
        inList = true
      }
      out.push(`<li class="drw-li">${applyInline(line.replace(/^\d+\. /, ''))}</li>`)
      continue
    }

    closeList()

    if (/^> /.test(line)) {
      out.push(`<blockquote class="drw-bq">${applyInline(line.slice(2))}</blockquote>`)
      continue
    }
    if (!line.trim()) continue
    out.push(`<p class="drw-p">${applyInline(line)}</p>`)
  }

  closeTable()
  closeList()
  return out.join('\n')
}

function applyInline(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong class="drw-strong">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em class="drw-em">$1</em>')
}

// Theme-aware typography & full-width table layout using relative em units so zoom works cleanly
const drawerStyles = `
  .drw-content {
    font-family: "Inter", system-ui, -apple-system, sans-serif;
    line-height: 1.6;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .drw-h1 {
    font-size: 1.65em;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0 0 0.75em;
    line-height: 1.22;
    letter-spacing: -0.025em;
  }
  .drw-h2 {
    font-size: 1.05em;
    font-weight: 650;
    color: var(--text-primary);
    margin: 1.75em 0 0.75em;
    padding: 0 0 0.5em;
    letter-spacing: -0.015em;
    border-bottom: 1px solid var(--border);
  }
  .drw-h3 {
    font-size: 0.92em;
    font-weight: 650;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin: 1.2em 0 0.45em;
  }
  .drw-p {
    color: var(--text-secondary);
    line-height: 1.65;
    margin: 0.45em 0;
    font-size: 0.94em;
  }
  .drw-bq {
    border-left: 2.5px solid var(--accent);
    padding: 0.55em 0.95em;
    margin: 0.75em 0;
    color: var(--text-secondary);
    font-size: 0.92em;
    font-style: italic;
    background: var(--hover);
    border-radius: 0 12px 12px 0;
  }
  .drw-hr {
    border: none;
    border-top: 1px solid var(--divider);
    margin: 1.15em 0;
  }
  .drw-table-wrap {
    width: 100%;
    overflow-x: auto;
    margin: 0.85em 0 1.35em;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--surface);
  }
  .drw-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.86em;
    display: table;
  }
  .drw-th {
    padding: 0.7em 0.95em;
    text-align: left;
    font-weight: 650;
    font-size: 0.78em;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: var(--text-muted);
    background: var(--hover);
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  .drw-td {
    padding: 0.65em 0.95em;
    border-bottom: 1px solid var(--divider);
    color: var(--text-primary);
    vertical-align: top;
    font-variant-numeric: tabular-nums;
  }
  .drw-table tbody tr:last-child .drw-td {
    border-bottom: none;
  }
  .drw-table tbody tr:hover {
    background: var(--hover);
  }
  .drw-ul {
    list-style: none;
    margin: 0.5em 0 1em;
    padding: 0;
  }
  .drw-li {
    position: relative;
    padding: 0.25em 0 0.25em 1.25em;
    color: var(--text-secondary);
    font-size: 0.92em;
    line-height: 1.6;
  }
  .drw-li::before {
    content: "";
    position: absolute;
    left: 0.25em;
    top: 0.78em;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--accent);
  }
  .drw-strong {
    color: var(--text-primary);
    font-weight: 650;
  }
  .drw-em {
    color: var(--text-muted);
    font-style: italic;
  }
  .drw-content > :first-child { margin-top: 0; }
`

interface ReportPreviewDrawerProps {
  open: boolean
  onClose: () => void
  markdown: string
  onSaved: () => void
}

export const ReportPreviewDrawer: React.FC<ReportPreviewDrawerProps> = ({
  open,
  onClose,
  markdown,
  onSaved,
}) => {
  const { form, saveReport, savedReports } = useQAReportStore()
  const { profile, user, role } = useAppStore()
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [savedName, setSavedName] = useState<string | null>(null)
  const [nameModalOpen, setNameModalOpen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(100)
  const [recordPage, setRecordPage] = useState(0)
  const previewHtml = useMemo(() => (open ? DOMPurify.sanitize(mdToHtml(markdown)) : ''), [open, markdown])
  const taskRecords: Record<string, unknown>[] = Array.isArray(form.taskWiseStatus?.allRecords)
    ? form.taskWiseStatus.allRecords
    : []
  const taskRecordColumns = useMemo(() => {
    const detected: string[] = Array.isArray(form.taskWiseStatus?.detectedColumns)
      ? form.taskWiseStatus.detectedColumns
      : []
    return [...new Set([...detected, ...taskRecords.flatMap(row => Object.keys(row || {}))])]
  }, [form.taskWiseStatus])
  const recordPageCount = Math.max(1, Math.ceil(taskRecords.length / 50))
  const currentRecordPage = Math.min(recordPage, recordPageCount - 1)

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 10, 150))
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 10, 70))
  const handleZoomReset = () => setZoomLevel(100)

  const suggestedName = useMemo(
    () => defaultReportName(form),
    [form.projectName, form.reportTitle, form.weekStart, form.weekEnd],
  )

  const projectReports = useMemo(
    () => savedReports.filter(r => r.projectId === form.projectId),
    [savedReports, form.projectId],
  )

  const existingNames = useMemo(
    () => projectReports.map(r => getReportDisplayName(r)).filter(Boolean),
    [projectReports],
  )

  const recentNames = useMemo(() => {
    const seen = new Set<string>()
    const names: string[] = []
    for (const r of [...projectReports].sort(
      (a, b) => new Date(b.generatedDate).getTime() - new Date(a.generatedDate).getTime(),
    )) {
      const n = getReportDisplayName(r).trim()
      const key = n.toLowerCase()
      if (!n || seen.has(key)) continue
      seen.add(key)
      names.push(n)
      if (names.length >= 12) break
    }
    return names
  }, [projectReports])

  const matchingExisting = useMemo(() => {
    const match = findMatchingWeekReport(
      savedReports,
      form.projectId,
      form.weekStart,
      form.weekEnd,
      { userId: user?.id, role },
    )
    if (!match) return null
    return {
      id: match.id,
      name: getReportDisplayName(match),
      status: match.status,
      week: match.week,
      generatedDate: match.generatedDate,
    }
  }, [savedReports, form.projectId, form.weekStart, form.weekEnd, user?.id, role])

  const handleConfirmName = async (payload: SaveReportConfirmPayload) => {
    setNameModalOpen(false)
    setSaving(true)
    try {
      const isUpdate = payload.saveMode === 'update' && !!payload.existingId
      const id = isUpdate ? payload.existingId! : crypto.randomUUID()
      await saveReport(
        {
          id,
          userId: user?.id,
          name: payload.name,
          markdown,
          form,
          week: `${form.weekStart} – ${form.weekEnd}`,
          project: form.projectName,
          projectId: form.projectId,
          generatedDate: new Date().toISOString(),
          createdBy: profile?.full_name || profile?.email || 'Unknown',
          status: payload.status,
        },
        {
          saveMode: isUpdate ? 'update' : 'create',
          fallbackToCreateOnRls: true,
        },
      )

      setSaved(true)
      setSavedName(payload.name)
      onSaved()
      toast({
        title: isUpdate ? 'Report Updated' : payload.status === 'Draft' ? 'Draft Saved' : 'Report Saved Successfully',
        description: isUpdate
          ? `Updated “${payload.name}” as ${payload.status}.`
          : `Saved as “${payload.name}” (${payload.status}).${payload.status === 'Final' ? ' Ready to launch the dashboard.' : ''}`,
      })
    } catch (error) {
      console.error('Save error:', error)
      const errorMessage = error instanceof Error ? error.message : 'Could not save report. Please try again.'
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: errorMessage,
      })
    } finally {
      setSaving(false)
    }
  }

  const handleClose = () => {
    setSaved(false)
    setSavedName(null)
    setNameModalOpen(false)
    onClose()
  }

  const drawerContent = (
    <GestureSheet
      open={open}
      onClose={handleClose}
      width={780}
      labelledBy="report-preview-title"
      className="flex flex-col shadow-2xl border-l border-[#E5EAF0] dark:border-white/[0.08] bg-[#F5F7FA] dark:bg-[#0B111E]"
    >
      {/* Sculptural Header */}
      <div className="relative shrink-0 overflow-hidden px-6 py-5 sm:px-7 border-b border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/90 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 h-44 w-44 rounded-full bg-[#7898BA]/[0.14] blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center border border-[#E5EAF0] dark:border-white/10 bg-[#142B4A]/[0.06] dark:bg-[#7898BA]/15 text-[#142B4A] dark:text-[#9EB8D4]">
              <Eye className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
                QA Weekly Report · Verification
              </p>
              <h2
                id="report-preview-title"
                className="mt-0.5 text-[18px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white truncate"
              >
                Report Preview
              </h2>
              <p className="text-[11.5px] text-[#64748B] dark:text-slate-400">
                Verify sections, tables, and totals before saving
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#64748B] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Close preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metadata Pills */}
        <div className="relative mt-4 flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.04] px-3 py-1 text-[#111827] dark:text-slate-100">
            <span className="h-1.5 w-1.5 rounded-full bg-[#142B4A] dark:bg-[#7898BA]" />
            {form.projectName || 'Project not selected'}
          </span>
          <span className="inline-flex items-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] px-3 py-1 text-[#64748B] dark:text-slate-300 tabular-nums">
            {form.weekStart || 'Start date'} → {form.weekEnd || 'End date'}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold',
              saved
                ? 'border-emerald-200/80 bg-emerald-50/80 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.04] text-[#5E6B7D] dark:text-slate-300',
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', saved ? 'bg-emerald-500' : 'bg-[#7898BA]')} />
            {saved ? 'Saved' : 'Ready to verify'}
          </span>
        </div>
      </div>

      {/* Aligned Zoom Controls Bar */}
      <div className="flex items-center justify-between px-6 py-2.5 sm:px-7 shrink-0 border-b border-[#E5EAF0] dark:border-white/[0.07] bg-white/90 dark:bg-[#0F172A]/90">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
          Text Scale
        </span>
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F6F8FB] dark:bg-white/[0.04] p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomLevel <= 70}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#5E6B7D] dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 hover:text-[#142B4A] dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              aria-label="Decrease font size"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-[3.25rem] text-center text-[11px] font-semibold tabular-nums text-[#111827] dark:text-slate-100">
              {zoomLevel}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomLevel >= 150}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#5E6B7D] dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 hover:text-[#142B4A] dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              aria-label="Increase font size"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
          {zoomLevel !== 100 && (
            <button
              type="button"
              onClick={handleZoomReset}
              className="inline-flex h-8 items-center gap-1 px-2.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-white/[0.05] text-[10.5px] font-medium text-[#142B4A] dark:text-[#9EB8D4] hover:border-[#7898BA] transition-colors cursor-pointer"
              aria-label="Reset to default size"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Preview Document */}
      <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
        <style>{drawerStyles}</style>
        <div
          className="drw-content mx-auto max-w-3xl rounded-[24px] border border-[#E5EAF0] dark:border-white/[0.08] bg-white dark:bg-[#0F172A] p-6 sm:p-8 shadow-[0_12px_32px_-16px_rgba(20,43,74,0.12)]"
          style={{ fontSize: `${(zoomLevel / 100) * 14}px` }}
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />

        {taskRecords.length > 0 && (
          <details className="mx-auto mt-4 max-w-3xl rounded-[22px] border border-[#E5EAF0] dark:border-white/[0.08] bg-white dark:bg-[#0F172A] p-5 shadow-xs">
            <summary className="cursor-pointer text-[13px] font-semibold text-[#111827] dark:text-white">
              Inspect imported task records ({taskRecords.length})
            </summary>
            <p className="mt-1.5 text-[11.5px] text-[#7B8492] dark:text-slate-400">
              All uploaded task rows are available here, 50 at a time.
            </p>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08]">
              <table className="min-w-full text-xs text-[#111827] dark:text-slate-100">
                <thead className="bg-[#F6F8FB] dark:bg-white/[0.03] border-b border-[#E5EAF0] dark:border-white/[0.07]">
                  <tr>
                    {taskRecordColumns.map(column => (
                      <th
                        key={column}
                        className="whitespace-nowrap px-3.5 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7B8492] dark:text-slate-400"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6] dark:divide-white/[0.05]">
                  {taskRecords.slice(currentRecordPage * 50, (currentRecordPage + 1) * 50).map((row, index) => (
                    <tr key={currentRecordPage * 50 + index} className="hover:bg-[#F8FAFC] dark:hover:bg-white/[0.025]">
                      {taskRecordColumns.map(column => (
                        <td key={column} className="max-w-72 px-3.5 py-2 align-top">
                          {String(row?.[column] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {recordPageCount > 1 && (
              <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[#64748B] dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setRecordPage(Math.max(0, currentRecordPage - 1))}
                  disabled={currentRecordPage === 0}
                  className="rounded-full border border-[#E5EAF0] dark:border-white/10 px-3.5 py-1.5 font-medium hover:border-[#7898BA] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="tabular-nums">
                  Page {currentRecordPage + 1} of {recordPageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setRecordPage(Math.min(recordPageCount - 1, currentRecordPage + 1))}
                  disabled={currentRecordPage >= recordPageCount - 1}
                  className="rounded-full border border-[#E5EAF0] dark:border-white/10 px-3.5 py-1.5 font-medium hover:border-[#7898BA] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </details>
        )}
      </div>

      {/* Footer Actions */}
      <div className="shrink-0 px-6 py-4 sm:px-7 flex flex-col gap-3 border-t border-[#E5EAF0] dark:border-white/[0.08] bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl">
        {saved && (
          <div className="px-4 py-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/10 text-center">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Report Saved to History
            </p>
            {savedName && (
              <p className="text-[11px] font-medium text-emerald-600/90 dark:text-emerald-400/90 mt-0.5 truncate" title={savedName}>
                {savedName}
              </p>
            )}
            <p className="text-[10.5px] text-emerald-600/75 dark:text-emerald-400/75 mt-0.5">
              Close this preview and click Launch Executive Dashboard
            </p>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setNameModalOpen(true)}
            disabled={saving || saved}
            className={cn(
              'flex-1 h-11 inline-flex items-center justify-center gap-2 px-5 rounded-full text-[13px] font-semibold transition-all cursor-pointer',
              saved
                ? 'border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-not-allowed'
                : 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] hover:opacity-92 shadow-sm',
              saving && 'opacity-70 cursor-wait',
            )}
          >
            {saved ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Saved</span>
              </>
            ) : saving ? (
              <>
                <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4 shrink-0" />
                <span>Save Report</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="h-11 px-6 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.05] text-[13px] font-medium text-[#475569] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </GestureSheet>
  )

  return (
    <>
      {drawerContent}
      <SaveReportNameModal
        open={nameModalOpen}
        mode="save"
        initialName={suggestedName}
        existingNames={existingNames}
        recentNames={recentNames}
        matchingExisting={matchingExisting}
        onCancel={() => setNameModalOpen(false)}
        onConfirm={handleConfirmName}
      />
    </>
  )
}
