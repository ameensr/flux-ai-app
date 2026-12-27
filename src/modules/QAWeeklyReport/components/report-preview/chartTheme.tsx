import React from 'react'
import { motion } from 'framer-motion'

export type ChartThemeId = 'light' | 'dark'

/**
 * Soft Modern Fintech Design System for /report-preview:
 * - Off-white canvas (#F2F2F0) in Light Mode; warm dark neutral (#0E0F0E) in Dark Mode
 * - Near-black primary ink (#111111) and crisp off-white (#F5F5F3) in Dark Mode
 * - Lime accent (#DDF53A) for highlights and key indicators
 * - Coordinated Soft Olive, Soft Terracotta, Muted Dusty Pink, and Warm Grey chart palette
 */

export const FINTECH_PALETTE = {
  bgLight: '#F2F2F0',
  bgDark: '#0E0F0E',
  cardLight: '#FFFFFF',
  cardDark: '#161716',
  subPanelLight: '#F7F7F5',
  subPanelDark: '#1E201E',
  ink: '#111111',
  inkDark: '#F5F5F3',
  lime: '#DDF53A',
  olive: '#7C8B5C',
  oliveDark: '#9EB078',
  terracotta: '#D47A5B',
  terracottaDark: '#E48E70',
  pink: '#D69CA6',
  pinkDark: '#E2ABB5',
  warmGrey: '#8C8C87',
  warmGreyDark: '#9E9E96',
  stone: '#E5E5E0',
} as const

/** Get theme-tuned Soft Modern Fintech palette colors. */
export function classicColor(
  key: 'blue' | 'violet' | 'lavender' | 'sky' | 'plum' | 'emerald' | 'amber' | 'rose' | 'slate' | 'lime' | 'ink',
  theme: ChartThemeId,
): string {
  const isDark = theme === 'dark'
  switch (key) {
    case 'lime':
      return '#DDF53A'
    case 'ink':
      return isDark ? '#F5F5F3' : '#111111'
    case 'blue':
      return isDark ? '#9EB078' : '#7C8B5C' // Soft Olive
    case 'violet':
      return isDark ? '#E48E70' : '#D47A5B' // Soft Terracotta
    case 'lavender':
      return isDark ? '#E2ABB5' : '#D69CA6' // Muted Dusty Pink
    case 'plum':
      return isDark ? '#E2ABB5' : '#C98A95' // Dusty Pink
    case 'emerald':
      return isDark ? '#9EB078' : '#6E804D' // Olive Positive
    case 'amber':
      return isDark ? '#E6AE75' : '#D4925A' // Warm Ochre-Terracotta
    case 'rose':
      return isDark ? '#E27A64' : '#C85E47' // Deep Terracotta
    case 'sky':
      return isDark ? '#A8AF9B' : '#8D9580' // Sage Grey
    case 'slate':
      return isDark ? '#9E9E96' : '#8C8C87' // Warm Grey
  }
}

/** True when the user has requested reduced motion at the OS/browser level. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function resolveChartAnimation(_hasPlayed?: boolean): boolean {
  return !prefersReducedMotion()
}

/** Soft Modern Fintech card surface — rounded, minimal hairline border, whisper-soft shadow. */
export function classicCardClass(theme: ChartThemeId, interactive = false): string {
  const base =
    theme === 'dark'
      ? 'bg-[#161716] border border-white/[0.07] rounded-[24px] shadow-[0_6px_24px_rgba(0,0,0,0.28)]'
      : 'bg-white border border-black/[0.06] rounded-[24px] shadow-[0_2px_16px_rgba(17,17,17,0.03)]'

  if (!interactive) return `${base} transition-colors duration-200`

  return theme === 'dark'
    ? `${base} transition-all duration-200 hover:border-[#DDF53A]/35 hover:shadow-[0_10px_30px_rgba(0,0,0,0.38)]`
    : `${base} transition-all duration-200 hover:border-black/[0.15] hover:shadow-[0_8px_24px_rgba(17,17,17,0.06)]`
}

/** Inner panel container class for nested cards and modals. */
export function classicSubPanelClass(theme: ChartThemeId): string {
  return theme === 'dark'
    ? 'bg-[#1E201E] border border-white/[0.07] rounded-[20px]'
    : 'bg-[#F7F7F5] border border-black/[0.06] rounded-[20px]'
}

export function glowStyle(_hex: string, _theme: ChartThemeId): React.CSSProperties {
  return {}
}

