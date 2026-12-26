import React from 'react'

type ThemeId = 'light' | 'dark'

type Tone = { dark: string; light: string }

interface StatusBadgeProps {
  status: string
  theme: ThemeId
  size?: 'sm' | 'xs'
  className?: string
}

/**
 * Soft Modern Fintech status pill — soft olive, lime, terracotta, dusty pink, and warm grey.
 */
const TONES = {
  complete: {
    dark: 'bg-[#9EB078]/15 text-[#B4C68E] border border-[#9EB078]/30',
    light: 'bg-[#EEF2E4] text-[#4C5A32] border border-[#7C8B5C]/25',
  },
  pass: {
    dark: 'bg-[#DDF53A]/15 text-[#DDF53A] border border-[#DDF53A]/30',
    light: 'bg-[#DDF53A]/45 text-[#111111] border border-[#C6DE22]',
  },
  success: {
    dark: 'bg-[#9EB078]/15 text-[#B4C68E] border border-[#9EB078]/30',
    light: 'bg-[#EEF2E4] text-[#4C5A32] border border-[#7C8B5C]/25',
  },
  danger: {
    dark: 'bg-[#E27A64]/15 text-[#F09A86] border border-[#E27A64]/30',
    light: 'bg-[#FBEAE6] text-[#9E3D28] border border-[#C85E47]/25',
  },
  blocked: {
    dark: 'bg-[#E48E70]/15 text-[#F2A68C] border border-[#E48E70]/30',
    light: 'bg-[#FAEDE8] text-[#9B492D] border border-[#D47A5B]/25',
  },
  progress: {
    dark: 'bg-[#E2ABB5]/15 text-[#EABAC3] border border-[#E2ABB5]/30',
    light: 'bg-[#F7EBEE] text-[#844B56] border border-[#D69CA6]/30',
  },
  pending: {
    dark: 'bg-[#E6AE75]/15 text-[#F2C391] border border-[#E6AE75]/30',
    light: 'bg-[#FBF2E8] text-[#8B5A28] border border-[#D4925A]/25',
  },
  open: {
    dark: 'bg-[#DDF53A]/12 text-[#DDF53A] border border-[#DDF53A]/25',
    light: 'bg-[#F7FACF] text-[#3E470A] border border-[#DDF53A]',
  },
  muted: {
    dark: 'bg-white/[0.08] text-[#9E9E96] border border-white/[0.08]',
    light: 'bg-[#EFEFEA] text-[#6E6E68] border border-black/[0.06]',
  },
  critical: {
    dark: 'bg-[#E27A64]/15 text-[#F09A86] border border-[#E27A64]/30',
    light: 'bg-[#FBEAE6] text-[#9E3D28] border border-[#C85E47]/25',
  },
  high: {
    dark: 'bg-[#E48E70]/15 text-[#F2A68C] border border-[#E48E70]/30',
    light: 'bg-[#FAEDE8] text-[#9B492D] border border-[#D47A5B]/25',
  },
  medium: {
    dark: 'bg-[#E6AE75]/15 text-[#F2C391] border border-[#E6AE75]/30',
    light: 'bg-[#FBF2E8] text-[#8B5A28] border border-[#D4925A]/25',
  },
  low: {
    dark: 'bg-white/[0.08] text-[#9E9E96] border border-white/[0.08]',
    light: 'bg-[#EFEFEA] text-[#6E6E68] border border-black/[0.06]',
  },
  draft: {
    dark: 'bg-white/[0.08] text-[#B5B5AD] border border-white/[0.08]',
    light: 'bg-[#EFEFEA] text-[#6E6E68] border border-black/[0.06]',
  },
  final: {
    dark: 'bg-[#DDF53A]/15 text-[#DDF53A] border border-[#DDF53A]/30',
    light: 'bg-[#DDF53A]/60 text-[#111111] border border-[#C6DE22]',
  },
} as const satisfies Record<string, Tone>

const FALLBACK: Tone = TONES.muted

function resolveTone(status: string): Tone {
  const s = (status || '').trim().toLowerCase()
  if (!s) return FALLBACK

  if (s === 'critical') return TONES.critical
  if (s === 'high') return TONES.high
  if (s === 'medium') return TONES.medium
  if (s === 'low') return TONES.low
  if (s === 'draft') return TONES.draft
  if (s === 'final') return TONES.final

  if (s.includes('hold') || s.includes('on hold')) return TONES.danger
  if (s.includes('fail') || s.includes('failure')) return TONES.danger
  if (s.includes('blocked') || s.includes('blocker')) return TONES.blocked

  if (
    s.includes('complete') ||
    s === 'done' ||
    s.includes('closed') ||
    s.includes('fixed')
  ) {
    return TONES.complete
  }
  if (s.includes('pass') || s.includes('success')) return TONES.pass
  if (s.includes('resolved') || s.includes('verified')) return TONES.success

  if (s.includes('progress') || s.includes('ongoing') || s.includes('running')) {
    return TONES.progress
  }
  if (
    s.includes('pending') ||
    s.includes('waiting') ||
    s.includes('retest') ||
    s.includes('re-test')
  ) {
    return TONES.pending
  }
  if (s.includes('open') || s.includes('active') || s.includes('new')) return TONES.open

  if (
    s.includes('not started') ||
    s.includes('not executed') ||
    s.includes('not run') ||
    s.includes('deferred') ||
    s.includes('n/a') ||
    s === 'na'
  ) {
    return TONES.muted
  }

  return FALLBACK
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, theme, size = 'xs', className = '' }) => {
  const colors = resolveTone(status)
  const colorClass = theme === 'dark' ? colors.dark : colors.light
  const sizeClass = size === 'sm' ? 'px-3 py-1 text-[10px]' : 'px-2.5 py-1 text-[9px]'

  return (
    <span
      className={`inline-block rounded-full font-semibold uppercase tracking-wider whitespace-nowrap ${sizeClass} ${colorClass} ${className}`}
      title={status}
    >
      {status || '—'}
    </span>
  )
}
