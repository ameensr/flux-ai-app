import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Info, Mail, CheckCheck, Users, TrendingUp } from 'lucide-react'
import { classicCardClass, classicColor } from './report-preview/chartTheme'

interface KPIMetric {
  label: string
  val: number
  suffix?: string
  icon: any
  color: string
  desc: string
  sparklineData?: number[]
  pulse?: boolean
  tooltip?: string
  category: 'primary' | 'releaseHealth' | 'testingQuality' | 'supportOps' | 'teamResources'
}

interface ExecutiveKPISectionProps {
  kpiMetrics: KPIMetric[]
  expandedCategories: Record<string, boolean>
  onToggleCategory: (categoryId: string) => void
  hoveredKPI: string | null
  onHoverKPI: (label: string | null) => void
  theme: 'light' | 'dark'
  CountUpNumber: React.ComponentType<{ end: number; suffix?: string; decimals?: number }>
  MiniSparkline: React.ComponentType<{ data: number[]; color: string; className?: string; active?: boolean; theme?: 'light' | 'dark' }>
}

/** Map KPI semantic role to coordinated Soft Modern Fintech chart sparkline colors. */
function resolveFintechSparkColor(colorClass: string, theme: 'light' | 'dark'): string {
  if (colorClass.includes('gold')) return theme === 'dark' ? '#DDF53A' : '#7C8B5C'
  if (colorClass.includes('red')) return classicColor('rose', theme)
  if (colorClass.includes('green') || colorClass.includes('emerald')) return classicColor('emerald', theme)
  if (colorClass.includes('orange') || colorClass.includes('amber')) return classicColor('amber', theme)
  if (colorClass.includes('purple') || colorClass.includes('teal')) return classicColor('lavender', theme)
  return classicColor('violet', theme)
}

function resolveFintechIconBadge(colorClass: string, theme: 'light' | 'dark'): { bg: string; text: string } {
  const isDark = theme === 'dark'
  if (colorClass.includes('gold')) {
    return { bg: 'bg-[#DDF53A] border-[#C6DE22]', text: 'text-[#111111]' }
  }
  if (colorClass.includes('red')) {
    return isDark
      ? { bg: 'bg-[#E27A64]/15 border-[#E27A64]/30', text: 'text-[#F09A86]' }
      : { bg: 'bg-[#FBEAE6] border-[#C85E47]/25', text: 'text-[#9E3D28]' }
  }
  if (colorClass.includes('green') || colorClass.includes('emerald')) {
    return isDark
      ? { bg: 'bg-[#9EB078]/15 border-[#9EB078]/30', text: 'text-[#B4C68E]' }
      : { bg: 'bg-[#EEF2E4] border-[#7C8B5C]/25', text: 'text-[#4C5A32]' }
  }
  if (colorClass.includes('orange') || colorClass.includes('amber')) {
    return isDark
      ? { bg: 'bg-[#E6AE75]/15 border-[#E6AE75]/30', text: 'text-[#F2C391]' }
      : { bg: 'bg-[#FBF2E8] border-[#D4925A]/25', text: 'text-[#8B5A28]' }
  }
  if (colorClass.includes('purple') || colorClass.includes('teal')) {
    return isDark
      ? { bg: 'bg-[#E2ABB5]/15 border-[#E2ABB5]/30', text: 'text-[#EABAC3]' }
      : { bg: 'bg-[#F7EBEE] border-[#D69CA6]/30', text: 'text-[#844B56]' }
  }
  return isDark
    ? { bg: 'bg-white/[0.08] border-white/[0.1]', text: 'text-[#D4D4CE]' }
    : { bg: 'bg-[#F2F2F0] border-black/[0.06]', text: 'text-[#111111]' }
}

