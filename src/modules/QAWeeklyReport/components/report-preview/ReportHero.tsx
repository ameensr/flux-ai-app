import React from 'react'
import { motion, type Variants } from 'framer-motion'
import {
  Mail,
  Rocket,
  ShieldCheck,
  CalendarRange,
  Clock3,
  FileCheck2,
  ChevronDown,
  ArrowUpRight,
} from 'lucide-react'
import { classicCardClass, ClassicArcGauge, classicColor } from './chartTheme'

interface QualityStats {
  score: number
  label: string
  desc: string
  color: string
}

interface ReportMeta {
  generatedDate?: string
  status?: 'Draft' | 'Final'
  createdBy?: string
}

interface ReportHeroProps {
  sectionRef: React.RefObject<HTMLDivElement | null>
  visible: boolean
  sectionVariants?: Variants
  theme: 'light' | 'dark'
  projectName: string
  reportTitle?: string
  subtitle?: string
  weekStart: string
  weekEnd: string
  reportMeta: ReportMeta
  supportEmails: number
  newFeatures: number
  codeFixes: number
  /** Optional real report stats used for live supporting descriptions and micro-indicators */
  releaseTotal?: number
  releasePassed?: number
  supportTicketsTotal?: number
  supportResolved?: number
  prodIssuesLastWeek?: number
  qualityStats: QualityStats
  CountUpNumber: React.ComponentType<{ end: number; suffix?: string; decimals?: number }>
  onOpenQualityModal: () => void
  onScrollNext: () => void
  onNavigateToSection?: (section: string) => void
  onOpenSupportEmailsModal?: () => void
  onOpenReleaseFeaturesModal?: () => void
  onOpenCodeFixesModal?: () => void
  bottomContent?: React.ReactNode
  showQualityScore?: boolean
}

function formatGeneratedDate(iso?: string): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (isNaN(d.getTime())) return null
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function formatWeekDate(raw: string, includeYear: boolean): string {
  if (!raw) return raw
  const d = new Date(`${raw}T00:00:00`)
  if (isNaN(d.getTime())) return raw
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: includeYear ? 'numeric' : undefined
  })
}

