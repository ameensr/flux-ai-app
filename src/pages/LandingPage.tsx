import React, { useState, lazy, Suspense } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowDown, ArrowUp, Shield, Layers, BarChart3 } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { BRAND } from '@/lib/brand'
import { ROUTES } from '@/lib/routes'
import { useTheme } from '@/context/ThemeContext'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

// Lazy load the heavy 3D globe component
const DottedHorizonGlobe = lazy(() => 
  import('@/components/landing/DottedHorizonGlobe').then(m => ({ default: m.DottedHorizonGlobe }))
)

// Lazy load weather effects
const WeatherEffect = lazy(() => import('@/components/landing/WeatherEffect'))

// Simple placeholder while globe loads
const GlobePlaceholder = () => (
  <div className="w-full h-full" style={{ background: 'linear-gradient(to top, var(--bg), transparent)' }} />
)

const CAPABILITIES = [
  {
    title: 'Release Readiness',
    detail: 'Feature validation & real-time bug gates.',
    icon: Layers,
  },
  {
    title: 'Support Triage',
    detail: 'AI-assisted issue classification & SLA flow.',
    icon: Shield,
  },
  {
    title: 'Executive Reports',
    detail: 'One-click boardroom & client status decks.',
    icon: BarChart3,
  },
] as const

