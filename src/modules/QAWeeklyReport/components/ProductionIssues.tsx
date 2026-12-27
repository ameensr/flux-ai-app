import React, { useState } from 'react'
import { Info, Minus, Plus } from 'lucide-react'
import { useQAReportStore } from '../store'
import type { ProductionIssueBlock } from '../types'

interface FieldConfig {
  key: keyof ProductionIssueBlock
  label: string
  tooltip: string
  dotClass: string
}

const FIELDS: FieldConfig[] = [
  {
    key: 'productionIssues',
    label: 'Total Production Issues',
    tooltip: 'Total support/issues received from production',
    dotClass: 'bg-[#142B4A] dark:bg-[#7898BA]',
  },
  {
    key: 'fixesForValidation',
    label: 'Fixes for Validation',
    tooltip: 'Code fixes received from dev team for QA/testing',
    dotClass: 'bg-emerald-500/80 dark:bg-emerald-400/80',
  },
  {
    key: 'escapedDefects',
    label: 'Escaped Defects',
    tooltip: 'Defects/issues that escaped QA and reached production',
    dotClass: 'bg-rose-500/80 dark:bg-rose-400/80',
  },
]

function FieldTooltip({ text }: { text: string }) {
  return (
    <div
      role="tooltip"
      className="absolute left-0 bottom-full mb-2 z-50 pointer-events-none"
    >
      <div className="px-3 py-1.5 rounded-xl bg-[#142B4A] dark:bg-[#0B111E] border border-white/10 shadow-lg w-52">
        <p className="text-[11px] text-white/90 leading-relaxed">{text}</p>
      </div>
    </div>
  )
}

function IssueBlock({
  title,
  accentLabel,
  value,
  onChange,
}: {
  title: string
  accentLabel: string
  value: ProductionIssueBlock
  onChange: (patch: Partial<ProductionIssueBlock>) => void
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)

  const handleFieldChange = (key: keyof ProductionIssueBlock, rawVal: number) => {
    const val = Number.isFinite(rawVal) ? Math.max(0, Math.round(rawVal)) : 0
    const updated = { ...value, [key]: val }
    const support =
      (Number(updated.productionIssues) || 0) +
      (Number(updated.fixesForValidation) || 0) +
      (Number(updated.escapedDefects) || 0)
    onChange({ [key]: val, support })
  }

  const totalCount =
    (Number(value.productionIssues) || 0) +
    (Number(value.fixesForValidation) || 0) +
    (Number(value.escapedDefects) || 0)

  return (
    <section
      aria-label={title}
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] transition-colors"
    >
      {/* Subtle architectural corner light aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-32 w-32 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Minimal Editorial Header */}
      <div className="relative flex items-end justify-between gap-4 pb-4 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
            {accentLabel}
          </span>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
            {title}
          </h3>
        </div>

        <div className="text-right leading-none">
          <span className="block text-[26px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white">
            {totalCount}
          </span>
          <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
            Total
          </span>
        </div>
      </div>

      {/* Hairline-Divided Minimal Metric Rows */}
      <div className="relative divide-y divide-[#EEF2F6] dark:divide-white/[0.06]">
        {FIELDS.map(({ key, label, tooltip, dotClass }) => {
          const currentVal = Number(value[key] ?? 0)
          const inputId = `${title.toLowerCase().replace(/\s+/g, '-')}-${key}`

          return (
            <div
              key={key}
              className="group flex items-center justify-between gap-4 py-3 first:pt-3.5 last:pb-1"
            >
              <div
                className="relative flex items-center gap-2.5 min-w-0"
                onMouseEnter={() => setHoveredKey(key)}
                onMouseLeave={() => setHoveredKey(null)}
              >
                {hoveredKey === key && <FieldTooltip text={tooltip} />}
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
                  aria-hidden="true"
                />
                <label
                  htmlFor={inputId}
                  className="text-[12.5px] font-medium text-[#334155] dark:text-slate-300 cursor-pointer truncate transition-colors group-hover:text-[#111827] dark:group-hover:text-white"
                >
                  {label}
                </label>
                <Info
                  className="h-3 w-3 shrink-0 text-[#94A3B8]/80 dark:text-slate-500 opacity-70 transition-opacity group-hover:opacity-100"
                  aria-label={tooltip}
                />
              </div>

              {/* Quiet Sculptural Inline Stepper */}
              <div className="inline-flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleFieldChange(key, currentVal - 1)}
                  disabled={currentVal <= 0}
                  aria-label={`Decrease ${label} (${title})`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#94A3B8] opacity-40 group-hover:opacity-100 hover:bg-[#EEF2F6] dark:hover:bg-white/10 hover:text-[#142B4A] dark:hover:text-white disabled:opacity-20 disabled:pointer-events-none transition-all cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  id={inputId}
                  type="number"
                  min={0}
                  className="w-11 border-b border-transparent bg-transparent py-0.5 text-center text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-[#111827] dark:text-white focus:border-[#7898BA] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none transition-colors"
                  value={currentVal}
                  onChange={e => handleFieldChange(key, Number(e.target.value))}
                />
                <button
                  type="button"
                  onClick={() => handleFieldChange(key, currentVal + 1)}
                  aria-label={`Increase ${label} (${title})`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#94A3B8] opacity-40 group-hover:opacity-100 hover:bg-[#EEF2F6] dark:hover:bg-white/10 hover:text-[#142B4A] dark:hover:text-white transition-all cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export const ProductionIssues: React.FC = () => {
  const { form, setForm } = useQAReportStore()
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
      <IssueBlock
        title="Last Week"
        accentLabel="7-Day Snapshot • Manual"
        value={form.lastWeek}
        onChange={patch => setForm({ lastWeek: { ...form.lastWeek, ...patch } })}
      />
      <IssueBlock
        title="Month To Date"
        accentLabel="Cumulative • Manual"
        value={form.monthToDate}
        onChange={patch => setForm({ monthToDate: { ...form.monthToDate, ...patch } })}
      />
    </div>
  )
}
