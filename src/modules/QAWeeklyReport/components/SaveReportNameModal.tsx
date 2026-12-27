import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FileText, X, AlertTriangle, RefreshCw, Plus } from 'lucide-react'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { cn } from '@/lib/utils'

export type ReportSaveStatus = 'Draft' | 'Final'
export type ReportSaveMode = 'create' | 'update'

export interface SaveReportConfirmPayload {
  name: string
  status: ReportSaveStatus
  saveMode: ReportSaveMode
  existingId?: string
}

export interface MatchingExistingReport {
  id: string
  name: string
  status: ReportSaveStatus
  week: string
  generatedDate: string
}

interface SaveReportNameModalProps {
  open: boolean
  initialName: string
  /** Other report names in the same project (case-insensitive duplicate soft-warn) */
  existingNames?: string[]
  /** Recent prior names for this project — shown as autocomplete suggestions */
  recentNames?: string[]
  /** When renaming, ignore this name so the current report doesn't warn against itself */
  ignoreName?: string
  /** Same project + week match — offers Update existing vs Save as new */
  matchingExisting?: MatchingExistingReport | null
  /** Hide Draft/Final + update-existing (used for rename-only) */
  mode?: 'save' | 'rename'
  initialStatus?: ReportSaveStatus
  confirmLabel?: string
  title?: string
  description?: string
  onCancel: () => void
  onConfirm: (payload: SaveReportConfirmPayload) => void
}

