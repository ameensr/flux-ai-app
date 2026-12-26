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
      {/* Header Section — Classic Executive Masthead */}
      <div
        className={`relative z-10 flex flex-col gap-5 pb-6 border-b ${
          isDark ? 'border-white/[0.08]' : 'border-black/[0.08]'
        }`}
      >
        {/* Top Masthead Bar: Project Eyebrow (Left) + Status & Timestamp Ledger (Right) */}
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5"
        >
          <div className="inline-flex items-center gap-2.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[#DDF53A] border border-black/20 shrink-0" />
            <span
              className={`font-semibold uppercase text-[11px] tracking-[0.2em] ${
                isDark ? 'text-[#C2C2BA]' : 'text-[#52524C]'
              }`}
            >
              {projectName}
            </span>
          </div>

          {(reportMeta.status || generatedLabel) && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {reportMeta.status && (
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border ${
                    reportMeta.status === 'Final'
                      ? isDark
                        ? 'border-[#DDF53A]/30 bg-[#DDF53A]/10 text-[#DDF53A]'
                        : 'border-black/[0.10] bg-[#FAF9F7] text-[#111111]'
                      : isDark
                        ? 'border-white/[0.10] bg-white/[0.04] text-[#A8A8A0]'
                        : 'border-black/[0.08] bg-white/70 text-[#6B6B64]'
                  }`}
                >
                  <FileCheck2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      reportMeta.status === 'Final'
                        ? isDark
                          ? 'text-[#DDF53A]'
                          : 'text-[#6E7F4F]'
                        : 'text-[#8C8C84]'
                    }`}
                  />
                  <span className="font-semibold tracking-wide">{reportMeta.status}</span>
                </div>
              )}

              {reportMeta.status && generatedLabel && (
                <span
                  aria-hidden="true"
                  className={`h-3.5 w-px ${isDark ? 'bg-white/[0.12]' : 'bg-black/[0.12]'}`}
                />
              )}

              {generatedLabel && (
                <div className="inline-flex items-center gap-1.5">
                  <Clock3 className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#8C8C84]' : 'text-[#73736B]'}`} />
                  <span
                    className={`font-normal tracking-wide tabular-nums ${
                      isDark ? 'text-[#9A9A92]' : 'text-[#6B6B64]'
                    }`}
                  >
                    {generatedLabel}
                  </span>
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* Primary Title & Classic Reporting Period Ledger */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 lg:gap-8"
        >
          <div className="flex flex-col gap-3 min-w-0">
            <h1
              className={`font-semibold text-3xl sm:text-4xl lg:text-[46px] tracking-[-0.025em] leading-[1.08] ${
                isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
              }`}
            >
              {reportTitle || 'Weekly Status Report'}
            </h1>

            {subtitle && (
              <p
                className={`text-sm sm:text-[15px] font-normal leading-relaxed max-w-3xl pl-3.5 border-l-2 ${
                  isDark
                    ? 'border-[#DDF53A]/60 text-[#B8B8B0]'
                    : 'border-[#7C8B5C]/65 text-[#4E4E48]'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold uppercase tracking-[0.16em] mr-2 ${
                    isDark ? 'text-[#DDF53A]' : 'text-[#6E7F4F]'
                  }`}
                >
                  Summary
                </span>
                {subtitle}
              </p>
            )}
          </div>

          {/* Right-Aligned Structured Reporting Period Block */}
          <div
            className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl border w-fit shrink-0 ${
              isDark
                ? 'bg-[#161716] border-white/[0.09]'
                : 'bg-[#FAF9F7] border-black/[0.08]'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                isDark
                  ? 'border-white/[0.10] bg-white/[0.03] text-[#DDF53A]'
                  : 'border-black/[0.08] bg-white text-[#111111]'
              }`}
            >
              <CalendarRange className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="flex flex-col leading-tight">
              <span
                className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                  isDark ? 'text-[#8C8C84]' : 'text-[#73736B]'
                }`}
              >
                Reporting Period
              </span>
              <span
                className={`text-xs sm:text-[13px] font-medium tracking-wide font-mono tabular-nums mt-0.5 ${
                  isDark ? 'text-[#ECECE6]' : 'text-[#1E1E1B]'
                }`}
              >
                {formatWeekDate(weekStart, false)} – {formatWeekDate(weekEnd, true)}
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Main Content: 3 Fintech Reference Hero Cards + Quality Score Card */}
      <div className={`relative z-10 grid gap-5 ${showQualityScore ? 'grid-cols-1 xl:grid-cols-[1fr_300px]' : 'grid-cols-1'}`}>
        {/* Responsive Grid: 1 col mobile, 2 cols tablet, 3 cols desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* ── CARD 1: Support Emails (Luxury Obsidian-Champagne Silk & Animated Aurora) ── */}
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
                ? 'radial-gradient(ellipse 85% 65% at 88% 8%, rgba(229,197,138,0.26) 0%, transparent 56%), radial-gradient(ellipse 70% 60% at 14% 92%, rgba(56,92,98,0.44) 0%, transparent 60%), radial-gradient(ellipse 55% 50% at 62% 78%, rgba(221,245,58,0.14) 0%, transparent 62%), linear-gradient(140deg, #101316 0%, #171B1E 48%, #0C0E11 100%)'
                : 'radial-gradient(ellipse 85% 65% at 88% 8%, rgba(235,202,142,0.38) 0%, transparent 55%), radial-gradient(ellipse 75% 65% at 12% 90%, rgba(62,102,108,0.52) 0%, transparent 62%), radial-gradient(ellipse 55% 50% at 64% 80%, rgba(221,245,58,0.16) 0%, transparent 60%), linear-gradient(140deg, #181C20 0%, #23272A 46%, #14181B 100%)',
              boxShadow: isDark
                ? '0 18px 42px rgba(0,0,0,0.48), inset 0 1px 0 rgba(246,227,186,0.22), inset 0 -1px 0 rgba(221,245,58,0.10)'
                : '0 20px 44px rgba(17,17,17,0.16), 0 4px 14px rgba(17,17,17,0.08), inset 0 1px 0 rgba(255,244,218,0.28), inset 0 -1px 0 rgba(221,245,58,0.12)',
              borderColor: isDark ? 'rgba(235,205,150,0.18)' : 'rgba(246,228,188,0.24)',
            }}
            className="relative overflow-hidden rounded-[32px] p-6 sm:p-7 min-h-[240px] flex flex-col justify-between cursor-pointer group border transition-all duration-500"
          >
            {/* Animated Flowing Silk Caustic & Champagne Aurora Orb */}
            <motion.div
              aria-hidden="true"
              animate={{
                rotate: [0, 360],
                scale: [1, 1.12, 0.96, 1],
                x: [0, -14, 10, 0],
                y: [0, 12, -8, 0],
              }}
              transition={{
                rotate: { duration: 22, repeat: Infinity, ease: 'linear' },
                scale: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
                x: { duration: 11, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 13, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full opacity-60 blur-3xl"
              style={{
                background:
                  'conic-gradient(from 210deg at 50% 50%, rgba(236,204,146,0.46) 0deg, rgba(221,245,58,0.20) 95deg, rgba(84,126,128,0.32) 210deg, rgba(236,204,146,0.46) 360deg)',
              }}
            />

            {/* Secondary Drifting Slate-Emerald Depth Aura (Bottom-Left) */}
            <motion.div
              aria-hidden="true"
              animate={{
                scale: [1, 1.16, 1],
                opacity: [0.35, 0.58, 0.35],
              }}
              transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(72,118,122,0.42) 0%, rgba(221,245,58,0.10) 55%, transparent 75%)',
              }}
            />

            {/* Sweeping Satin Specular Shimmer */}
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-120%', '135%'] }}
              transition={{ duration: 4.8, repeat: Infinity, repeatDelay: 2.2, ease: [0.4, 0, 0.2, 1] }}
              className="pointer-events-none absolute inset-y-0 -left-1/3 w-2/3"
              style={{
                background:
                  'linear-gradient(112deg, transparent 20%, rgba(255,244,218,0.09) 48%, rgba(221,245,58,0.06) 53%, transparent 76%)',
              }}
            />

            {/* Slowly Rotating Luxury Guilloche Arcs & Soft Signal Ripples */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 240"
              fill="none"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.17]"
              preserveAspectRatio="xMaxYMin slice"
            >
              <motion.g
                style={{ transformOrigin: '290px 24px' }}
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 54, repeat: Infinity, ease: 'linear' }}
              >
                <circle cx="290" cy="24" r="112" stroke="url(#luxury-arc-1)" strokeWidth="0.9" />
                <circle cx="290" cy="24" r="154" stroke="url(#luxury-arc-1)" strokeWidth="0.75" strokeDasharray="3 5" />
                <circle cx="290" cy="24" r="198" stroke="url(#luxury-arc-2)" strokeWidth="0.65" strokeDasharray="6 8" />
                <circle cx="178" cy="24" r="2.2" fill="#E2F84D" fillOpacity="0.85" />
                <circle cx="290" cy="178" r="1.8" fill="#F3DCAA" fillOpacity="0.85" />
              </motion.g>
              <defs>
                <linearGradient id="luxury-arc-1" x1="140" y1="0" x2="310" y2="210" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#F3DCAA" stopOpacity="0.85" />
                  <stop offset="0.55" stopColor="#DDF53A" stopOpacity="0.35" />
                  <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="luxury-arc-2" x1="100" y1="20" x2="300" y2="230" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#F3DCAA" stopOpacity="0.55" />
                  <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>

            {/* Top Row: Frosted Champagne-Ringed Mail Badge (with ambient pulse) + Ivory Action Pill */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="relative inline-flex items-center justify-center">
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.38], opacity: [0.45, 0] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: 'easeOut' }}
                  className="pointer-events-none absolute inset-0 rounded-full border"
                  style={{ borderColor: 'rgba(221,245,58,0.45)' }}
                />
                <motion.span
                  animate={{ y: [0, -1.5, 0] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0 backdrop-blur-md transition-transform duration-300 group-hover:scale-105"
                  style={{
                    borderColor: 'rgba(245,224,180,0.34)',
                    background: 'linear-gradient(145deg, rgba(255,248,232,0.14) 0%, rgba(255,255,255,0.04) 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,246,224,0.22)',
                    color: '#FAF6ED',
                  }}
                >
                  <Mail className="w-[18px] h-[18px]" strokeWidth={1.75} />
                </motion.span>
              </div>

              <span
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-105 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                style={{
                  background: 'linear-gradient(145deg, #FFFFFF 0%, #F3EFE4 100%)',
                  boxShadow: '0 6px 18px rgba(0,0,0,0.28), inset 0 1px 0 #FFFFFF',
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
                style={{ color: '#FAF8F3' }}
              >
                Support Emails
              </h2>
              <p
                className="text-xs font-normal mt-1 leading-relaxed"
                style={{ color: 'rgba(240,236,226,0.74)' }}
              >
                {supportSubtitle}
              </p>
            </div>

            {/* Bottom Row: Expressive Numeral + Animated Pulse Equalizer & Champagne-Lime Featured Seal */}
            <div className="relative z-10 flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span
                  className="text-5xl font-medium tracking-tight tabular-nums leading-none"
                  style={{ color: '#FAF8F3' }}
                >
                  <CountUpNumber end={supportEmails} />
                </span>
                <span
                  className="text-xs font-medium"
                  style={{ color: 'rgba(240,236,226,0.70)' }}
                >
                  emails
                </span>
              </div>

              <div className="flex flex-col items-end gap-2">
                {/* Subtle animated inbox signal bars */}
                <div className="flex items-end gap-1 h-4 pr-1" aria-hidden="true">
                  {[
                    { min: 4, max: 11, dur: 1.5, delay: 0 },
                    { min: 7, max: 15, dur: 1.8, delay: 0.2 },
                    { min: 5, max: 13, dur: 1.4, delay: 0.45 },
                    { min: 8, max: 16, dur: 1.9, delay: 0.15 },
                    { min: 5, max: 10, dur: 1.6, delay: 0.35 },
                  ].map((bar, idx) => (
                    <motion.span
                      key={idx}
                      animate={{ height: [bar.min, bar.max, bar.min] }}
                      transition={{
                        duration: bar.dur,
                        delay: bar.delay,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="w-[2.5px] rounded-full"
                      style={{
                        background: idx === 3
                          ? 'rgba(221,245,58,0.85)'
                          : 'rgba(243,220,170,0.48)',
                      }}
                    />
                  ))}
                </div>

                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold tracking-wide"
                  style={{
                    background: 'linear-gradient(135deg, #E2F84D 0%, #CFE834 100%)',
                    boxShadow: '0 4px 14px rgba(221,245,58,0.25), inset 0 1px 0 rgba(255,255,255,0.45)',
                    color: '#111111',
                  }}
                >
                  <motion.span
                    animate={{ scale: [1, 1.35, 1], opacity: [1, 0.5, 1] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-1.5 h-1.5 rounded-full bg-[#111111]"
                  />
                  Featured
                </span>
              </div>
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