/** Soft, diffused gradient wash beneath area/line charts in Soft Modern Fintech style. */
export function GlowAreaGradient({ id, color, theme }: { id: string; color: string; theme: ChartThemeId }) {
  const topOpacity = theme === 'dark' ? 0.32 : 0.26
  const midOpacity = theme === 'dark' ? 0.12 : 0.08
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={topOpacity} />
      <stop offset="55%" stopColor={color} stopOpacity={midOpacity} />
      <stop offset="100%" stopColor={color} stopOpacity={0} />
    </linearGradient>
  )
}

/** Soft layered gradient for stacked area charts. */
export function StackedAreaGradient({ id, color, theme }: { id: string; color: string; theme: ChartThemeId }) {
  const topOpacity = theme === 'dark' ? 0.44 : 0.36
  const bottomOpacity = theme === 'dark' ? 0.1 : 0.06
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={topOpacity} />
      <stop offset="100%" stopColor={color} stopOpacity={bottomOpacity} />
    </linearGradient>
  )
}

/** Soft vertical gradient for rounded bar fills. */
export function BarFillGradient({ id, color, theme }: { id: string; color: string; theme: ChartThemeId }) {
  const topOpacity = theme === 'dark' ? 0.96 : 0.96
  const bottomOpacity = theme === 'dark' ? 0.72 : 0.74
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={topOpacity} />
      <stop offset="100%" stopColor={color} stopOpacity={bottomOpacity} />
    </linearGradient>
  )
}

/** Tactile diagonal gradient for doughnut & pie segments with subtle inner sheen. */
export function DonutSliceGradient({ id, color, theme }: { id: string; color: string; theme: ChartThemeId }) {
  const topOpacity = theme === 'dark' ? 0.98 : 0.98
  const bottomOpacity = theme === 'dark' ? 0.76 : 0.8
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={topOpacity} />
      <stop offset="100%" stopColor={color} stopOpacity={bottomOpacity} />
    </linearGradient>
  )
}

/** Ultra-minimal horizontal gridline preset. */
export function gridPreset(theme: ChartThemeId) {
  return {
    strokeDasharray: '4 4',
    vertical: false,
    stroke: theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(17,17,17,0.06)',
  }
}

/** Minimal warm-grey axis labels — no axis or tick lines. */
export function axisPreset(extra?: Record<string, unknown>, theme?: ChartThemeId) {
  const tickColor = theme ? (theme === 'dark' ? '#8E8E86' : '#787872') : 'var(--chart-text)'
  return {
    stroke: tickColor,
    tick: { fill: tickColor, fontSize: 11, fontWeight: 500 },
    fontSize: 11,
    axisLine: false,
    tickLine: false,
    tickMargin: 8,
    ...extra,
  }
}

export const legendPreset = {
  wrapperStyle: { fontSize: 11, paddingTop: 10 },
  iconType: 'circle' as const,
  iconSize: 8,
}

export interface ClassicLegendItem {
  label: string
  color: string
  value?: string | number
  sub?: string
}

