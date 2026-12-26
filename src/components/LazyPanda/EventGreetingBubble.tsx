// src/components/LazyPanda/EventGreetingBubble.tsx
// Displays the highest-priority active event greeting on the auth page.

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  useEventGreetingsStore,
  getActiveEvent,
  markEventShown,
  type GreetingEvent,
  type EventAction,
} from './eventGreetings'
import { usePandaConfigStore } from './pandaConfig'

interface EventGreetingBubbleProps {
  className?: string
  compact?: boolean
  variant?: 'default' | 'wave'
}

export const EventGreetingBubble: React.FC<EventGreetingBubbleProps> = ({
  className,
  compact = false,
  variant = 'default',
}) => {
  const globalConfig = usePandaConfigStore(s => s.config)
  const eventConfig = useEventGreetingsStore(s => s.config)
  const [event, setEvent] = useState<GreetingEvent | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [showReply, setShowReply] = useState(false)
  const [replyMessage, setReplyMessage] = useState<string>('')
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Find active event on mount
  useEffect(() => {
    if (!globalConfig.enabled || !eventConfig.enabled) return
    const active = getActiveEvent(eventConfig)
    if (active) setEvent(active)
  }, [])

  // Auto-dismiss timer
  useEffect(() => {
    if (!event || dismissed) return
    if (event.autoDismissSeconds && event.autoDismissSeconds > 0) {
      autoDismissRef.current = setTimeout(() => {
        handleDismiss()
      }, event.autoDismissSeconds * 1000)
    }
    return () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current)
    }
  }, [event, dismissed])

  const handleDismiss = () => {
    if (event) markEventShown(event.id, true)
    setDismissed(true)
  }

  const handleAction = (action: EventAction) => {
    // Show reply based on action type
    const replies: Record<string, string> = {
      'Celebrate!': 'Let\'s make this year amazing! 🎉',
      'Merry Christmas!': 'May your code be merry and bright! 🎄',
      'Happy Diwali!': 'Shine bright like your code! ✨',
      'Eid Mubarak!': 'Wishing you joy and success! 🌙',
      'Bug-free!': 'That\'s the spirit! Keep testing! 🐞',
      "Let's ship it!": 'Deploy with confidence! 🚀',
    }

    const reply = replies[action.label] || 'Got it! Have a great day! 🐼'
    setReplyMessage(reply)
    setShowReply(true)

    // Mark as shown and auto-dismiss after reply
    if (event) markEventShown(event.id, true)
    setTimeout(() => setDismissed(true), 3500)
  }

  if (!event || dismissed || !globalConfig.enabled || !eventConfig.enabled) return null

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.95 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={cn('relative w-full', compact ? 'max-w-[276px]' : 'max-w-xs', className)}
        >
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

            {/* Bubble tail */}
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
                  compact ? '-bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3' : '-bottom-2 left-8 w-4 h-4'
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
                    <span className="mr-1.5">{event.emoji}</span>
                    {event.message}
                  </p>

                  {/* Action buttons */}
                  {event.actions.length > 0 && (
                    <div className={cn('flex flex-wrap gap-1.5', compact && 'justify-center')}>
                      {event.actions.map((action, i) => (
                        <button
                          key={i}
                          onClick={() => handleAction(action)}
                          className={cn(
                            'flex items-center gap-1 font-medium transition-all cursor-pointer',
                            compact ? 'px-2.5 py-1 rounded-full text-[11px]' : 'px-3 py-1.5 rounded-xl text-xs'
                          )}
                          style={
                            variant === 'wave'
                              ? {
                                  background: i === 0 ? 'rgba(168, 198, 228, 0.22)' : 'rgba(255, 255, 255, 0.12)',
                                  color: '#E8F0FA',
                                  border: `1px solid ${i === 0 ? 'rgba(168, 198, 228, 0.36)' : 'rgba(255, 255, 255, 0.20)'}`,
                                }
                              : {
                                  background: i === 0 ? 'rgba(120,152,186,0.16)' : 'var(--hover)',
                                  color: i === 0 ? 'var(--accent)' : 'var(--text-secondary)',
                                  border: `1px solid ${i === 0 ? 'rgba(120,152,186,0.32)' : 'var(--border)'}`,
                                }
                          }
                          onMouseEnter={e => { e.currentTarget.style.opacity = '0.85' }}
                          onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}
                        >
                          <span>{action.emoji}</span>
                          <span>{action.label}</span>
                        </button>
                      ))}
                    </div>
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
                    🐼 {replyMessage}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Auto-dismiss indicator */}
            {event.autoDismissSeconds && (
              <motion.div
                className="absolute bottom-0 left-0 h-0.5 rounded-full"
                style={{ background: 'var(--accent)' }}
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: event.autoDismissSeconds, ease: 'linear' }}
              />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