export const LandingPage: React.FC = () => {
  const navigate = useNavigate()
  const { theme } = useTheme()
  const [showCapabilities, setShowCapabilities] = useState(false)
  const isDark = theme === 'dark'
  const prefersReduced = usePrefersReducedMotion()

  // Simplified animation variants for better performance
  const fadeIn = prefersReduced ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 } }

  return (
    <div
      className="relative h-[100dvh] min-h-[680px] w-full overflow-hidden flex flex-col justify-between"
      style={{
        background: isDark
          ? 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(120, 152, 186, 0.14) 0%, #090F18 68%)'
          : 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(120, 152, 186, 0.16) 0%, #F7F9FC 66%)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Live Weather Effects Overlay */}
      <Suspense fallback={null}>
        <WeatherEffect className="z-[5]" />
      </Suspense>
      {/* Minimal Editorial Top Header */}
      <header className="relative z-40 w-full max-w-[1380px] mx-auto px-6 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between shrink-0">
        <div className="flex items-center">
          <Logo size="medium" />
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={() => navigate(ROUTES.login)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all duration-200 border cursor-pointer"
            style={{
              background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)',
              borderColor: isDark ? 'rgba(120,152,186,0.2)' : '#E2E8F0',
              color: 'var(--text-primary)',
            }}
          >
            Sign in
            <ArrowRight className="w-3.5 h-3.5 opacity-70" />
          </button>
        </div>
      </header>

      {/* Main Centered Minimal Hero Stage */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 sm:px-10 text-center max-w-5xl mx-auto w-full pt-4 pb-2">
        <motion.div
          {...fadeIn}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="relative w-full flex flex-col items-center"
        >
          {/* Centered Headline */}
          <div className="max-w-4xl">
            <h1
              className="text-[clamp(2.15rem,5.2vw,4.25rem)] font-semibold tracking-[-0.035em] leading-[1.09]"
              style={{ color: isDark ? '#F1F5F9' : '#0F172A' }}
            >
              The intelligence behind
              <br />
              your{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage: isDark
                    ? 'linear-gradient(135deg, #A9C2DC 0%, #7898BA 100%)'
                    : 'linear-gradient(135deg, #142B4A 0%, #5B82AC 70%, #7898BA 100%)',
                }}
              >
                QA engineering
              </span>
            </h1>
          </div>

          {/* Minimal Concise Supporting Line */}
          <p
            className="mt-5 sm:mt-6 text-xs sm:text-[15px] max-w-lg mx-auto leading-relaxed font-normal"
            style={{ color: 'var(--text-secondary)' }}
          >
            {BRAND.name} transforms messy requirements and notes into refined enterprise QA infrastructure.
          </p>

          {/* Centered Dual Pill Action Buttons */}
          <div className="mt-7 sm:mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(ROUTES.login)}
              className="inline-flex items-center justify-center gap-2 px-7 h-11 sm:h-12 rounded-full text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              style={{
                background: isDark ? '#7898BA' : '#142B4A',
                color: isDark ? '#09111C' : '#FFFFFF',
                boxShadow: isDark
                  ? '0 10px 26px -6px rgba(120, 152, 186, 0.45)'
                  : '0 10px 26px -6px rgba(20, 43, 74, 0.36)',
              }}
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowCapabilities(v => !v)}
              className="inline-flex items-center justify-center gap-2 px-6 h-11 sm:h-12 rounded-full text-[13px] font-medium tracking-tight border transition-all duration-200 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              style={{
                background: isDark ? 'rgba(16, 26, 40, 0.72)' : 'rgba(255, 255, 255, 0.85)',
                borderColor: isDark ? 'rgba(120, 152, 186, 0.28)' : '#D8E0EA',
                color: 'var(--text-primary)',
              }}
            >
              <span>{showCapabilities ? 'Hide capabilities' : 'Explore workspace'}</span>
              {showCapabilities ? (
                <ArrowUp className="w-3.5 h-3.5 opacity-70" />
              ) : (
                <ArrowDown className="w-3.5 h-3.5 opacity-70" />
              )}
            </button>
          </div>

          {/* Signature Minimal Vertical Guide Stem OR Compact Capability Strip */}
          <AnimatePresence mode="wait">
            {showCapabilities ? (
              <motion.div
                key="capabilities"
                initial={prefersReduced ? {} : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? {} : { opacity: 0, y: 4 }}
                transition={{ duration: 0.2 }}
                className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-2xl w-full text-left"
              >
                {CAPABILITIES.map(cap => {
                  const Icon = cap.icon
                  return (
                    <button
                      key={cap.title}
                      type="button"
                      onClick={() => navigate(ROUTES.login)}
                      className="group p-3.5 rounded-2xl border backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                      style={{
                        background: isDark ? 'rgba(16, 26, 40, 0.78)' : 'rgba(255, 255, 255, 0.88)',
                        borderColor: isDark ? 'rgba(120, 152, 186, 0.2)' : '#E5EAF0',
                      }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            background: isDark ? 'rgba(120,152,186,0.16)' : '#EEF3F8',
                            color: isDark ? '#9BB8D6' : '#142B4A',
                          }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                          {cap.title}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                        {cap.detail}
                      </p>
                    </button>
                  )
                })}
              </motion.div>
            ) : (
              <div
                className="mt-7 sm:mt-8 flex flex-col items-center"
                aria-hidden="true"
              >
                <span
                  className="block w-px h-8 sm:h-10"
                  style={{
                    background: isDark
                      ? 'linear-gradient(to bottom, rgba(120,152,186,0.45), rgba(120,152,186,0.05))'
                      : 'linear-gradient(to bottom, rgba(20,43,74,0.28), rgba(20,43,74,0.04))',
                  }}
                />
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>

      {/* Bottom Interactive 3D Geodesic Dot Horizon - Lazy loaded */}
      <div className="relative z-10 w-full shrink-0 mt-auto">
        <Suspense fallback={<GlobePlaceholder />}>
          <DottedHorizonGlobe className="h-[220px] sm:h-[275px] md:h-[315px]" />
        </Suspense>

        {/* Subtle minimalist footer trust bar */}
        <footer className="absolute bottom-3 sm:bottom-4 inset-x-0 px-6 sm:px-10 flex items-center justify-between max-w-[1380px] mx-auto text-[10px] font-medium tracking-[0.14em] uppercase pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
        >
          <span className="hidden sm:inline-flex items-center gap-3">
            <span>Secure by default</span>
            <span aria-hidden="true">·</span>
            <span>Multi-model sync</span>
            <span aria-hidden="true">·</span>
            <span>Sub-second latency</span>
          </span>
          <span className="mx-auto sm:mx-0">{BRAND.copyright}</span>
        </footer>
      </div>
    </div>
  )
}
