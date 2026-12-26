// src/components/LazyPanda/PandaIdleNotification.tsx
// Sleeping Panda idle notification — Creative Cinematic glass card (bottom-right).

import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Moon } from 'lucide-react'
import { PandaSVG } from './PandaSVG'
import { useTheme } from '@/context/ThemeContext'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useIdleDetection } from '@/hooks/useIdleDetection'
import { useAppStore } from '@/store/useAppStore'
import { formatPandaIdleMessage, getPandaIdleConfig } from '@/lib/pandaIdleConfig'
import { usePandaConfigStore } from './pandaConfig'
import { usePandaEnabled } from './useLazyPanda'

export interface PandaIdleNotificationProps {
  className?: string
}

// Floating dream star positions (relative to the panda)
const DREAM_STARS = [
  { x: -18, y: -10, size: 3.5, delay: 0, dur: 2.8 },
  { x: 12, y: -22, size: 2.5, delay: 0.6, dur: 3.2 },
  { x: -28, y: 14, size: 2, delay: 1.1, dur: 2.5 },
  { x: 26, y: 4, size: 3, delay: 0.3, dur: 3.6 },
  { x: 4, y: -30, size: 2, delay: 1.7, dur: 2.9 },
]

export const PandaIdleNotification: React.FC<PandaIdleNotificationProps> = () => {
  const envConfig = getPandaIdleConfig()
  const { isDark } = useTheme()
  const prefersReducedMotion = usePrefersReducedMotion()
  const isAuthenticated = useAppStore(s => s.isAuthenticated)
  const [userEnabled] = usePandaEnabled()
  const globalConfig = usePandaConfigStore(s => s.config)
  const profile = useAppStore(s => s.profile)
  const user = useAppStore(s => s.user)

  const isDetectionActive =
    envConfig.enabled &&
    isAuthenticated &&
    globalConfig.enabled &&
    globalConfig.features?.idleSleep !== false &&
    userEnabled

  const { isIdle, message, enabled, resetIdle } = useIdleDetection({
    enabled: isDetectionActive,
  })

  const resolvedName =
    profile?.full_name?.trim() ||
    (user?.user_metadata as Record<string, unknown> | undefined)?.full_name?.toString().trim() ||
    (user?.user_metadata as Record<string, unknown> | undefined)?.name?.toString().trim() ||
    user?.email?.split('@')[0]?.trim() ||
    null

  const displayMessage = React.useMemo(
    () => formatPandaIdleMessage(message, resolvedName),
    [message, resolvedName]
  )

  if (
    !envConfig.enabled ||
    !isAuthenticated ||
    !enabled ||
    !globalConfig.enabled ||
    globalConfig.features?.idleSleep === false ||
    !userEnabled
  ) {
    return null
  }

  const positionClass = 'bottom-24 right-6 sm:right-8'
  const surfaceBg = isDark ? 'rgba(16, 26, 40, 0.92)' : 'rgba(255, 255, 255, 0.94)'
  const surfaceBorder = isDark ? 'rgba(120, 152, 186, 0.22)' : 'rgba(229, 234, 240, 0.95)'

  return (
    <AnimatePresence>
      {isIdle && (
        <React.Fragment key="panda-idle-container">
          {/* ── Creative Cinematic frosted atmospheric backdrop ── */}
          <motion.div
            key="panda-idle-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={prefersReducedMotion ? { duration: 0.15 } : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[99999] cursor-pointer select-none"
            style={{
              backdropFilter: 'grayscale(45%) blur(3px)',
              WebkitBackdropFilter: 'grayscale(45%) blur(3px)',
              background: isDark
                ? 'radial-gradient(ellipse at center, rgba(9,15,24,0.28) 0%, rgba(4,9,17,0.62) 100%)'
                : 'radial-gradient(ellipse at center, rgba(242,245,248,0.34) 0%, rgba(20,43,74,0.20) 100%)',
            }}
            onClick={resetIdle}
            aria-hidden="true"
          />

          {/* ── Main floating card + Panda mascot ── */}
          <motion.div
            key="panda-idle-card"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.94 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.95 }}
            transition={prefersReducedMotion ? { duration: 0.2 } : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed ${positionClass} z-[100000] flex flex-col items-center select-none pointer-events-auto`}
            role="status"
            aria-live="polite"
          >
            {/* ── Floating silver-blue dream stars ── */}
            {!prefersReducedMotion && DREAM_STARS.map((star, i) => (
              <motion.div
                key={i}
                className="absolute pointer-events-none rounded-full"
                style={{
                  width: star.size,
                  height: star.size,
                  left: `calc(50% + ${star.x}px)`,
                  top: `calc(0px + ${star.y}px)`,
                  background: isDark
                    ? 'radial-gradient(circle, #DCE9F7 0%, #7898BA 65%, transparent 100%)'
                    : 'radial-gradient(circle, #7898BA 0%, #142B4A 70%, transparent 100%)',
                  boxShadow: isDark
                    ? `0 0 ${star.size * 2.2}px ${star.size}px rgba(120,152,186,0.55)`
                    : `0 0 ${star.size * 1.8}px ${star.size * 0.6}px rgba(20,43,74,0.22)`,
                }}
                animate={{
                  opacity: [0, 0.9, 0],
                  scale: [0.45, 1.15, 0.45],
                  y: [0, -8, 0],
                }}
                transition={{
                  duration: star.dur,
                  repeat: Infinity,
                  delay: star.delay,
                  ease: 'easeInOut',
                }}
              />
            ))}

            {/* ── Frosted glass moon badge ── */}
            <motion.div
              className="absolute z-20 flex items-center justify-center w-7 h-7 rounded-full backdrop-blur-md"
              style={{
                top: -4,
                right: -6,
                background: isDark ? 'rgba(21, 34, 52, 0.9)' : 'rgba(255, 255, 255, 0.94)',
                border: `1px solid ${surfaceBorder}`,
                boxShadow: isDark
                  ? '0 6px 16px rgba(0,0,0,0.45), 0 0 12px rgba(120,152,186,0.22)'
                  : '0 6px 16px rgba(20,43,74,0.12)',
              }}
              animate={prefersReducedMotion ? undefined : { y: [-1, 2, -1] }}
              transition={prefersReducedMotion ? undefined : { duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Moon
                className="w-3.5 h-3.5"
                style={{
                  color: isDark ? '#9EB8D4' : '#142B4A',
                  fill: isDark ? 'rgba(120,152,186,0.28)' : 'rgba(20,43,74,0.12)',
                }}
              />
            </motion.div>

            {/* ── Lazy Panda with soft slate-blue sleep aura ── */}
            <div className="relative flex items-center justify-center -mb-2.5 z-10">
              {!prefersReducedMotion && (
                <motion.div
                  className="absolute rounded-full pointer-events-none"
                  style={{
                    width: 90,
                    height: 90,
                    background: isDark
                      ? 'radial-gradient(circle, rgba(120,152,186,0.22) 0%, rgba(20,43,74,0.12) 60%, transparent 100%)'
                      : 'radial-gradient(circle, rgba(120,152,186,0.24) 0%, rgba(20,43,74,0.06) 60%, transparent 100%)',
                  }}
                  animate={{ scale: [1, 1.16, 1], opacity: [0.55, 0.95, 0.55] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}

              {/* Soft cushion mist under paws */}
              <div
                className="absolute bottom-1 w-20 h-4 rounded-full blur-sm opacity-45 pointer-events-none"
                style={{
                  background: isDark
                    ? 'radial-gradient(ellipse, rgba(120,152,186,0.5) 0%, rgba(20,43,74,0.25) 60%, transparent 100%)'
                    : 'radial-gradient(ellipse, rgba(20,43,74,0.22) 0%, rgba(120,152,186,0.16) 60%, transparent 100%)',
                }}
              />

              <div
                className="w-20 h-20 sm:w-24 sm:h-24 cursor-pointer filter drop-shadow-md"
                onClick={resetIdle}
                title="Click Panda to wake up"
              >
                <PandaSVG
                  state="SLEEPING"
                  eyeOffset={{ x: 0, y: 0 }}
                  headRotation={-5}
                  isBlinking={false}
                  size={90}
                  reducedMotion={prefersReducedMotion}
                />
              </div>
            </div>

            {/* ── Creative Cinematic compact glass speech card ── */}
            <div
              className="rounded-2xl px-5 py-3.5 pr-8 relative max-w-[300px] sm:max-w-[330px] text-center backdrop-blur-2xl"
              style={{
                background: surfaceBg,
                border: `1px solid ${surfaceBorder}`,
                boxShadow: isDark
                  ? '0 20px 44px -10px rgba(0,0,0,0.62), 0 0 22px rgba(120,152,186,0.10)'
                  : '0 16px 36px -10px rgba(20,43,74,0.14), 0 4px 12px rgba(20,43,74,0.05)',
              }}
            >
              {/* Top specular edge highlight */}
              <div
                className="pointer-events-none absolute inset-x-5 top-0 h-[1px]"
                style={{
                  background: isDark
                    ? 'linear-gradient(90deg, transparent, rgba(158,184,212,0.35), transparent)'
                    : 'linear-gradient(90deg, transparent, rgba(20,43,74,0.14), transparent)',
                }}
              />

              {/* Bubble pointer tail pointing up toward Panda */}
              <div
                className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45"
                style={{
                  background: surfaceBg,
                  borderLeft: `1px solid ${surfaceBorder}`,
                  borderTop: `1px solid ${surfaceBorder}`,
                }}
              />

              {/* Compact close button */}
              <button
                type="button"
                onClick={resetIdle}
                className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                style={{
                  color: 'var(--text-muted)',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F2F5F8',
                  border: `1px solid ${surfaceBorder}`,
                }}
                aria-label="Dismiss idle notification"
              >
                <X className="w-3 h-3" />
              </button>

              {/* Message */}
              <div className="relative z-10">
                <p
                  className="text-sm sm:text-[15px] font-semibold tracking-tight text-balance leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {displayMessage}
                </p>
                <p
                  className="text-[11px] font-medium mt-1 opacity-75"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Move mouse or press any key to wake up
                </p>
              </div>
            </div>
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>
  )
}
