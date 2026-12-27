import React, { useEffect } from 'react'
import { useQAReportStore } from '../store'
import { Mail, Zap, Wrench, Sparkles } from 'lucide-react'
import { toast } from '@/hooks/use-toast'

const inputCls =
  'w-full rounded-2xl border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-[#0B111E]/60 px-3.5 py-2.5 text-[12.5px] font-medium text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#7898BA] focus:ring-2 focus:ring-[#7898BA]/15 focus:outline-none transition-all'

const labelCls =
  'mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400'

function formatShortDate(value?: string) {
  if (!value) return ''
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export const HeaderSection: React.FC = () => {
  const { form, setForm, resetForm, projects, fetchProjects } = useQAReportStore()

  useEffect(() => {
    fetchProjects(true)
  }, [])

  const selectedProject = projects.find(p => p.id === form.projectId)
  const sprintWindow =
    form.weekStart && form.weekEnd
      ? `${formatShortDate(form.weekStart)} — ${formatShortDate(form.weekEnd)}`
      : form.weekStart
        ? `From ${formatShortDate(form.weekStart)}`
        : 'Select Dates'

  const parsedAttendees = (form.meetingWith || '')
    .split(',')
    .map(n => n.trim())
    .filter(Boolean)

  return (
    <section
      aria-label="Report Header"
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4"
    >
      {/* Subtle architectural corner light aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Minimal Editorial Header */}
      <div className="relative flex items-end justify-between gap-3 flex-wrap pb-3.5 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
            Report Setup · Metadata
          </span>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
            Report Header
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {selectedProject?.projectCode && (
            <span className="inline-flex items-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-[#142B4A] dark:text-[#9EB8D4]">
              {selectedProject.projectCode}
            </span>
          )}
          <span className="inline-flex items-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA]/90 dark:bg-white/[0.04] px-3 py-1 text-[10.5px] font-medium text-[#5E6B7D] dark:text-slate-300 tabular-nums">
            {sprintWindow}
          </span>
        </div>
      </div>

      {/* Form Grid */}
      <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className={labelCls}>
            <span>
              Project Name <span className="text-rose-500">*</span>
            </span>
          </label>
          <select
            className={inputCls}
            value={form.projectId || ''}
            onChange={e => {
              const selectedId = e.target.value
              const selectedProj = projects.find(p => p.id === selectedId)
              if (selectedProj) {
                resetForm(selectedProj.id, selectedProj.projectName)
                useQAReportStore.getState().fetchReports(selectedProj.id || '')
                localStorage.setItem('last-selected-project-id', selectedProj.id || '')
              } else {
                resetForm('', '')
              }
            }}
          >
            <option value="" className="bg-white dark:bg-[#0F172A] text-[#111827] dark:text-slate-100">
              -- Select Project --
            </option>
            {projects.map(p => (
              <option key={p.id} value={p.id} className="bg-white dark:bg-[#0F172A] text-[#111827] dark:text-slate-100">
                {p.projectName} ({p.projectCode})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls}>
            <span>Report Title</span>
          </label>
          <input
            className={inputCls}
            value={form.reportTitle}
            onChange={e => setForm({ reportTitle: e.target.value })}
            placeholder="Weekly QA Status Report"
          />
        </div>

        <div>
          <label className={labelCls}>
            <span>
              Week Start <span className="text-rose-500">*</span>
            </span>
          </label>
          <input
            type="date"
            className={`${inputCls} tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
            value={form.weekStart}
            onChange={e => setForm({ weekStart: e.target.value })}
          />
        </div>

        <div>
          <label className={labelCls}>
            <span>
              Week End <span className="text-rose-500">*</span>
            </span>
          </label>
          <input
            type="date"
            className={`${inputCls} tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
            value={form.weekEnd}
            onChange={e => setForm({ weekEnd: e.target.value })}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={labelCls}>
            <span>Meeting With</span>
            <span className="normal-case tracking-normal font-normal text-[10.5px] text-[#94A3B8] dark:text-slate-500">
              Comma-separated names for Boardroom
            </span>
          </label>
          <input
            className={inputCls}
            value={form.meetingWith || ''}
            onChange={e => setForm({ meetingWith: e.target.value })}
            placeholder="e.g. Subiya, Abhin"
          />
          {parsedAttendees.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {parsedAttendees.map((name, idx) => (
                <span
                  key={`${name}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[10.5px] font-medium text-[#142B4A] dark:text-slate-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
                  {name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      <div className="relative">
        <label className={labelCls}>
          <span>Description</span>
        </label>
        <textarea
          rows={2}
          className={`${inputCls} resize-none leading-relaxed`}
          value={form.subtitle}
          onChange={e => setForm({ subtitle: e.target.value })}
          placeholder="Optional description or sprint highlight for this report..."
        />
      </div>
    </section>
  )
}

export const KPICards: React.FC = () => {
  const { form, setForm } = useQAReportStore()

  const autoPopulateNewFeatures = () => {
    const count = form.releaseItems?.length || 0
    if (count === 0) {
      toast({
        variant: 'destructive',
        title: 'Cannot Auto Populate',
        description: 'Update the data in "Release Testing Log" to Auto populate.',
      })
      return
    }
    setForm({ newFeatures: count })
  }

  const autoPopulateCodeFixes = () => {
    const count = form.supportTickets?.length || 0
    if (count === 0) {
      toast({
        variant: 'destructive',
        title: 'Cannot Auto Populate',
        description: 'Update the data in "Support & Exception Log" to Auto populate.',
      })
      return
    }
    setForm({ codeFixes: count })
  }

  const kpis = [
    {
      key: 'supportEmails' as const,
      label: 'Support Emails',
      icon: Mail,
      dotClass: 'bg-[#7898BA]',
      hasAuto: false,
    },
    {
      key: 'newFeatures' as const,
      label: 'New Features',
      icon: Zap,
      dotClass: 'bg-amber-500/80 dark:bg-amber-400/85',
      hasAuto: true,
      autoFn: autoPopulateNewFeatures,
      autoTooltip: 'Auto-populate from Release Testing Status',
    },
    {
      key: 'codeFixes' as const,
      label: 'Support Fix Testing',
      icon: Wrench,
      dotClass: 'bg-emerald-500/80 dark:bg-emerald-400/85',
      hasAuto: true,
      autoFn: autoPopulateCodeFixes,
      autoTooltip: 'Auto-populate from Support & Exception Log',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {kpis.map(({ key, label, icon: Icon, dotClass, hasAuto, autoFn, autoTooltip }) => (
        <div
          key={key}
          className="relative overflow-hidden rounded-[24px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 p-4 shadow-[0_12px_28px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_16px_32px_-16px_rgba(0,0,0,0.6)] flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
              <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
              <Icon className="w-3.5 h-3.5 text-[#142B4A] dark:text-[#9EB8D4]" />
            </span>

            {hasAuto && autoFn && (
              <button
                type="button"
                onClick={autoFn}
                title={autoTooltip}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.05] text-[#142B4A] dark:text-[#9EB8D4] hover:border-[#7898BA] hover:bg-[#F2F6FA] dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Sparkles className="w-2.5 h-2.5" />
                Auto
              </button>
            )}
          </div>

          <input
            type="number"
            min={0}
            className="bg-transparent text-[28px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white w-full border-b border-transparent focus:border-[#7898BA] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none transition-colors"
            value={form[key]}
            onChange={e => setForm({ [key]: Number(e.target.value) })}
          />
          <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            {label}
          </span>
        </div>
      ))}
    </div>
  )
}
