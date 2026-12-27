import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Check, CheckCircle2, AlertTriangle, RefreshCw, Info, Plus, UserPlus,
} from 'lucide-react'
import { useQAReportStore } from '../store'
import { AutoFetchEmployeesModal } from './AutoFetchEmployeesModal'
import { getSectionVisibility } from './DashboardSectionToggles'
import { getStatusDisplay } from '../types/teamCapacity'
import type { QAReportForm } from '../types'
import {
  ALLOCATION_CATEGORIES,
  EMPLOYEE_DRAG_TYPE,
  addEmployeeUnique,
  buildEmployeePool,
  cleanEmployeeName,
  readAllocationAssignments,
  readDraggedEmployeeName,
  type AllocationFieldKey,
  type PoolEmployee,
} from '../utils/employeePool'
import {
  CAPACITY_FETCH_MESSAGES,
  requestCapacityUploadFocus,
  subscribeCapacityFetchSignal,
} from '../utils/capacityFetchBus'

const CATEGORY_DOT: Record<AllocationFieldKey, string> = {
  newFeatureTeam: 'bg-amber-500/80 dark:bg-amber-400/85',
  supportTeam: 'bg-[#142B4A] dark:bg-[#7898BA]',
  automationTeam: 'bg-violet-500/75 dark:bg-violet-400/85',
}

interface AllocationFieldProps {
  fieldKey: AllocationFieldKey
  label: string
  tags: string[]
  onChange: (t: string[]) => void
  onDropEmployee?: (name: string) => void
  dragActive?: boolean
}

