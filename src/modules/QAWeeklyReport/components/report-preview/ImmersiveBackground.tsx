import React from 'react'

interface ImmersiveBackgroundProps {
  theme: 'light' | 'dark'
  enabled: boolean
  paused?: boolean
}

/**
 * Whisper-clean Soft Modern Fintech canvas backdrop — subtle organic warm olive/pink ambient
 * washes on #F2F2F0 (Light) or #0E0F0E (Dark) with zero distracting neon grid/particle noise.
 */
export function ImmersiveBackground({ theme, enabled }: ImmersiveBackgroundProps) {
  if (!enabled) return null

  const isDark = theme === 'dark'

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden print:hidden select-none">
      {/* Subtle warm organic tint top-left */}
      <div
        className="absolute -top-40 -left-24 w-[620px] h-[520px] rounded-full blur-[130px]"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(158,176,120,0.08) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(221,245,58,0.12) 0%, transparent 70%)',
        }}
      />
      {/* Subtle dusty pink/terracotta tint bottom-right */}
      <div
        className="absolute -bottom-40 -right-24 w-[580px] h-[500px] rounded-full blur-[140px]"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(212,122,91,0.06) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(214,156,166,0.14) 0%, transparent 70%)',
        }}
      />
    </div>
  )
}
