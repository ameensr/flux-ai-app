// src/components/ui/SessionTimeoutWarning.tsx
// Premium warning modal with animated countdown ring, frosted glass, and accessibility.

import React, { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Clock, LogOut, ShieldAlert } from 'lucide-react'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { WARNING_COUNTDOWN_SECONDS } from '@/lib/idleConfig'

interface SessionTimeoutWarningProps {
  visible: boolean
  secondsLeft: number
  onStay: () => void
  onLogout: () => void
}

// ── Countdown Ring SVG ────────────────────────────────────────────────────────

function CountdownRing({ secondsLeft }: { secondsLeft: number }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const progress = secondsLeft / WARNING_COUNTDOWN_SECONDS
  const strokeDashoffset = circumference * (1 - progress)

  return (
    <div className="relative w-32 h-32 flex items-center justify-center">
      {/* Background ring */}
      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth="6"
          opacity={0.3}
        />
        {/* Animated progress ring */}
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="url(#countdown-gradient)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
        <defs>
          <linearGradient id="countdown-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="50%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
      </svg>

      {/* Center countdown number */}
      <motion.div
        key={secondsLeft}
        initial={{ scale: 1.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="relative flex flex-col items-center"
      >
        <span className="text-3xl font-clash font-bold text-text-primary tabular-nums">
          {secondsLeft}
        </span>
        <span className="text-[10px] uppercase tracking-widest text-text-muted font-bold mt-0.5">
          seconds
        </span>
      </motion.div>

      {/* Pulse ring effect */}
      {secondsLeft <= 10 && (
        <motion.div
          className="absolute inset-0 rounded-full border-2 border-red-500/40"
          animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}
    </div>
  )
}

// ── Main Modal ────────────────────────────────────────────────────────────────

export function SessionTimeoutWarning({ visible, secondsLeft, onStay, onLogout }: SessionTimeoutWarningProps) {
  useBodyScrollLock(visible)
  const stayButtonRef = useRef<HTMLButtonElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  // Trap focus within the modal when visible
  useEffect(() => {
    if (!visible) return
    // Focus the "Stay Logged In" button when modal opens
    const timer = setTimeout(() => stayButtonRef.current?.focus(), 100)
    return () => clearTimeout(timer)
  }, [visible])

  // Keyboard handler: Escape to stay, Tab trapping
  useEffect(() => {
    if (!visible) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onStay()
        return
      }

      // Tab trapping within modal
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (focusable.length === 0) return

        const first = focusable[0]
        const last = focusable[focusable.length - 1]

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault()
            last.focus()
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [visible, onStay])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-timeout-title"
          aria-describedby="session-timeout-desc"
        >
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Modal card */}
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-[380px] overflow-hidden rounded-[22px] border border-[#E5EAF0] dark:border-white/[0.1] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/90 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 shadow-[0_22px_50px_-14px_rgba(20,43,74,0.28)] dark:shadow-[0_26px_60px_-14px_rgba(0,0,0,0.75)]"
          >
            <div className="px-6 pt-6 pb-5 flex flex-col items-center text-center">
              <div className="mb-4 w-10 h-10 rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <ShieldAlert className="w-5 h-5" />
              </div>

              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400 mb-1">
                Session Security
              </span>
              <h2
                id="session-timeout-title"
                className="text-[16px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white mb-1.5"
              >
                Session Expiring
              </h2>

              <p
                id="session-timeout-desc"
                className="text-[12px] text-[#64748B] dark:text-slate-400 leading-relaxed mb-5"
              >
                You&apos;ve been inactive for a while. Click <span className="font-semibold text-[#111827] dark:text-white">Stay Logged In</span> to keep your session active.
              </p>

              {/* Countdown Ring */}
              <div className="mb-5">
                <CountdownRing secondsLeft={secondsLeft} />
              </div>

              <div className="w-full flex items-center gap-2">
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex-1 h-9 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.05] text-[12px] font-medium text-[#475569] dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
                <button
                  ref={stayButtonRef}
                  type="button"
                  onClick={onStay}
                  className="flex-1 h-9 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] text-[12px] font-semibold hover:opacity-92 transition-opacity inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Stay Logged In</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
