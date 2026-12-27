// Compact sculptural sign-out confirmation dialog matching Creative Cinematic SaaS design.

import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { LogOut, X } from 'lucide-react'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'

interface SignOutConfirmModalProps {
  open: boolean
  onCancel: () => void
  onConfirm: () => void | Promise<void>
  displayName?: string
}

export function SignOutConfirmModal({
  open,
  onCancel,
  onConfirm,
  displayName,
}: SignOutConfirmModalProps) {
  useBodyScrollLock(open)
  const [signingOut, setSigningOut] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      setSigningOut(false)
      return
    }
    const t = setTimeout(() => cancelRef.current?.focus(), 60)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingOut) {
        onCancel()
        return
      }
      if (e.key !== 'Tab' || !modalRef.current) return

      const focusable = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onCancel, signingOut])

  const handleConfirm = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await onConfirm()
    } catch {
      setSigningOut(false)
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sign-out-confirm-title"
          aria-describedby="sign-out-confirm-desc"
        >
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !signingOut && onCancel()}
          />

          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.16 }}
            className="relative w-full max-w-[368px] overflow-hidden rounded-[22px] border border-[#E5EAF0] dark:border-white/[0.1] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/90 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 shadow-[0_22px_50px_-14px_rgba(20,43,74,0.28)] dark:shadow-[0_26px_60px_-14px_rgba(0,0,0,0.75)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="relative px-5 pt-4 pb-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border border-rose-200/80 dark:border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <LogOut className="w-4 h-4" />
              </div>

              <div className="min-w-0 flex-1 pr-6">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
                  Account Session
                </span>
                <h2
                  id="sign-out-confirm-title"
                  className="mt-0.5 text-[14.5px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white leading-snug"
                >
                  Sign out?
                </h2>
                <p
                  id="sign-out-confirm-desc"
                  className="mt-1.5 text-[12px] leading-relaxed text-[#64748B] dark:text-slate-400"
                >
                  {displayName
                    ? `End your session as ${displayName}. You can sign back in anytime.`
                    : 'End your current session. You can sign back in anytime.'}
                </p>
              </div>

              <button
                type="button"
                onClick={onCancel}
                disabled={signingOut}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#64748B] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative flex items-center justify-end gap-2 px-5 py-3 border-t border-[#E5EAF0]/90 dark:border-white/[0.07] bg-white/75 dark:bg-white/[0.02]">
              <button
                ref={cancelRef}
                type="button"
                onClick={onCancel}
                disabled={signingOut}
                className="h-8 px-4 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.05] text-[11.5px] font-medium text-[#475569] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                Stay signed in
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={signingOut}
                className="h-8 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-semibold transition-all disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