export const ExecutiveKPISection: React.FC<ExecutiveKPISectionProps> = ({
  kpiMetrics,
  expandedCategories,
  onToggleCategory,
  hoveredKPI,
  onHoverKPI,
  theme,
  CountUpNumber,
  MiniSparkline
}) => {
  const isDark = theme === 'dark'

  const categories = [
    {
      id: 'releaseHealth',
      title: 'Release Health',
      icon: TrendingUp,
      color: isDark ? 'text-[#B4C68E]' : 'text-[#4C5A32]',
      bgColor: isDark ? 'bg-[#9EB078]/15' : 'bg-[#EEF2E4]',
      borderColor: isDark ? 'border-[#9EB078]/30' : 'border-[#7C8B5C]/25',
      pillClass: isDark ? 'bg-white/[0.06] text-[#D4D4CE] border-white/[0.08]' : 'bg-[#F7F7F5] text-[#3A3A36] border-black/[0.06]',
    },
    {
      id: 'testingQuality',
      title: 'Release Feature Testing Quality',
      icon: CheckCheck,
      color: 'text-[#111111]',
      bgColor: 'bg-[#DDF53A]',
      borderColor: 'border-[#C6DE22]',
      pillClass: isDark ? 'bg-white/[0.06] text-[#D4D4CE] border-white/[0.08]' : 'bg-[#F7F7F5] text-[#3A3A36] border-black/[0.06]',
    },
    {
      id: 'supportOps',
      title: 'Support Operations',
      icon: Mail,
      color: isDark ? 'text-[#F2A68C]' : 'text-[#9B492D]',
      bgColor: isDark ? 'bg-[#E48E70]/15' : 'bg-[#FAEDE8]',
      borderColor: isDark ? 'border-[#E48E70]/30' : 'border-[#D47A5B]/25',
      pillClass: isDark ? 'bg-white/[0.06] text-[#D4D4CE] border-white/[0.08]' : 'bg-[#F7F7F5] text-[#3A3A36] border-black/[0.06]',
    },
    {
      id: 'teamResources',
      title: 'Team & Resources',
      icon: Users,
      color: isDark ? 'text-[#EABAC3]' : 'text-[#844B56]',
      bgColor: isDark ? 'bg-[#E2ABB5]/15' : 'bg-[#F7EBEE]',
      borderColor: isDark ? 'border-[#E2ABB5]/30' : 'border-[#D69CA6]/30',
      pillClass: isDark ? 'bg-white/[0.06] text-[#D4D4CE] border-white/[0.08]' : 'bg-[#F7F7F5] text-[#3A3A36] border-black/[0.06]',
    }
  ]

  const primaryMetrics = kpiMetrics.filter(m => m.category === 'primary')
  const categorizedMetrics = categories.map(cat => ({
    ...cat,
    metrics: kpiMetrics.filter(m => m.category === cat.id)
  }))

  const getCategoryPreview = (categoryId: string) => {
    const metrics = kpiMetrics.filter(m => m.category === categoryId)
    const critical = metrics.filter(m => m.pulse).length
    const total = metrics.length
    return { critical, total }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Executive Insight — minimal fintech status line */}
      {(() => {
        const activeIssues = kpiMetrics.filter(m => m.pulse).length
        const passRate = primaryMetrics.find(m => m.label === 'Release Testing Progress')?.val || 0
        const activeBugs = primaryMetrics.find(m => m.label === 'Open Bugs')?.val || 0

        const level =
          activeIssues === 0 && passRate >= 90
            ? 'high'
            : activeIssues <= 2 && passRate >= 75
              ? 'moderate'
              : 'attention'

        const tone =
          level === 'high'
            ? { dot: 'bg-[#DDF53A] border border-black/20', label: 'High', detail: 'All systems healthy · Ready for deployment' }
            : level === 'moderate'
              ? { dot: 'bg-[#D4925A]', label: 'Moderate', detail: 'Minor issues detected · Proceed with caution' }
              : {
                  dot: 'bg-[#D47A5B]',
                  label: 'Needs attention',
                  detail: `${activeIssues} critical item${activeIssues === 1 ? '' : 's'} · ${activeBugs} open bug${activeBugs === 1 ? '' : 's'}`,
                }

        return (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 border-b ${
              isDark ? 'border-white/[0.08]' : 'border-black/[0.06]'
            }`}
          >
            <span
              className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${
                isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'
              }`}
            >
              Executive Insight
            </span>

            <span
              className={`hidden sm:block w-px h-3 ${
                isDark ? 'bg-white/10' : 'bg-black/10'
              }`}
              aria-hidden
            />

            <span className="inline-flex items-center gap-2 min-w-0">
              <span className={`inline-flex h-2.5 w-2.5 rounded-full shrink-0 ${tone.dot}`} />
              <span
                className={`text-xs font-semibold ${
                  isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                }`}
              >
                Release confidence · {tone.label}
              </span>
              <span
                className={`text-xs font-normal truncate ${
                  isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'
                }`}
              >
                {tone.detail}
              </span>
            </span>
          </motion.div>
        )
      })()}

      {/* Primary Metrics — Soft Modern Fintech Large-Number KPI + Area Sparkline Cards */}
      <div
        className={`grid gap-5 grid-cols-1 sm:grid-cols-2 ${
          primaryMetrics.length === 3
            ? 'lg:grid-cols-3'
            : primaryMetrics.length >= 4
              ? 'lg:grid-cols-4'
              : ''
        }`}
      >
        {primaryMetrics.map((kpi, idx) => (
          <KPICard
            key={kpi.label}
            kpi={kpi}
            idx={idx}
            hoveredKPI={hoveredKPI}
            onHoverKPI={onHoverKPI}
            theme={theme}
            CountUpNumber={CountUpNumber}
            MiniSparkline={MiniSparkline}
          />
        ))}
      </div>

      {/* Categorized Sections - Minimal Accordion Cards */}
      <div className="flex flex-col gap-3">
        {categorizedMetrics.map((category, catIdx) => {
          if (category.metrics.length === 0) return null
          const isExpanded = expandedCategories[category.id]
          const preview = getCategoryPreview(category.id)

          return (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: catIdx * 0.04 }}
              className={`${isExpanded ? 'overflow-visible' : 'overflow-hidden'} ${classicCardClass(theme)}`}
            >
              <button
                type="button"
                onClick={() => onToggleCategory(category.id)}
                className={`w-full px-5 py-4 flex items-center justify-between transition-colors duration-150 group rounded-[24px] ${
                  isDark ? 'hover:bg-white/[0.025]' : 'hover:bg-[#FAF9F7]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${category.bgColor} ${category.borderColor}`}>
                    <category.icon className={`w-4 h-4 ${category.color}`} />
                  </div>
                  <div className="flex flex-col items-start">
                    <span className={`text-sm font-semibold tracking-tight ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                      {category.title}
                    </span>
                    <span className={`text-[11px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                      {preview.total} metrics
                      {preview.critical > 0 && ` · ${preview.critical} need attention`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {!isExpanded && (
                    <div className="hidden lg:flex items-center gap-2">
                      {category.metrics.slice(0, 3).map((m) => (
                        <span
                          key={m.label}
                          className={`text-xs font-medium tabular-nums px-2.5 py-1 rounded-full border ${category.pillClass}`}
                        >
                          {m.label.split(' ').slice(-1)[0]}: {m.val}{m.suffix}
                        </span>
                      ))}
                    </div>
                  )}

                  <motion.div
                    animate={{ rotate: isExpanded ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronDown className="w-4 h-4 text-[#8C8C84]" />
                  </motion.div>
                </div>
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: [0.04, 0.62, 0.23, 0.98] }}
                  >
                    <div className={`p-4 border-t rounded-b-[24px] ${isDark ? 'border-white/[0.06] bg-white/[0.015]' : 'border-black/[0.05] bg-[#FAF9F7]'}`}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {category.metrics.map((kpi, idx) => (
                          <KPICard
                            key={kpi.label}
                            kpi={kpi}
                            idx={idx}
                            hoveredKPI={hoveredKPI}
                            onHoverKPI={onHoverKPI}
                            theme={theme}
                            CountUpNumber={CountUpNumber}
                            MiniSparkline={MiniSparkline}
                            compact
                          />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

interface KPICardProps {
  kpi: KPIMetric
  idx: number
  hoveredKPI: string | null
  onHoverKPI: (label: string | null) => void
  theme: 'light' | 'dark'
  CountUpNumber: React.ComponentType<{ end: number; suffix?: string; decimals?: number }>
  MiniSparkline: React.ComponentType<{ data: number[]; color: string; className?: string; active?: boolean; theme?: 'light' | 'dark' }>
  compact?: boolean
}

const KPICard: React.FC<KPICardProps> = ({
  kpi,
  idx,
  hoveredKPI,
  onHoverKPI,
  theme,
  CountUpNumber,
  MiniSparkline,
  compact = false
}) => {
  const isDark = theme === 'dark'
  const badge = resolveFintechIconBadge(kpi.color, theme)
  const sparkColor = resolveFintechSparkColor(kpi.color, theme)
  const [cardHovered, setCardHovered] = React.useState(false)

  const spark = kpi.sparklineData || []
  const hasTrendDelta = spark.length >= 2
  const deltaVal = hasTrendDelta ? spark[spark.length - 1] - spark[spark.length - 2] : 0

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        setCardHovered(true)
        if (kpi.tooltip) onHoverKPI(kpi.label)
      }}
      onMouseLeave={() => {
        setCardHovered(false)
        onHoverKPI(null)
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ delay: idx * 0.05, duration: 0.35 }}
        className={`p-5 sm:p-6 flex flex-col justify-between gap-4 group relative ${
          compact ? 'min-h-[132px]' : 'min-h-[158px]'
        } ${kpi.pulse ? (isDark ? 'ring-1 ring-[#E27A64]/45' : 'ring-1 ring-[#D47A5B]/45') : ''} ${classicCardClass(theme, true)}`}
      >
        {/* Minimal Dark Tooltip (explicit inline colors so `.light .text-white` never darkens text) */}
        <AnimatePresence>
          {kpi.tooltip && hoveredKPI === kpi.label && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.14 }}
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 z-[60] pointer-events-none"
            >
              <div
                style={{
                  backgroundColor: isDark ? '#1F211F' : '#111111',
                  color: '#FFFFFF',
                  borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,17,0.12)',
                }}
                className="px-3.5 py-2 rounded-xl min-w-[170px] max-w-[230px] text-[11px] font-medium leading-relaxed border shadow-xl text-center"
              >
                {kpi.tooltip}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle Label Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`w-7 h-7 rounded-xl border ${badge.bg} flex items-center justify-center shrink-0`}>
              <kpi.icon className={`w-3.5 h-3.5 ${badge.text}`} />
            </span>
            <span className={`text-xs font-medium truncate ${isDark ? 'text-[#A8A8A0]' : 'text-[#6E6E68]'}`}>
              {kpi.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {kpi.pulse && (
              <span className="inline-flex h-2 w-2 rounded-full bg-[#D47A5B]" title="Needs attention" />
            )}
            {kpi.tooltip && (
              <Info className="w-3.5 h-3.5 opacity-40 group-hover:opacity-90 transition-opacity text-[#8C8C84]" />
            )}
          </div>
        </div>

        {/* Expressive Bold Metric + Soft Sparkline */}
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <span className={`${compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-[42px]'} font-bold block tracking-tight tabular-nums leading-none ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
              <CountUpNumber end={kpi.val} suffix={kpi.suffix} />
            </span>
            {kpi.desc && !compact && (
              <p className={`text-[11px] leading-snug mt-2.5 truncate ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                {kpi.desc}
              </p>
            )}
          </div>

          {kpi.sparklineData && kpi.sparklineData.length > 0 && (
            <div className="flex flex-col items-end gap-1 shrink-0">
              {hasTrendDelta && (
                <span
                  className={`text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded-full transition-opacity duration-200 ${
                    deltaVal === 0
                      ? isDark
                        ? 'bg-white/[0.06] text-[#8C8C84]'
                        : 'bg-[#F2F2F0] text-[#7A7A73]'
                      : isDark
                        ? 'bg-white/[0.08] text-[#F5F5F3]'
                        : 'bg-[#F2F2F0] text-[#111111]'
                  } ${cardHovered ? 'opacity-100' : 'opacity-80'}`}
                >
                  {deltaVal > 0 ? `+${deltaVal}${kpi.suffix || ''}` : deltaVal < 0 ? `${deltaVal}${kpi.suffix || ''}` : 'Steady'}
                </span>
              )}
              <div className="w-24 sm:w-28 h-11 shrink-0">
                <MiniSparkline
                  data={kpi.sparklineData}
                  color={sparkColor}
                  active={cardHovered}
                  theme={theme}
                  className="w-full h-full"
                />
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}
