import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, HelpCircle, X } from 'lucide-react'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { modalCard, springSettle } from '@/lib/motion'
import { cn } from '@/lib/utils'

export type ConfirmTone = 'danger' | 'default'

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
}

type Request = {
  opts: ConfirmOptions
  resolve: (value: boolean) => void
}

const ConfirmContext = createContext<(opts: ConfirmOptions) => Promise<boolean>>(
  async () => false,
)

export function useConfirm() {
  return useContext(ConfirmContext)
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null)
  const queue = useRef<Request[]>([])

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      const next = { opts, resolve }
      setRequest(current => {
        if (current) {
          queue.current.push(next)
          return current
        }
        return next
      })
    })
  }, [])

  const settle = useCallback((value: boolean) => {
    request?.resolve(value)
    const queued = queue.current.shift()
    setRequest(queued ?? null)
  }, [request])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        open={!!request}
        options={request?.opts}
        onCancel={() => settle(false)}
        onConfirm={() => settle(true)}
      />
    </ConfirmContext.Provider>
  )
}

function ConfirmDialog({
  open,
  options,
  onCancel,
  onConfirm,
}: {
  open: boolean
  options?: ConfirmOptions
  onCancel: () => void
  onConfirm: () => void
}) {
  useBodyScrollLock(open)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const tone = options?.tone ?? 'danger'
  const isDanger = tone === 'danger'

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => cancelRef.current?.focus(), 40)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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
  }, [open, onCancel])

  if (typeof document === 'undefined') return null

  const Icon = isDanger ? AlertTriangle : HelpCircle

  return createPortal(
    <AnimatePresence>
      {open && options && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="app-confirm-title"
          aria-describedby={options.description ? 'app-confirm-desc' : undefined}
        >
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
          />
          <motion.div
            ref={modalRef}
            {...modalCard}
            transition={springSettle}
            className="relative w-full max-w-[380px] overflow-hidden rounded-[22px] border border-[#E5EAF0] dark:border-white/[0.1] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/90 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 shadow-[0_22px_50px_-14px_rgba(20,43,74,0.28)] dark:shadow-[0_26px_60px_-14px_rgba(0,0,0,0.75)]"
            onClick={e => e.stopPropagation()}
          >
            {/* Compact Header + Body */}
            <div className="relative px-5 pt-4 pb-4 flex items-start gap-3">
              <div
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border',
                  isDanger
                    ? 'border-rose-200/80 dark:border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    : 'border-[#E5EAF0] dark:border-white/10 bg-[#142B4A]/[0.06] dark:bg-[#7898BA]/15 text-[#142B4A] dark:text-[#9EB8D4]',
                )}
              >
                <Icon className="w-4 h-4" />
              </div>

              <div className="min-w-0 flex-1 pr-6">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
                  {isDanger ? 'Confirm Action' : 'Confirmation'}
                </span>
                <h2
                  id="app-confirm-title"
                  className="mt-0.5 text-[14.5px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white leading-snug"
                >
                  {options.title}
                </h2>
                {options.description && (
                  <p
                    id="app-confirm-desc"
                    className="mt-1.5 text-[12px] leading-relaxed text-[#64748B] dark:text-slate-400 whitespace-pre-wrap"
                  >
                    {options.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onCancel}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#64748B] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Compact Pill Footer */}
            <div className="relative flex items-center justify-end gap-2 px-5 py-3 border-t border-[#E5EAF0]/90 dark:border-white/[0.07] bg-white/75 dark:bg-white/[0.02]">
              <button
                ref={cancelRef}
                type="button"
                onClick={onCancel}
                className="h-8 px-4 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA] dark:bg-white/[0.05] text-[11.5px] font-medium text-[#475569] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
              >
                {options.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={cn(
                  'h-8 px-4 rounded-full text-[11.5px] font-semibold transition-all shadow-xs cursor-pointer',
                  isDanger
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] hover:opacity-92',
                )}
              >
                {options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
