import React, { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { motion } from 'framer-motion'
import { GlassCard } from '@/components/ui/GlassCard'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { usePermissions } from '@/hooks/usePermissions'
import { ROUTES } from '@/lib/routes'
import {
  Bug, FileText, PenTool, ArrowUpRight, Zap, Lock,
  Clock, Calendar, Sparkles, Hammer,
} from 'lucide-react'

// ── Brand ────────────────────────────────────────────────────────────────────
import { BRAND } from '@/lib/brand'
import { Logo } from '@/components/ui/Logo'
import { AnnouncementsWidget } from '@/modules/Announcements/AnnouncementsWidget'
import { ProjectPulseWidget } from '@/modules/ProjectPulse/ProjectPulseWidget'

// ── Motivational lines (rotates daily) ────────────────────────────────────────
const MOTIV_LINES = [
  'Build quality. Ship confidence.',
  'Every bug found is a user saved.',
  'Precision today, excellence tomorrow.',
  'Let AI handle the grind. You focus on craft.',
  'Test smarter. Release bolder.',
  'Quality is not an act — it\'s a habit.',
  'One test case closer to perfection.',
]

// ── Date & Time Widget ────────────────────────────────────────────────────────
const DateTimeWidget = () => {
  const [now, setNow] = useState(new Date())
  const [motivIndex] = useState(() => Math.floor(Date.now() / 86400000) % MOTIV_LINES.length)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])

  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })
  const date = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.18, duration: 0.45 }}
      className="glass-panel rounded-[24px] px-5 sm:px-6 py-4 flex flex-col items-end gap-2 min-w-[220px] relative overflow-hidden"
    >
      <div
        className="absolute inset-x-0 top-0 h-[1px] pointer-events-none"
        style={{ background: 'linear-gradient(90deg, transparent, var(--glass-highlight), transparent)' }}
      />
      <div
        className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-full"
        style={{ background: 'linear-gradient(180deg, #142B4A, #7898BA)' }}
      />

      <div className="flex items-center gap-2">
        <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
        <span className="text-xl sm:text-2xl font-bold text-text-primary tabular-nums tracking-tight">
          {time}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Calendar className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
        <span className="text-[11px] sm:text-xs text-text-muted whitespace-nowrap">
          {date}
        </span>
      </div>

      <div className="flex items-center gap-1.5 mt-0.5 pt-2 w-full justify-end" style={{ borderTop: '1px solid var(--divider)' }}>
        <Sparkles className="w-3 h-3 shrink-0" style={{ color: '#7898BA' }} />
        <span className="text-[10px] sm:text-[11px] italic text-text-secondary leading-tight truncate max-w-[210px]">
          {MOTIV_LINES[motivIndex]}
        </span>
      </div>
    </motion.div>
  )
}