/** Minimal inline dot legend placed cleanly in fintech card headers, supporting optional hover spotlighting. */
export const ClassicInlineLegend: React.FC<{
  items: ClassicLegendItem[]
  theme: ChartThemeId
  activeIndex?: number | null
  onHoverIndex?: (index: number | null) => void
}> = ({ items, theme, activeIndex = null, onHoverIndex }) => (
  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
    {items.map((item, idx) => {
      const isInteractive = typeof onHoverIndex === 'function'
      const isActive = activeIndex === idx
      const isDimmed = activeIndex !== null && !isActive
      return (
        <span
          key={item.label}
          onMouseEnter={isInteractive ? () => onHoverIndex(idx) : undefined}
          onMouseLeave={isInteractive ? () => onHoverIndex(null) : undefined}
          onClick={
            isInteractive
              ? (e) => {
                  e.stopPropagation()
                  onHoverIndex(isActive ? null : idx)
                }
              : undefined
          }
          className={`inline-flex items-center gap-1.5 text-[11px] font-medium transition-all duration-200 ${
            isInteractive
              ? `cursor-pointer px-2 py-0.5 rounded-full ${
                  isActive
                    ? theme === 'dark'
                      ? 'bg-white/[0.08] text-[#F5F5F3]'
                      : 'bg-black/[0.05] text-[#111111]'
                    : theme === 'dark'
                      ? 'hover:bg-white/[0.05]'
                      : 'hover:bg-black/[0.04]'
                }`
              : ''
          } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0 transition-transform duration-200"
            style={{
              backgroundColor: item.color,
              transform: isActive ? 'scale(1.28)' : 'scale(1)',
              boxShadow: isActive ? `0 0 0 3px ${item.color}30` : 'none',
            }}
          />
          <span
            className={
              isActive
                ? theme === 'dark'
                  ? 'text-[#F5F5F3]'
                  : 'text-[#111111]'
                : theme === 'dark'
                  ? 'text-[#A8A8A0]'
                  : 'text-[#6E6E68]'
            }
          >
            {item.label}
          </span>
        </span>
      )
    })}
  </div>
)

/** Soft Modern Fintech card header with subtle grey eyebrow and bold grotesque title. */
export const ClassicCardHeader: React.FC<{
  eyebrow?: string
  title: string
  theme: ChartThemeId
  legend?: ClassicLegendItem[]
  activeLegendIndex?: number | null
  onHoverLegendIndex?: (index: number | null) => void
  right?: React.ReactNode
  metric?: string | number
  metricBadge?: React.ReactNode
}> = ({
  eyebrow = 'Overview',
  title,
  theme,
  legend,
  activeLegendIndex,
  onHoverLegendIndex,
  right,
  metric,
  metricBadge,
}) => (
  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 mb-5">
    <div className="min-w-0">
      <span
        className={`text-[11px] font-medium block leading-none mb-1.5 ${
          theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'
        }`}
      >
        {eyebrow}
      </span>
      <div className="flex items-baseline gap-2.5 flex-wrap">
        <h3
          className={`text-base sm:text-[18px] font-semibold tracking-tight leading-snug ${
            theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'
          }`}
        >
          {title}
        </h3>
        {metric !== undefined && (
          <span
            className={`text-xl font-bold tabular-nums tracking-tight ${
              theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'
            }`}
          >
            {metric}
          </span>
        )}
        {metricBadge}
      </div>
    </div>

    <div className="flex items-center gap-3 flex-wrap shrink-0">
      {legend && legend.length > 0 && (
        <ClassicInlineLegend
          items={legend}
          theme={theme}
          activeIndex={activeLegendIndex}
          onHoverIndex={onHoverLegendIndex}
        />
      )}
      {right}
    </div>
  </div>
)

/** Clean tabular breakdown list under doughnut / pie charts with optional hover spotlight sync. */
export const ClassicTabularLegend: React.FC<{
  items: Array<{ label: string; value: number | string; percent?: number; color: string }>
  theme: ChartThemeId
  activeIndex?: number | null
  onHoverIndex?: (index: number | null) => void
}> = ({ items, theme, activeIndex = null, onHoverIndex }) => (
  <div className="flex flex-col w-full">
    {items.map((item, idx) => {
      const isInteractive = typeof onHoverIndex === 'function'
      const isActive = activeIndex === idx
      const isDimmed = activeIndex !== null && !isActive
      return (
        <div
          key={item.label}
          onMouseEnter={isInteractive ? () => onHoverIndex(idx) : undefined}
          onMouseLeave={isInteractive ? () => onHoverIndex(null) : undefined}
          className={`flex items-center justify-between gap-3 py-2 text-xs transition-all duration-200 ${
            isInteractive ? 'px-2 -mx-2 rounded-xl cursor-pointer' : ''
          } ${
            isActive
              ? theme === 'dark'
                ? 'bg-white/[0.06]'
                : 'bg-black/[0.04]'
              : ''
          } ${isDimmed ? 'opacity-45' : 'opacity-100'} ${
            idx !== items.length - 1
              ? theme === 'dark'
                ? 'border-b border-white/[0.06]'
                : 'border-b border-black/[0.05]'
              : ''
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-200"
              style={{
                backgroundColor: item.color,
                transform: isActive ? 'scale(1.28)' : 'scale(1)',
                boxShadow: isActive ? `0 0 0 3.5px ${item.color}2e` : 'none',
              }}
            />
            <span
              className={`font-medium truncate transition-colors duration-200 ${
                isActive
                  ? theme === 'dark'
                    ? 'text-[#F5F5F3]'
                    : 'text-[#111111]'
                  : theme === 'dark'
                    ? 'text-[#B5B5AD]'
                    : 'text-[#5C5C56]'
              }`}
            >
              {item.label}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 tabular-nums">
            <span
              className={`font-semibold transition-colors duration-200 ${
                isActive
                  ? theme === 'dark'
                    ? 'text-[#DDF53A]'
                    : 'text-[#111111]'
                  : theme === 'dark'
                    ? 'text-[#F5F5F3]'
                    : 'text-[#111111]'
              }`}
            >
              {item.value}
            </span>
            {item.percent !== undefined && (
              <span className={`text-[11px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#8C8C84]'}`}>
                ({item.percent.toFixed(0)}%)
              </span>
            )}
          </div>
        </div>
      )
    })}
  </div>
)

/**
 * Minimal Soft Modern Fintech 220° arc gauge with clean warm track and crisp bold numeral.
 */
export const ClassicArcGauge: React.FC<{
  value: number
  max?: number
  centerLabel: string | number
  centerSublabel: string
  color: string
  theme: ChartThemeId
  size?: number
  strokeWidth?: number
  animateKey?: string | number
}> = ({
  value,
  max = 100,
  centerLabel,
  centerSublabel,
  color,
  theme,
  size = 180,
  strokeWidth = 14,
  animateKey,
}) => {
  const clamped = Math.max(0, Math.min(max, value))
  const ratio = max > 0 ? clamped / max : 0

  const cx = 100
  const cy = 100
  const r = 74
  const startAngleDeg = 160
  const totalSweepDeg = 220
  const endAngleDeg = startAngleDeg + totalSweepDeg

  const polarToCartesian = (angleDeg: number) => {
    const rad = (angleDeg * Math.PI) / 180
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    }
  }

  const startPt = polarToCartesian(startAngleDeg)
  const endPt = polarToCartesian(endAngleDeg)
  const trackD = `M ${startPt.x} ${startPt.y} A ${r} ${r} 0 1 1 ${endPt.x} ${endPt.y}`
  const arcLength = (totalSweepDeg / 360) * 2 * Math.PI * r
  const filledLength = arcLength * ratio
  const animate = resolveChartAnimation()

  return (
    <div className="relative flex flex-col items-center justify-center select-none" style={{ width: size, height: size * 0.78 }}>
      <svg viewBox="0 16 200 144" className="w-full h-full overflow-visible">
        <path
          d={trackD}
          fill="none"
          stroke={theme === 'dark' ? 'rgba(255,255,255,0.08)' : '#EAEAE6'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <motion.path
          key={animateKey ?? `arc-${clamped}`}
          d={trackD}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${arcLength}`}
          initial={animate ? { strokeDashoffset: arcLength } : { strokeDashoffset: arcLength - filledLength }}
          animate={{ strokeDashoffset: arcLength - filledLength }}
          transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-2 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className={`text-[11px] font-medium mb-0.5 ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
          {centerSublabel}
        </span>
        <span className={`text-3xl font-bold tracking-tight tabular-nums leading-none ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
          {centerLabel}
        </span>
      </div>
    </div>
  )
}

interface TooltipPayloadEntry {
  name?: string
  value?: number | string
  color?: string
  dataKey?: string | number
}

interface PremiumTooltipProps {
  active?: boolean
  label?: string | number
  payload?: TooltipPayloadEntry[]
  theme: ChartThemeId
  valueFormatter?: (value: number | string, name?: string) => React.ReactNode
}

/** Minimal Soft Modern Fintech dark-ink tooltip pill (explicit inline text colors bypass `.light .text-white`). */
export function PremiumTooltip({ active, label, payload, theme, valueFormatter }: PremiumTooltipProps) {
  if (!active || !payload || !payload.length) return null
  return (
    <div
      style={{
        backgroundColor: theme === 'dark' ? '#1F211F' : '#111111',
        color: '#FFFFFF',
        borderColor: theme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,17,0.12)',
      }}
      className="rounded-2xl border px-3.5 py-2.5 text-xs transition-opacity duration-150 shadow-[0_12px_32px_rgba(17,17,17,0.28)]"
    >
      {label !== undefined && label !== null && label !== '' && (
        <div className="text-[10px] font-medium uppercase tracking-wider mb-1" style={{ color: '#A3A39B' }}>
          {label}
        </div>
      )}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center gap-3 justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color || '#DDF53A' }} />
              <span className="truncate font-medium" style={{ color: '#D4D4CE' }}>{entry.name}</span>
            </div>
            <span className="font-semibold tabular-nums shrink-0" style={{ color: '#FFFFFF' }}>
              {valueFormatter ? valueFormatter(entry.value ?? '', entry.name) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Smooth rounded bar edges matching Soft Modern Fintech design. */
export const BAR_RADIUS: [number, number, number, number] = [8, 8, 4, 4]