export const ReportHero: React.FC<ReportHeroProps> = ({
  sectionRef,
  visible,
  sectionVariants,
  theme,
  projectName,
  reportTitle,
  subtitle,
  weekStart,
  weekEnd,
  reportMeta,
  supportEmails,
  newFeatures,
  codeFixes,
  releaseTotal = 0,
  releasePassed = 0,
  supportTicketsTotal = 0,
  supportResolved = 0,
  prodIssuesLastWeek,
  qualityStats,
  CountUpNumber,
  onOpenQualityModal,
  onScrollNext,
  onOpenSupportEmailsModal,
  onOpenReleaseFeaturesModal,
  onOpenCodeFixesModal,
  bottomContent,
  showQualityScore = true,
}) => {
  const generatedLabel = formatGeneratedDate(reportMeta.generatedDate)
  const isDark = theme === 'dark'

  const cardSurface = classicCardClass(theme)

  const qualityGaugeColor =
    qualityStats.score >= 90
      ? isDark ? '#DDF53A' : '#7C8B5C'
      : qualityStats.score >= 75
        ? classicColor('emerald', theme)
        : qualityStats.score >= 60
          ? classicColor('amber', theme)
          : classicColor('rose', theme)

  // Real supporting metrics derived strictly from saved report data
  const releasePassPct = releaseTotal > 0 ? Math.round((releasePassed / releaseTotal) * 100) : null
  const supportResolvedPct = supportTicketsTotal > 0 ? Math.round((supportResolved / supportTicketsTotal) * 100) : null

  const supportSubtitle =
    typeof prodIssuesLastWeek === 'number'
      ? `${prodIssuesLastWeek} prod issues logged · This week`
      : 'Weekly support inbox volume'

  const releaseSubtitle =
    releasePassPct !== null
      ? `${releasePassed} of ${releaseTotal} passed · ${releasePassPct}% pass rate`
      : 'Release features scoped this week'

  const fixSubtitle =
    supportResolvedPct !== null
      ? `${supportResolved} of ${supportTicketsTotal} resolved · ${supportResolvedPct}% complete`
      : 'Support fix validations this week'

  // Dot-matrix indicator for Card 2 (15 dots in 5x3 grid, reflecting real pass rate or feature activity)
  const totalDots = 15
  const activeDotCount =
    releasePassPct !== null
      ? Math.max(1, Math.round((releasePassPct / 100) * totalDots))
      : newFeatures > 0
        ? Math.min(totalDots, Math.max(3, newFeatures))
        : 0

  // 5-step ring indicator for Card 3 (reflecting real fix resolution rate)
  const totalSteps = 5
  const activeStepCount =
    supportResolvedPct !== null
      ? Math.max(1, Math.round((supportResolvedPct / 100) * totalSteps))
      : codeFixes > 0
        ? Math.min(totalSteps, Math.max(1, codeFixes))
        : 0

  return (
    <motion.section
      ref={sectionRef}
      variants={sectionVariants}
      className="flex flex-col gap-9 pt-2 relative w-full"
      style={{ display: visible ? undefined : 'none' }}
    >
      {/* Header Section */}
      <div className="relative z-10 flex flex-col gap-4">
        {/* Soft Modern Fintech Metadata Rail */}
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className={`inline-flex items-stretch flex-wrap w-fit overflow-hidden ${cardSurface}`}
        >
          <div className="flex items-center gap-2.5 px-4 py-2.5">
            <CalendarRange className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#DDF53A]' : 'text-[#111111]'}`} />
            <span className={`text-xs font-medium tracking-wide font-mono ${isDark ? 'text-[#D4D4CE]' : 'text-[#3A3A36]'}`}>
              {formatWeekDate(weekStart, false)} – {formatWeekDate(weekEnd, true)}
            </span>
          </div>

          {reportMeta.status && (
            <>
              <div className={`w-px my-2 ${isDark ? 'bg-white/[0.08]' : 'bg-black/[0.06]'}`} />
              <div className="flex items-center gap-2 px-4 py-2.5">
                <FileCheck2 className={`w-4 h-4 shrink-0 ${reportMeta.status === 'Final' ? (isDark ? 'text-[#DDF53A]' : 'text-[#7C8B5C]') : 'text-[#8C8C84]'}`} />
                <span className={`text-xs font-semibold tracking-wide ${
                  reportMeta.status === 'Final'
                    ? isDark ? 'text-[#DDF53A]' : 'text-[#111111]'
                    : 'text-[#8C8C84]'
                }`}>
                  {reportMeta.status}
                </span>
              </div>
            </>
          )}

          {generatedLabel && (
            <>
              <div className={`w-px my-2 ${isDark ? 'bg-white/[0.08]' : 'bg-black/[0.06]'}`} />
              <div className="flex items-center gap-2 px-4 py-2.5">
                <Clock3 className="w-4 h-4 shrink-0 text-[#8C8C84]" />
                <span className="text-xs font-normal tracking-wide text-[#8C8C84]">
                  {generatedLabel}
                </span>
              </div>
            </>
          )}
        </motion.div>

        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-2.5"
        >
          <div className="inline-flex items-center gap-2 w-fit">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#DDF53A] border border-black/15" />
            <span className={`font-semibold uppercase text-xs tracking-[0.18em] ${isDark ? 'text-[#B5B5AD]' : 'text-[#5C5C56]'}`}>
              {projectName}
            </span>
          </div>
          <h1 className={`font-semibold text-3xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.06] ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
            {reportTitle || 'Weekly Status Report'}
          </h1>
        </motion.div>

        {subtitle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.14 }}
            className={`text-sm sm:text-base font-normal leading-relaxed max-w-4xl px-5 py-3.5 rounded-[20px] border ${
              isDark ? 'text-[#C2C2BA] bg-[#161716] border-white/[0.07]' : 'text-[#4A4A45] bg-white border-black/[0.06] shadow-[0_2px_12px_rgba(17,17,17,0.02)]'
            }`}
          >
            <span className={`text-[11px] font-semibold uppercase tracking-wider mr-2 ${isDark ? 'text-[#DDF53A]' : 'text-[#7C8B5C]'}`}>
              Description
            </span>
            {subtitle}
          </motion.div>
        )}
      </div>

      {/* Main Content: 3 Fintech Reference Hero Cards + Quality Score Card */}
      <div className={`relative z-10 grid gap-5 ${showQualityScore ? 'grid-cols-1 xl:grid-cols-[1fr_300px]' : 'grid-cols-1'}`}>
        {/* Responsive Grid: 1 col mobile, 2 cols tablet, 3 cols desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* ── CARD 1: Support Emails (Featured Muted Blue / Olive / Terracotta Blurred Gradient) ── */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4 }}
            onClick={() => onOpenSupportEmailsModal?.()}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onOpenSupportEmailsModal?.()
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Support Emails: ${supportEmails}`}
            style={{
              background: isDark
                ? 'radial-gradient(circle at 72% 16%, rgba(212,130,98,0.68) 0%, transparent 56%), radial-gradient(circle at 18% 82%, rgba(67,98,125,0.85) 0%, transparent 62%), radial-gradient(circle at 86% 86%, rgba(114,128,88,0.72) 0%, transparent 58%), linear-gradient(135deg, #4B6073 0%, #5F685F 52%, #42596B 100%)'
                : 'radial-gradient(circle at 70% 14%, rgba(218,144,114,0.82) 0%, transparent 58%), radial-gradient(circle at 18% 84%, rgba(78,108,136,0.88) 0%, transparent 62%), radial-gradient(circle at 88% 84%, rgba(124,139,92,0.78) 0%, transparent 60%), linear-gradient(135deg, #6A8092 0%, #86847A 50%, #597285 100%)',
              boxShadow: isDark
                ? '0 14px 36px rgba(0,0,0,0.38)'
                : '0 14px 34px rgba(17,17,17,0.08)',
            }}
            className="relative overflow-hidden rounded-[32px] p-6 sm:p-7 min-h-[240px] flex flex-col justify-between cursor-pointer group border border-white/20 transition-shadow duration-300"
          >
            {/* Top Row: Outlined Circle Icon + White/Dark Circular Action Arrow */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <span
                className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0 backdrop-blur-md transition-transform duration-300 group-hover:scale-105"
                style={{
                  borderColor: 'rgba(255,255,255,0.32)',
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  color: '#FFFFFF',
                }}
              >
                <Mail className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>

              <span
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                style={{
                  backgroundColor: '#FFFFFF',
                  color: '#111111',
                }}
              >
                <ArrowUpRight className="w-[18px] h-[18px]" strokeWidth={2} />
              </span>
            </div>

            {/* Middle Content: Title + Supporting Status */}
            <div className="relative z-10 my-4">
              <h2
                className="text-xl sm:text-[22px] font-semibold tracking-tight leading-snug"
                style={{ color: '#FFFFFF' }}
              >
                Support Emails
              </h2>
              <p
                className="text-xs font-normal mt-1 leading-relaxed"
                style={{ color: 'rgba(255,255,255,0.82)' }}
              >
                {supportSubtitle}
              </p>
            </div>

            {/* Bottom Row: Expressive Numeral + Subtle Lime Highlight Badge */}
            <div className="relative z-10 flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span
                  className="text-5xl font-medium tracking-tight tabular-nums leading-none"
                  style={{ color: '#FFFFFF' }}
                >
                  <CountUpNumber end={supportEmails} />
                </span>
                <span
                  className="text-xs font-medium"
                  style={{ color: 'rgba(255,255,255,0.78)' }}
                >
                  emails
                </span>
              </div>

              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wide"
                style={{
                  backgroundColor: 'rgba(221,245,58,0.92)',
                  color: '#111111',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#111111]" />
                Featured
              </span>
            </div>
          </motion.div>

          {/* ── CARD 2: New Release Features (Clean Off-White / Dark Surface + Lime Accents) ── */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4 }}
            onClick={() => onOpenReleaseFeaturesModal?.()}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onOpenReleaseFeaturesModal?.()
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`New Release Features: ${newFeatures}`}
            className={`relative overflow-hidden rounded-[32px] p-6 sm:p-7 min-h-[240px] flex flex-col justify-between cursor-pointer group border transition-all duration-300 ${
              isDark
                ? 'bg-[#161716]/95 border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.3)] hover:border-[#DDF53A]/35'
                : 'bg-[#FAF9F7]/95 backdrop-blur-md border-black/[0.06] shadow-[0_4px_20px_rgba(17,17,17,0.04)] hover:border-black/[0.14] hover:shadow-[0_12px_30px_rgba(17,17,17,0.07)]'
            }`}
          >
            {/* Top Row: Circular Outlined Icon + Black Circular Arrow Button */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${
                  isDark
                    ? 'border-white/[0.16] bg-white/[0.03] text-[#F5F5F3]'
                    : 'border-black/[0.12] bg-white text-[#111111]'
                }`}
              >
                <Rocket className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>

              <span
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                style={{
                  backgroundColor: isDark ? '#DDF53A' : '#111111',
                  color: isDark ? '#111111' : '#FFFFFF',
                }}
              >
                <ArrowUpRight className="w-[18px] h-[18px]" strokeWidth={2} />
              </span>
            </div>

            {/* Middle Content: Title + Live Release Status */}
            <div className="relative z-10 my-4">
              <h2
                className={`text-xl sm:text-[22px] font-semibold tracking-tight leading-snug ${
                  isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                }`}
              >
                New Release Features
              </h2>
              <p
                className={`text-xs font-normal mt-1 leading-relaxed ${
                  isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'
                }`}
              >
                {releaseSubtitle}
              </p>
            </div>

            {/* Bottom Row: Large Expressive Metric + Minimal Dot-Matrix with Lime Accents */}
            <div className="relative z-10 flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-5xl font-medium tracking-tight tabular-nums leading-none ${
                    isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                  }`}
                >
                  <CountUpNumber end={newFeatures} />
                </span>
                <span className={`text-xs font-medium ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                  features
                </span>
              </div>

              {/* 5x3 minimalist dot grid echoing reference "Inner Flow" card */}
              <div className="grid grid-cols-5 gap-1.5 pb-1" aria-hidden="true">
                {Array.from({ length: totalDots }).map((_, i) => {
                  const isActive = i < activeDotCount
                  const isLimeHighlight = isActive && i >= activeDotCount - 3
                  return (
                    <span
                      key={i}
                      className="w-2 h-2 rounded-full transition-colors"
                      style={{
                        backgroundColor: isLimeHighlight
                          ? '#DDF53A'
                          : isActive
                            ? isDark ? '#F5F5F3' : '#111111'
                            : isDark ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,17,0.12)',
                        border: isLimeHighlight && !isDark ? '1px solid rgba(17,17,17,0.18)' : undefined,
                      }}
                    />
                  )
                })}
              </div>
            </div>
          </motion.div>

          {/* ── CARD 3: Support Fix Testing (Clean Off-White / Dark Surface + Olive & Lime Accents) ── */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4 }}
            onClick={() => onOpenCodeFixesModal?.()}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onOpenCodeFixesModal?.()
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Support Fix Testing: ${codeFixes}`}
            className={`relative overflow-hidden rounded-[32px] p-6 sm:p-7 min-h-[240px] flex flex-col justify-between cursor-pointer group border transition-all duration-300 md:col-span-2 lg:col-span-1 ${
              isDark
                ? 'bg-[#161716]/95 border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.3)] hover:border-[#9EB078]/45'
                : 'bg-[#FAF9F7]/95 backdrop-blur-md border-black/[0.06] shadow-[0_4px_20px_rgba(17,17,17,0.04)] hover:border-black/[0.14] hover:shadow-[0_12px_30px_rgba(17,17,17,0.07)]'
            }`}
          >
            {/* Top Row: Circular Outlined Icon + Black Circular Arrow Button */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${
                  isDark
                    ? 'border-white/[0.16] bg-white/[0.03] text-[#F5F5F3]'
                    : 'border-black/[0.12] bg-white text-[#111111]'
                }`}
              >
                <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>

              <span
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                style={{
                  backgroundColor: isDark ? '#DDF53A' : '#111111',
                  color: isDark ? '#111111' : '#FFFFFF',
                }}
              >
                <ArrowUpRight className="w-[18px] h-[18px]" strokeWidth={2} />
              </span>
            </div>

            {/* Middle Content: Title + Live Fix Testing Status */}
            <div className="relative z-10 my-4">
              <h2
                className={`text-xl sm:text-[22px] font-semibold tracking-tight leading-snug ${
                  isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                }`}
              >
                Support Fix Testing
              </h2>
              <p
                className={`text-xs font-normal mt-1 leading-relaxed ${
                  isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'
                }`}
              >
                {fixSubtitle}
              </p>
            </div>

            {/* Bottom Row: Large Expressive Metric + Olive & Lime Ring Indicator */}
            <div className="relative z-10 flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-5xl font-medium tracking-tight tabular-nums leading-none ${
                    isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                  }`}
                >
                  <CountUpNumber end={codeFixes} />
                </span>
                <span className={`text-xs font-medium ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                  fixes
                </span>
              </div>

              {/* 5-step ring indicator echoing reference "Recovery Today" card with muted olive + lime */}
              <div className="flex items-center gap-1.5 pb-1" aria-hidden="true">
                {Array.from({ length: totalSteps }).map((_, i) => {
                  const isFilled = i < activeStepCount
                  const isLead = isFilled && i === activeStepCount - 1
                  return (
                    <span
                      key={i}
                      className="w-4 h-4 rounded-full transition-all"
                      style={{
                        backgroundColor: isLead
                          ? '#DDF53A'
                          : isFilled
                            ? isDark ? 'rgba(158,176,120,0.45)' : 'rgba(124,139,92,0.35)'
                            : 'transparent',
                        border: isLead
                          ? `2px solid ${isDark ? '#DDF53A' : '#111111'}`
                          : isFilled
                            ? `1.5px solid ${isDark ? '#9EB078' : '#7C8B5C'}`
                            : `1.5px solid ${isDark ? 'rgba(255,255,255,0.18)' : 'rgba(17,17,17,0.16)'}`,
                      }}
                    />
                  )
                })}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Soft Modern Fintech Executive Quality Score Card */}
        {showQualityScore && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.22 }}
            onClick={onOpenQualityModal}
            className={`p-6 rounded-[32px] flex flex-col justify-between relative overflow-hidden cursor-pointer group ${classicCardClass(theme, true)}`}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <span className={`text-[11px] font-medium block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                  Quality Index
                </span>
                <h3 className={`text-base font-semibold tracking-tight ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                  Executive Quality Score
                </h3>
              </div>
              <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                qualityStats.score >= 75
                  ? 'bg-[#DDF53A] text-[#111111]'
                  : isDark ? 'bg-white/[0.08] text-[#D4D4CE]' : 'bg-[#EFEFEA] text-[#3A3A36]'
              }`}>
                {qualityStats.label}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center py-2">
              <ClassicArcGauge
                value={qualityStats.score}
                max={100}
                centerLabel={qualityStats.score}
                centerSublabel="Out of 100"
                color={qualityGaugeColor}
                theme={theme}
                size={172}
                strokeWidth={14}
                animateKey={`hero-gauge-${qualityStats.score}`}
              />
            </div>

            <div
              className={`px-3.5 py-2.5 rounded-2xl text-[11px] leading-snug text-center border mt-2 ${
                isDark ? 'bg-[#1E201E] border-white/[0.06] text-[#B5B5AD]' : 'bg-[#F7F7F5] border-black/[0.05] text-[#5C5C56]'
              }`}
            >
              {qualityStats.desc}
            </div>
          </motion.div>
        )}
      </div>

      {/* Bottom Content */}
      {bottomContent && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28 }}
          className="relative z-10 w-full"
        >
          {bottomContent}
        </motion.div>
      )}

      {/* Scroll Cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="flex justify-center pt-1 relative z-10"
      >
        <button
          type="button"
          onClick={onScrollNext}
          className={`inline-flex items-center gap-2 group cursor-pointer bg-transparent border-0 px-3 py-1.5 rounded-full transition-colors duration-200 ${
            isDark
              ? 'text-[#8C8C84] hover:text-[#F5F5F3] hover:bg-white/[0.04]'
              : 'text-[#7A7A73] hover:text-[#111111] hover:bg-black/[0.04]'
          }`}
          aria-label="Scroll to explore"
        >
          <span className="text-[10px] font-medium tracking-[0.18em] uppercase">
            Scroll to Explore
          </span>
          <motion.span
            animate={{ y: [0, 3, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="inline-flex"
          >
            <ChevronDown className="w-4 h-4" strokeWidth={2} />
          </motion.span>
        </button>
      </motion.div>
    </motion.section>
  )
}