// ── Something is building Section ─────────────────────────────────────────────
const SomethingBuildingSection = () => {
  return (
    <GlassCard
      hoverEffect={false}
      className="p-8 sm:p-10 flex flex-col items-center justify-center text-center relative overflow-hidden min-h-[260px] h-full"
    >
      <div
        className="absolute w-72 h-72 rounded-full blur-3xl pointer-events-none opacity-25 -top-16 -left-16"
        style={{ background: 'radial-gradient(circle, rgba(120, 152, 186, 0.35) 0%, transparent 70%)' }}
      />
      <div
        className="absolute w-64 h-64 rounded-full blur-3xl pointer-events-none opacity-20 -bottom-16 -right-16"
        style={{ background: 'radial-gradient(circle, rgba(20, 43, 74, 0.25) 0%, transparent 70%)' }}
      />

      <div className="relative mb-5 flex items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.14, 0.3] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute w-16 h-16 rounded-full bg-[#7898BA]/20 blur-md pointer-events-none"
        />

        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="relative w-14 h-14 rounded-2xl border border-border shadow-sm flex items-center justify-center"
          style={{ background: 'var(--surface)' }}
        >
          <div className="relative flex items-center justify-center">
            <motion.div
              animate={{ rotate: [-6, 6, -6] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Hammer className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            </motion.div>

            <motion.div
              animate={{ scale: [0.85, 1.2, 0.85], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-2.5 -right-2.5"
              style={{ color: '#7898BA' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </motion.div>
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3"
        style={{
          background: 'rgba(120, 152, 186, 0.12)',
          border: '1px solid rgba(120, 152, 186, 0.28)',
          color: 'var(--accent)',
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: '#7898BA' }} />
        In Development
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="text-lg sm:text-xl font-bold tracking-tight text-text-primary mb-1.5"
      >
        Something is building
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-xs sm:text-sm text-text-muted max-w-sm leading-relaxed"
      >
        Exciting new QA intelligence and productivity features are on the way.
      </motion.p>
    </GlassCard>
  )
}

// ── Module cards ──────────────────────────────────────────────────────────────
const modules = [
  {
    id: 'bug-refiner',
    title: 'AI Bug Refiner',
    description: 'Transform messy QA notes into professional, JIRA-ready bug reports in seconds.',
    icon: Bug,
    badge: 'Precision QA',
  },
  {
    id: 'test-generator',
    title: 'Test Cases',
    description: 'Generate comprehensive test suites with edge cases, risks, and automation scripts.',
    icon: FileText,
    badge: 'Coverage Suite',
  },
  {
    id: 'writing-assistant',
    title: 'Writing Assistant',
    description: 'Elevate your QA communication. Professional rewrites, summaries, and meeting notes.',
    icon: PenTool,
    badge: 'Refined Tone',
  },
]

const MODULE_ROUTES: Record<string, string> = {
  'bug-refiner': ROUTES.bugRefiner,
  'test-generator': ROUTES.testGenerator,
  'writing-assistant': ROUTES.writingAssistant,
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const Dashboard = () => {
  const navigate = useNavigate()
  const { profile, user } = useAppStore()
  const { canView, can } = usePermissions()
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'there'
  const canViewQuickDetails = can('dashboard', 'can_view_quick_details')

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="py-4 sm:py-6"
    >
      {/* Header */}
      <header className="mb-6 sm:mb-8">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-wrap items-center gap-3 mb-3"
        >
          <Logo size="small" animate={false} />
          <div
            className="px-3.5 py-1.5 rounded-full flex items-center gap-2 backdrop-blur-md"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <span className="w-2 h-2 rounded-full bg-[#2F7A5D] dark:bg-[#4EAD87] animate-pulse" />
            <span className="text-[11px] font-semibold tracking-wide text-text-secondary">
              System Operational
            </span>
          </div>
        </motion.div>

        <div className="flex flex-col gap-5 sm:gap-6 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="text-[clamp(1.85rem,4.5vw,2.85rem)] font-bold text-text-primary mb-1.5 leading-tight tracking-tight break-words">
              Welcome back,{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(135deg, var(--text-primary) 0%, #7898BA 100%)',
                }}
              >
                {displayName}
              </span>
            </h1>
            <p className="text-sm sm:text-base text-text-secondary max-w-xl leading-relaxed">
              Your {BRAND.name} command center is ready. What would you like to build today?
            </p>
          </div>

          <div className="flex gap-3 sm:gap-4 shrink-0">
            <DateTimeWidget />
          </div>
        </div>
      </header>

      {/* Top Showcase: Project Pulse / Fallback + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 sm:gap-6 mb-8 sm:mb-10 items-stretch">
        {canViewQuickDetails ? <ProjectPulseWidget /> : <SomethingBuildingSection />}
        <AnnouncementsWidget />
      </div>

      {/* Core AI Modules (NexoraPay-inspired Action Cards) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center"
              style={{
                background: 'rgba(120, 152, 186, 0.14)',
                border: '1px solid rgba(120, 152, 186, 0.28)',
              }}
            >
              <Zap className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            </div>
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-text-primary">
              AI Launch Modules
            </h2>
          </div>
          <span className="text-[11px] text-text-muted">Instant launch QA copilot tools</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          {modules.map((module, index) => {
            const accessible = canView(module.id)
            return (
              <motion.div
                key={module.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.07 }}
              >
                <GlassCard
                  onClick={() => accessible && navigate(MODULE_ROUTES[module.id])}
                  className={cn(
                    'p-5 sm:p-6 h-full group flex flex-col justify-between transition-all duration-300 relative overflow-hidden',
                    accessible
                      ? 'cursor-pointer hover:-translate-y-1 hover:shadow-lg hover:border-[#7898BA]/45'
                      : 'cursor-not-allowed opacity-60'
                  )}
                >
                  {/* Subtle metallic silver-blue corner gradient reflection */}
                  <div
                    className={cn(
                      'absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-0 transition-opacity duration-500 pointer-events-none',
                      accessible && 'group-hover:opacity-100',
                    )}
                    style={{
                      background: 'radial-gradient(circle, rgba(120, 152, 186, 0.24) 0%, transparent 70%)',
                    }}
                  />

                  <div>
                    {/* Top Row: Circular Icon + Circular Navy Arrow Button */}
                    <div className="flex items-center justify-between gap-3 mb-5 relative z-10">
                      <div
                        className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 border"
                        style={{
                          backgroundColor: 'var(--surface-secondary)',
                          borderColor: 'var(--border)',
                          color: accessible ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        {accessible
                          ? <module.icon className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" />
                          : <Lock className="w-4 h-4" />}
                      </div>

                      <div
                        className={cn(
                          'w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300',
                          accessible
                            ? 'bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-[0_6px_16px_rgba(20,43,74,0.22)] group-hover:scale-105'
                            : 'bg-surface-secondary text-text-muted border border-border'
                        )}
                      >
                        {accessible
                          ? <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          : <Lock className="w-3.5 h-3.5" />}
                      </div>
                    </div>

                    {/* Title & Description */}
                    <div className="relative z-10">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--surface-secondary)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {module.badge}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-text-primary mb-1.5 leading-snug tracking-tight">
                        {module.title}
                      </h3>
                      <p className="text-text-secondary text-xs sm:text-[13px] leading-relaxed line-clamp-2">
                        {module.description}
                      </p>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            )
          })}
        </div>
      </section>
    </motion.div>
  )
}
