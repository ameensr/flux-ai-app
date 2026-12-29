// src/components/LazyPanda/PandaSpeechBubble.tsx
// Interactive speech bubble for Smart Panda Messages.
// Shows contextual messages with interactive response buttons.

import React, { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  usePandaMessagesStore,
  pickMessage,
  shouldShowMessage,
  markMessageShown,
  detectMessageCategory,
  INTERACTIVE_RESPONSES,
  type SmartMessage,
} from './pandaMessages'
import { usePandaConfigStore } from './pandaConfig'

const devLog = (...args: unknown[]) => {
  if (import.meta.env.DEV) console.log(...args)
}

interface PandaSpeechBubbleProps {
  className?: string
  compact?: boolean
  variant?: 'default' | 'wave'
}

export const PandaSpeechBubble: React.FC<PandaSpeechBubbleProps> = ({
  className,
  compact = false,
  variant = 'default',
}) => {
  const globalConfig = usePandaConfigStore(s => s.config)
  const messagesConfig = usePandaMessagesStore(s => s.config)
  const [message, setMessage] = useState<SmartMessage | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [selectedResponse, setSelectedResponse] = useState<string | null>(null)
  const [showReply, setShowReply] = useState(false)

  // Detect and pick message on mount
  useEffect(() => {
    devLog('[PandaSpeechBubble] Initializing...')
    devLog('[PandaSpeechBubble] globalConfig.enabled:', globalConfig.enabled)
    devLog('[PandaSpeechBubble] messagesConfig.enabled:', messagesConfig.enabled)

    if (!globalConfig.enabled || !messagesConfig.enabled) {
      devLog('[PandaSpeechBubble] Disabled, not showing message')
      return
    }

    if (!shouldShowMessage(messagesConfig.frequency)) {
      devLog('[PandaSpeechBubble] shouldShowMessage returned false')
      return
    }

    const picked = pickMessage(messagesConfig)
    devLog('[PandaSpeechBubble] Picked message:', picked)

    if (picked) {
      setMessage(picked)
      markMessageShown()
      devLog('[PandaSpeechBubble] Message set, category:', picked.category)
    }
  }, [])

  // Get interactive responses for the category
  const responses = useMemo(() => {
    if (!message) {
      devLog('[PandaSpeechBubble] responses: No message')
      return null
    }

    devLog('[PandaSpeechBubble] Looking for responses for category:', message.category)
    devLog('[PandaSpeechBubble] Available categories in INTERACTIVE_RESPONSES:', Object.keys(INTERACTIVE_RESPONSES))

    const found = INTERACTIVE_RESPONSES[message.category] ?? null
    devLog('[PandaSpeechBubble] Found responses:', found)

    return found
  }, [message])

  const handleDismiss = () => {
    setDismissed(true)
  }

  const handleResponse = (option: { label: string; emoji: string; reply: string }) => {
    devLog('[PandaSpeechBubble] handleResponse called with:', option)
    setSelectedResponse(option.reply)
    setShowReply(true)
    devLog('[PandaSpeechBubble] showReply set to true, reply:', option.reply)
    // Auto-dismiss after showing reply
    setTimeout(() => {
      devLog('[PandaSpeechBubble] Auto-dismissing after reply')
      setDismissed(true)
    }, 3500)
  }

  // Don't render if no message, dismissed, or globally disabled
  if (!message || dismissed || !globalConfig.enabled || !messagesConfig.enabled) {
    devLog('[PandaSpeechBubble] Not rendering:', {
      hasMessage: !!message,
      dismissed,
      globalEnabled: globalConfig.enabled,
      messagesEnabled: messagesConfig.enabled
    })
    return null
  }

  devLog('[PandaSpeechBubble] Rendering with:', {
    message: message.text,
    category: message.category,
    hasResponses: !!responses,
    showReply
  })

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={
            variant === 'wave'
              ? { opacity: 1, y: [0, -3.5, 0], scale: 1 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={
            variant === 'wave'
              ? {
                  opacity: { duration: 0.4 },
                  scale: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
                  y: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
                }
              : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
          }
          className={cn('relative w-full', compact ? 'max-w-[276px]' : 'max-w-xs', className)}
        >
          {/* Speech bubble */}
          <div
            className={cn(
              'relative backdrop-blur-md',
              compact ? 'rounded-2xl px-4 py-2.5 pr-7' : 'rounded-2xl p-4'
            )}
            style={
              variant === 'wave'
                ? {
                    background: 'rgba(255, 255, 255, 0.10)',
                    border: '1px solid rgba(255, 255, 255, 0.18)',
                    boxShadow: '0 12px 30px rgba(4, 10, 20, 0.24)',
                  }
                : {
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow)',
                  }
            }
          >
            {/* Close button */}
            <button
              onClick={handleDismiss}
              className="absolute top-1.5 right-1.5 p-1 rounded-full transition-all cursor-pointer"
              style={{ color: variant === 'wave' ? 'rgba(232,240,250,0.65)' : 'var(--text-muted)' }}
              onMouseEnter={e => {
                e.currentTarget.style.background = variant === 'wave' ? 'rgba(255,255,255,0.12)' : 'var(--hover)'
              }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
              aria-label="Dismiss"
            >
              <X className="w-3 h-3" />
            </button>

            {/* Bubble tail (pointing down toward panda) */}
            {variant === 'wave' ? (
              <svg
                aria-hidden="true"
                width="14"
                height="7"
                viewBox="0 0 14 7"
                className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 pointer-events-none"
              >
                <path d="M1 0 L7 6 L13 0" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
              </svg>
            ) : (
              <div
                className={cn(
                  'absolute rotate-45',
                  compact ? '-bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3' : '-bottom-2 left-6 w-4 h-4'
                )}
                style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}
              />
            )}

            <AnimatePresence mode="wait">
              {!showReply ? (
                <motion.div
                  key="question"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {/* Message */}
                  <p
                    className={cn(
                      'font-medium leading-snug',
                      compact ? 'text-xs mb-2 text-center' : 'text-sm pr-5 mb-3'
                    )}
                    style={{ color: variant === 'wave' ? '#F1F6FC' : 'var(--text-primary)' }}
                  >
                    <span className="mr-1.5">{message.emoji}</span>
                    {message.text}
                  </p>

                  {/* Interactive buttons */}
                  {responses && (
                    <div className={cn(compact ? 'flex flex-wrap items-center justify-center gap-1.5' : 'flex flex-col gap-1.5')}>
                      {responses.options.map((opt, i) => (
                        <motion.button
                          key={i}
                          whileHover={{ y: -1.5, scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => handleResponse(opt)}
                          className={cn(
                            'flex items-center gap-1.5 font-medium transition-all cursor-pointer',
                            compact
                              ? 'px-2.5 py-1 rounded-full text-[11px]'
                              : 'px-3 py-2 rounded-xl text-xs text-left w-full'
                          )}
                          style={
                            variant === 'wave'
                              ? {
                                  background: 'rgba(255, 255, 255, 0.12)',
                                  border: '1px solid rgba(255, 255, 255, 0.20)',
                                  color: '#E8F0FA',
                                }
                              : {
                                  background: 'var(--hover)',
                                  border: '1px solid var(--border)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                          onMouseEnter={e => {
                            if (variant === 'wave') {
                              e.currentTarget.style.background = 'rgba(168, 198, 228, 0.26)'
                              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.38)'
                            } else {
                              e.currentTarget.style.borderColor = 'var(--accent)'
                              e.currentTarget.style.color = 'var(--text-primary)'
                            }
                          }}
                          onMouseLeave={e => {
                            if (variant === 'wave') {
                              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)'
                              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.20)'
                            } else {
                              e.currentTarget.style.borderColor = 'var(--border)'
                              e.currentTarget.style.color = 'var(--text-secondary)'
                            }
                          }}
                        >
                          <span>{opt.emoji}</span>
                          <span>{opt.label}</span>
                        </motion.button>
                      ))}
                    </div>
                  )}

                  {/* If no interactive responses, just show dismiss hint */}
                  {!responses && (
                    <p
                      className={cn('text-[10px] mt-1.5', compact && 'text-center')}
                      style={{ color: variant === 'wave' ? 'rgba(226,236,248,0.68)' : 'var(--text-muted)' }}
                    >
                      Tap to dismiss
                    </p>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="reply"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {/* Panda's reply */}
                  <p
                    className={cn('font-medium', compact ? 'text-xs text-center' : 'text-sm')}
                    style={{ color: variant === 'wave' ? '#F1F6FC' : 'var(--text-primary)' }}
                  >
                    🐼 {selectedResponse}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