export const SaveReportNameModal: React.FC<SaveReportNameModalProps> = ({
  open,
  initialName,
  existingNames = [],
  recentNames = [],
  ignoreName,
  matchingExisting = null,
  mode = 'save',
  initialStatus = 'Final',
  confirmLabel,
  title,
  description,
  onCancel,
  onConfirm,
}) => {
  useBodyScrollLock(open)
  const [name, setName] = useState(initialName)
  const [status, setStatus] = useState<ReportSaveStatus>(initialStatus)
  const [saveMode, setSaveMode] = useState<ReportSaveMode>(matchingExisting ? 'update' : 'create')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const isRename = mode === 'rename'

  useEffect(() => {
    if (!open) return
    setName(initialName)
    setStatus(matchingExisting?.status || initialStatus)
    setSaveMode(matchingExisting ? 'update' : 'create')
    setShowSuggestions(false)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
  }, [open, initialName, initialStatus, matchingExisting])

  // When switching to update, prefer the existing report's name
  useEffect(() => {
    if (!open || isRename || !matchingExisting) return
    if (saveMode === 'update') {
      setName(matchingExisting.name || initialName)
      setStatus(matchingExisting.status || initialStatus)
    } else {
      setName(initialName)
    }
  }, [saveMode]) // eslint-disable-line react-hooks/exhaustive-deps -- intentional: only react to saveMode toggles

  const trimmed = name.trim()
  const canSave = trimmed.length > 0
  const ignore = (ignoreName || '').trim().toLowerCase()
  const isDuplicate = Boolean(
    trimmed &&
    existingNames.some(n => {
      const other = n.trim().toLowerCase()
      if (saveMode === 'update' && matchingExisting) {
        const existingLabel = (matchingExisting.name || '').trim().toLowerCase()
        if (other === existingLabel) return false
      }
      return other === trimmed.toLowerCase() && other !== ignore
    }),
  )
  const duplicateWarning = isDuplicate
    ? `“${trimmed}” already exists for this project. Consider a more specific name.`
    : null

  const suggestions = useMemo(() => {
    const q = trimmed.toLowerCase()
    const unique = Array.from(new Set(recentNames.map(n => n.trim()).filter(Boolean)))
    return unique
      .filter(n => n.toLowerCase() !== ignore)
      .filter(n => !q || n.toLowerCase().includes(q))
      .filter(n => n.toLowerCase() !== trimmed.toLowerCase())
      .slice(0, 6)
  }, [recentNames, trimmed, ignore])

  const resolvedConfirmLabel =
    confirmLabel ||
    (isRename
      ? 'Save changes'
      : saveMode === 'update'
        ? status === 'Draft'
          ? 'Update Draft'
          : 'Update Report'
        : status === 'Draft'
          ? 'Save Draft'
          : 'Save Report')

  const resolvedTitle =
    title || (isRename ? 'Edit report' : saveMode === 'update' ? 'Update existing report' : 'Name this report')

  const resolvedDescription =
    description ||
    (isRename
      ? 'Update the name or Draft / Final status.'
      : 'Confirm name and Draft / Final status.')

  const submit = () => {
    if (!canSave) return
    onConfirm({
      name: trimmed,
      status,
      saveMode: isRename ? 'update' : saveMode,
      existingId: !isRename && saveMode === 'update' ? matchingExisting?.id : undefined,
    })
  }

  const fmtDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return ''
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm"
            onClick={onCancel}
          />
          <div className="fixed inset-0 z-[91] flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.16 }}
              className="relative w-full max-w-[396px] overflow-hidden rounded-[22px] border border-[#E5EAF0] dark:border-white/[0.1] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/90 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 shadow-[0_22px_50px_-14px_rgba(20,43,74,0.26)] dark:shadow-[0_26px_60px_-14px_rgba(0,0,0,0.75)] pointer-events-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="save-report-name-title"
            >
              {/* Compact Header */}
              <div className="relative flex items-center justify-between gap-2.5 px-4 pt-3.5 pb-3 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-[#E5EAF0] dark:border-white/10 bg-[#142B4A]/[0.06] dark:bg-[#7898BA]/15 text-[#142B4A] dark:text-[#9EB8D4]">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="save-report-name-title"
                      className="text-[14px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white truncate"
                    >
                      {resolvedTitle}
                    </h2>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                      {resolvedDescription}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCancel}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#64748B] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
                  aria-label="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative px-4 py-3.5 flex flex-col gap-3">
                {/* Compact Match + Segmented Mode */}
                {!isRename && matchingExisting && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5EAF0] dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] px-3 py-1.5 text-[11px]">
                      <span className="font-medium text-[#111827] dark:text-white truncate">
                        {matchingExisting.name}
                      </span>
                      <span className="shrink-0 text-[10px] text-[#7B8492] dark:text-slate-400 tabular-nums">
                        {matchingExisting.status} · {fmtDate(matchingExisting.generatedDate)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.04]">
                      <button
                        type="button"
                        onClick={() => setSaveMode('update')}
                        className={cn(
                          'flex items-center justify-center gap-1.5 h-7 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                          saveMode === 'update'
                            ? 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] shadow-xs'
                            : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white',
                        )}
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Update existing</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSaveMode('create')}
                        className={cn(
                          'flex items-center justify-center gap-1.5 h-7 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                          saveMode === 'create'
                            ? 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] shadow-xs'
                            : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white',
                        )}
                      >
                        <Plus className="w-3 h-3" />
                        <span>Save as new</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Compact Name Input */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
                      Report Name
                    </label>
                    <span className="text-[10px] tabular-nums text-[#94A3B8] dark:text-slate-500">
                      {trimmed.length}/120
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      ref={inputRef}
                      value={name}
                      onChange={e => {
                        setName(e.target.value)
                        setShowSuggestions(true)
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => {
                        window.setTimeout(() => setShowSuggestions(false), 150)
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          submit()
                        }
                        if (e.key === 'Escape') {
                          e.preventDefault()
                          if (showSuggestions && suggestions.length) {
                            setShowSuggestions(false)
                          } else {
                            onCancel()
                          }
                        }
                      }}
                      maxLength={120}
                      placeholder="e.g. Weekly QA Status Report"
                      autoComplete="off"
                      className="w-full px-3 py-2 rounded-xl border border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-[#0B111E]/60 text-[12.5px] font-medium text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#7898BA] focus:ring-2 focus:ring-[#7898BA]/15 focus:outline-none transition-all"
                    />
                    <AnimatePresence>
                      {showSuggestions && suggestions.length > 0 && (
                        <motion.ul
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.12 }}
                          className="absolute left-0 right-0 top-full z-10 mt-1 rounded-xl border border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-[#111827] overflow-hidden shadow-xl max-h-36 overflow-y-auto"
                        >
                          <li className="px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] sticky top-0 bg-[#F6F8FB] dark:bg-white/[0.04] text-[#7B8492] dark:text-slate-400 border-b border-[#EEF2F6] dark:border-white/[0.06]">
                            Recent names
                          </li>
                          {suggestions.map(s => (
                            <li key={s}>
                              <button
                                type="button"
                                className="w-full text-left px-3 py-1.5 text-xs text-[#111827] dark:text-slate-200 hover:bg-[#F4F7FA] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => {
                                  setName(s)
                                  setShowSuggestions(false)
                                  inputRef.current?.focus()
                                }}
                              >
                                {s}
                              </button>
                            </li>
                          ))}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {duplicateWarning && (
                  <div className="flex items-start gap-2 px-3 py-2 rounded-xl border border-amber-200/80 dark:border-amber-500/20 bg-amber-50/70 dark:bg-amber-500/10 text-[10.5px] text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{duplicateWarning}</span>
                  </div>
                )}

                {/* Compact Inline Status Row */}
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
                    Status
                  </span>
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.04]">
                    <button
                      type="button"
                      onClick={() => setStatus('Draft')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                        status === 'Draft'
                          ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-white shadow-xs ring-1 ring-amber-400/40'
                          : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white',
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      <span>Draft</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus('Final')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                        status === 'Final'
                          ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-white shadow-xs ring-1 ring-emerald-400/45'
                          : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white',
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      <span>Final</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Compact Footer */}
              <div className="relative flex items-center justify-end gap-2 px-4 py-3 border-t border-[#E5EAF0]/90 dark:border-white/[0.07] bg-white/75 dark:bg-white/[0.02]">
                <button
                  type="button"
                  onClick={onCancel}
                  className="h-8 px-4 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.05] text-[11.5px] font-medium text-[#475569] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={!canSave}
                  className="h-8 px-4 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] text-[11.5px] font-semibold hover:opacity-92 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
                >
                  {resolvedConfirmLabel}
                </button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