function AllocationField({
  fieldKey,
  label,
  tags,
  onChange,
  onDropEmployee,
  dragActive,
}: AllocationFieldProps) {
  const [input, setInput] = useState('')
  const [isOver, setIsOver] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dotClass = CATEGORY_DOT[fieldKey]

  const add = () => {
    const v = input.trim()
    if (v) onChange(addEmployeeUnique(tags, v))
    setInput('')
  }

  const acceptsDrag = (e: React.DragEvent) => {
    if (!onDropEmployee) return false
    if (dragActive) return true
    try {
      return Array.from(e.dataTransfer?.types || []).includes(EMPLOYEE_DRAG_TYPE)
    } catch {
      return false
    }
  }

  const active = isOver || isFocused

  return (
    <div
      className={`flex flex-col gap-2.5 py-3.5 first:pt-2 last:pb-0 transition-all ${
        isOver
          ? 'rounded-2xl bg-[#EEF3F9]/80 dark:bg-white/[0.05] px-3 -mx-3 ring-1 ring-[#7898BA]/50'
          : dragActive
            ? 'rounded-2xl px-3 -mx-3 border border-dashed border-[#7898BA]/40'
            : ''
      }`}
      onDragOver={e => {
        if (!acceptsDrag(e)) return
        e.preventDefault()
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
        if (!isOver) setIsOver(true)
      }}
      onDragLeave={e => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setIsOver(false)
      }}
      onDrop={e => {
        if (!acceptsDrag(e)) return
        e.preventDefault()
        setIsOver(false)
        const name = readDraggedEmployeeName(e.dataTransfer)
        if (name) onDropEmployee?.(name)
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
          <p className="text-[12.5px] font-medium text-[#1E293B] dark:text-slate-200 truncate">
            {label}
          </p>
          {dragActive && (
            <span className="text-[10px] font-medium text-[#7898BA]">
              • Drop to assign
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold tabular-nums text-[#64748B] dark:text-slate-400">
          {tags.length}
        </span>
      </div>

      <div
        onMouseDown={e => {
          if (e.target === e.currentTarget) inputRef.current?.focus()
        }}
        className={`flex flex-wrap items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-2xl border bg-white/85 dark:bg-[#0B111E]/70 cursor-text transition-all ${
          active
            ? 'border-[#7898BA] ring-2 ring-[#7898BA]/15'
            : 'border-[#E5EAF0] dark:border-white/[0.08] hover:border-[#CBD5E1] dark:hover:border-white/15'
        }`}
      >
        {tags.map(t => (
          <span
            key={t}
            className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-[3px] rounded-full border border-[#E5EAF0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-white/[0.06] text-[11px] font-medium text-[#111827] dark:text-slate-100 max-w-full"
          >
            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
            <span className="truncate">{t}</span>
            <button
              type="button"
              onClick={() => onChange(tags.filter(x => x !== t))}
              aria-label={`Remove ${t} from ${label}`}
              className="p-0.5 rounded-full text-[#94A3B8] hover:text-[#142B4A] dark:hover:text-white hover:bg-[#E5EAF0]/70 dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          className="bg-transparent text-[12.5px] text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none flex-1 min-w-[130px] py-0.5"
          placeholder={tags.length ? 'Add another…' : 'Type a name and press Enter'}
          aria-label={`Add employee to ${label}`}
          value={input}
          onChange={e => setInput(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
        />
      </div>
    </div>
  )
}

type FetchPhase = 'idle' | 'loading' | 'success' | 'empty' | 'error'

interface FetchState {
  phase: FetchPhase
  count?: number
  fileName?: string
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export const TeamAllocation: React.FC = () => {
  const { form, setForm } = useQAReportStore()
  const [modalOpen, setModalOpen] = useState(false)
  const [fetchState, setFetchState] = useState<FetchState>({ phase: 'idle' })
  const [dragActive, setDragActive] = useState(false)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const hintTimer = useRef<number | null>(null)

  const assignments = useMemo(() => readAllocationAssignments(form), [form])

  const pool = useMemo(
    () => buildEmployeePool(form.teamCapacity, assignments),
    [form.teamCapacity, assignments],
  )

  const assignedCount = useMemo(() => pool.filter(p => p.assignedTo.length > 0).length, [pool])
  const coveragePct = pool.length > 0 ? Math.round((assignedCount / pool.length) * 100) : 0
  const selected = useMemo(
    () => pool.find(p => p.key === selectedKey) ?? null,
    [pool, selectedKey],
  )

  const totalAllocated = useMemo(
    () => ALLOCATION_CATEGORIES.reduce((sum, cat) => sum + assignments[cat.key].length, 0),
    [assignments],
  )

  const capacityFileName: string | undefined = form.teamCapacity?.file_name
  const capacitySectionHidden = getSectionVisibility(form).show_teamCapacity === false

  useEffect(() => {
    return subscribeCapacityFetchSignal(signal => {
      if (signal.kind === 'fetch-start') {
        setFetchState({ phase: 'loading', fileName: signal.fileName })
      } else if (signal.kind === 'fetch-success') {
        setFetchState({
          phase: signal.count > 0 ? 'success' : 'empty',
          count: signal.count,
          fileName: signal.fileName,
        })
      } else if (signal.kind === 'fetch-error') {
        setFetchState({ phase: signal.reason === 'empty' ? 'empty' : 'error' })
      }
    })
  }, [])

  useEffect(() => {
    if (fetchState.phase !== 'success') return
    const t = window.setTimeout(() => setFetchState({ phase: 'idle' }), 6000)
    return () => window.clearTimeout(t)
  }, [fetchState])

  useEffect(() => {
    return () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current)
    }
  }, [])

  const showHint = (message: string) => {
    setHint(message)
    if (hintTimer.current) window.clearTimeout(hintTimer.current)
    hintTimer.current = window.setTimeout(() => setHint(null), 3200)
  }

  const setCategory = (key: AllocationFieldKey, next: string[]) => {
    setForm({ [key]: next } as Partial<QAReportForm>)
  }

  const assignEmployee = (name: string, key: AllocationFieldKey) => {
    const label = ALLOCATION_CATEGORIES.find(c => c.key === key)?.label ?? key
    const clean = cleanEmployeeName(name)
    if (!clean) return
    const current = readAllocationAssignments(useQAReportStore.getState().form)[key]
    const next = addEmployeeUnique(current, clean)
    if (next === current) {
      showHint(`${clean} is already in ${label}.`)
      return
    }
    setCategory(key, next)
    showHint(`${clean} added to ${label}.`)
  }

  const handleGoToUpload = () => {
    setModalOpen(false)
    window.setTimeout(() => requestCapacityUploadFocus(), 220)
  }

  const statusLine = (() => {
    switch (fetchState.phase) {
      case 'loading':
        return {
          text: CAPACITY_FETCH_MESSAGES.loading,
          toneClass: 'text-[#142B4A] dark:text-[#9EB8D4]',
          boxClass: 'border-[#E5EAF0] bg-[#F8FAFC] dark:border-white/10 dark:bg-white/[0.04]',
          icon: <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />,
          dismissible: false,
        }
      case 'success':
        return {
          text: `${CAPACITY_FETCH_MESSAGES.success}${fetchState.count ? ` ${fetchState.count} employee${fetchState.count === 1 ? '' : 's'} available.` : ''}`,
          toneClass: 'text-emerald-600 dark:text-emerald-400',
          boxClass: 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-500/20 dark:bg-emerald-500/[0.07]',
          icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
          dismissible: true,
        }
      case 'empty':
        return {
          text: CAPACITY_FETCH_MESSAGES.empty,
          toneClass: 'text-amber-600 dark:text-amber-400',
          boxClass: 'border-amber-200/80 bg-amber-50/50 dark:border-amber-500/20 dark:bg-amber-500/[0.07]',
          icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
          dismissible: true,
        }
      case 'error':
        return {
          text: CAPACITY_FETCH_MESSAGES.error,
          toneClass: 'text-rose-600 dark:text-rose-400',
          boxClass: 'border-rose-200/80 bg-rose-50/50 dark:border-rose-500/20 dark:bg-rose-500/[0.07]',
          icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
          dismissible: true,
        }
      default:
        return null
    }
  })()

  return (
    <section
      aria-label="Team Resource Allocation"
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4"
    >
      {/* Subtle architectural corner light aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Minimal Editorial Header */}
      <div className="relative flex items-start justify-between gap-3 flex-wrap pb-4 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
            Roster &amp; Allocation
          </span>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
            Team Resource Allocation
          </h3>
          <p className="text-[11.5px] mt-0.5 text-[#64748B] dark:text-slate-400">
            Pull your team from Capacity Overview, then place people into feature, support, or automation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          aria-haspopup="dialog"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#142B4A] dark:text-slate-200 hover:border-[#7898BA] hover:bg-[#F2F6FA] dark:hover:bg-white/10 transition-all active:scale-[0.98] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
          Auto Fetch
        </button>
      </div>

      {/* Quiet Editorial Summary Strip */}
      <div className="relative flex flex-col gap-2.5 pb-3 border-b border-[#EEF2F6] dark:divide-white/[0.06] dark:border-white/[0.06]">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-baseline gap-6 sm:gap-8">
            {[
              { label: 'In pool', value: pool.length },
              { label: 'Assigned', value: assignedCount },
              { label: 'Placements', value: totalAllocated },
            ].map(stat => (
              <div key={stat.label} className="leading-none">
                <span className="block text-[22px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white">
                  {stat.value}
                </span>
                <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>

          {pool.length > 0 && (
            <div className="text-right leading-none">
              <span className="text-[13px] font-semibold tabular-nums text-[#142B4A] dark:text-[#9EB8D4]">
                {coveragePct}%
              </span>
              <span className="mt-0.5 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
                Coverage
              </span>
            </div>
          )}
        </div>

        {pool.length > 0 && (
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#EEF2F6] dark:bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${coveragePct}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-[#142B4A] to-[#7898BA] dark:from-[#7898BA] dark:to-[#B7CEE5]"
            />
          </div>
        )}
      </div>

      {/* Loading / result status */}
      <AnimatePresence initial={false}>
        {statusLine && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            aria-live="polite"
            className={`flex items-center gap-2 px-3 py-2 rounded-2xl border text-[11px] font-medium text-[#111827] dark:text-slate-200 ${statusLine.boxClass}`}
          >
            <span className={`flex shrink-0 ${statusLine.toneClass}`}>
              {statusLine.icon}
            </span>
            <span className="min-w-0">{statusLine.text}</span>
            {statusLine.dismissible && (
              <button
                type="button"
                onClick={() => setFetchState({ phase: 'idle' })}
                aria-label="Dismiss message"
                className="ml-auto shrink-0 p-0.5 rounded-full text-[#94A3B8] hover:text-[#142B4A] dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Employee pool */}
      {pool.length > 0 ? (
        <div className="relative flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7B8492] dark:text-slate-400">
              Available employees
            </span>
            <span className="text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
              {assignedCount}/{pool.length} assigned
            </span>
          </div>

          <ul className="flex flex-wrap gap-1.5 list-none m-0 p-2.5 rounded-2xl border border-[#EEF2F6] dark:border-white/[0.06] bg-[#F6F8FB]/75 dark:bg-white/[0.025]">
            {pool.map(emp => (
              <li key={emp.key} className="max-w-full">
                <EmployeeChip
                  employee={emp}
                  isSelected={selectedKey === emp.key}
                  onToggleSelect={() =>
                    setSelectedKey(prev => (prev === emp.key ? null : emp.key))
                  }
                  onDragStart={() => setDragActive(true)}
                  onDragEnd={() => setDragActive(false)}
                />
              </li>
            ))}
          </ul>

          <AnimatePresence initial={false}>
            {selected && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-2xl border border-[#7898BA]/40 bg-[#F2F6FA]/90 dark:bg-white/[0.05]">
                  <span className="text-[11px] mr-0.5 text-[#64748B] dark:text-slate-400">
                    Assign{' '}
                    <span className="font-semibold text-[#111827] dark:text-white">
                      {selected.name}
                    </span>{' '}
                    to
                  </span>
                  {ALLOCATION_CATEGORIES.map(cat => {
                    const already = selected.assignedTo.includes(cat.key)
                    const dotClass = CATEGORY_DOT[cat.key]
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => {
                          assignEmployee(selected.name, cat.key)
                          setSelectedKey(null)
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer ${
                          already
                            ? 'border-[#E5EAF0] dark:border-white/10 text-[#94A3B8] bg-transparent'
                            : 'border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-[#0F172A] text-[#111827] dark:text-slate-100 hover:border-[#7898BA]'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
                        {already ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3 text-[#7898BA]" />}
                        {cat.label}
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedKey(null)}
                    className="ml-auto px-2 py-1 rounded-full text-[11px] font-medium text-[#64748B] hover:text-[#111827] dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-[#7B8492] dark:text-slate-400">
            {hint ?? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <StatusDot assigned />
                  Assigned
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <StatusDot />
                  Unassigned
                </span>
                <span className="text-[#94A3B8] dark:text-slate-500">
                  Drag onto a category, or select to assign
                </span>
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-dashed border-[#DDE4EE] dark:border-white/[0.09] bg-[#F8FAFC]/60 dark:bg-white/[0.02]">
          <Info className="w-4 h-4 shrink-0 text-[#7898BA]" aria-hidden="true" />
          <p className="text-[11.5px] leading-relaxed text-[#64748B] dark:text-slate-400">
            No employees fetched yet. Use{' '}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="font-semibold text-[#142B4A] dark:text-[#9EB8D4] hover:underline cursor-pointer"
            >
              Auto Fetch
            </button>{' '}
            to pull your team from Team Capacity Overview, or type names below.
          </p>
        </div>
      )}

      {/* Hairline-Divided Minimal Allocation Categories */}
      <div className="relative flex flex-col pt-1">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400 mb-1">
          Allocation categories
        </span>
        <div className="divide-y divide-[#EEF2F6] dark:divide-white/[0.06]">
          {ALLOCATION_CATEGORIES.map(cat => (
            <AllocationField
              key={cat.key}
              fieldKey={cat.key}
              label={cat.label}
              tags={assignments[cat.key]}
              onChange={v => setCategory(cat.key, v)}
              onDropEmployee={name => assignEmployee(name, cat.key)}
              dragActive={dragActive}
            />
          ))}
        </div>
      </div>

      <AutoFetchEmployeesModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onGoToUpload={handleGoToUpload}
        loadedFileName={capacityFileName}
        capacitySectionHidden={capacitySectionHidden}
      />
    </section>
  )
}

interface EmployeeChipProps {
  employee: PoolEmployee
  isSelected: boolean
  onToggleSelect: () => void
  onDragStart: () => void
  onDragEnd: () => void
}

function StatusDot({ assigned }: { assigned?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
        assigned ? 'bg-emerald-500' : 'bg-rose-400'
      }`}
    />
  )
}

function EmployeeChip({
  employee,
  isSelected,
  onToggleSelect,
  onDragStart,
  onDragEnd,
}: EmployeeChipProps) {
  const isAssigned = employee.assignedTo.length > 0
  const statusInfo = employee.status ? getStatusDisplay(employee.status) : null
  const assignedLabels = employee.assignedTo
    .map(key => ALLOCATION_CATEGORIES.find(c => c.key === key)?.label)
    .filter(Boolean)
    .join(', ')

  const detail = [
    employee.employeeId ? `ID: ${employee.employeeId}` : '',
    assignedLabels ? `Assigned to ${assignedLabels}` : 'Not assigned',
    statusInfo ? `Capacity: ${statusInfo.label}` : '',
    employee.source === 'manual' ? 'Added manually' : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <button
      type="button"
      draggable
      onDragStart={e => {
        try {
          e.dataTransfer.setData(EMPLOYEE_DRAG_TYPE, employee.name)
          e.dataTransfer.setData('text/plain', employee.name)
          e.dataTransfer.effectAllowed = 'copy'
        } catch {
          /* older browsers — the select-to-assign path still works */
        }
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      onClick={onToggleSelect}
      onKeyDown={e => {
        if (e.key === 'Escape' && isSelected) {
          e.preventDefault()
          onToggleSelect()
        }
      }}
      aria-pressed={isSelected}
      aria-label={`${employee.name} — ${detail}`}
      title={`${employee.name} · ${detail}`}
      className={`flex items-center gap-1.5 max-w-full pl-1 pr-2.5 py-1 rounded-full border text-[11px] font-medium cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] transition-all ${
        isSelected
          ? 'border-[#7898BA] bg-[#EEF4FA] dark:bg-[#7898BA]/20 text-[#111827] dark:text-white ring-2 ring-[#7898BA]/20'
          : 'border-[#E5EAF0] dark:border-white/[0.09] bg-white dark:bg-[#0F172A] text-[#1E293B] dark:text-slate-200 hover:border-[#7898BA]/60'
      }`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[8.5px] font-bold ${
          isAssigned
            ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
            : 'bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
        }`}
      >
        {initials(employee.name)}
      </span>
      <StatusDot assigned={isAssigned} />
      <span className="truncate">{employee.name}</span>
    </button>
  )
}
