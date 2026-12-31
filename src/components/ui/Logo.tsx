import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'
import { useTheme } from '@/context/ThemeContext'

// Luminous transparent dark-mode tint via SVG alpha mask (no opaque backing box or CSS filter distortion).
function getDarkLogoMaskStyle(position: 'left center' | 'center'): React.CSSProperties {
  const maskUrl = `url(${LOGO_SRC})`
  return {
    background: 'linear-gradient(90deg, #F8FBFF 0%, #D6E4F5 15%, #EDF3FB 31%, #7FA8D4 35%, #94A3B8 41%, #94A3B8 100%)',
    WebkitMaskImage: maskUrl,
    maskImage: maskUrl,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
    WebkitMaskPosition: position,
    maskPosition: position,
  }
}

export type LogoSize = 'small' | 'medium' | 'large' | 'sm' | 'md' | 'lg' | 'xl'

export const LOGO_SRC = `${(import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/')}LOGO/logo.svg`

export interface LogoProps {
  className?: string
  size?: LogoSize
  animate?: boolean
  collapsed?: boolean
  /** Force monochrome styling on fallback text when SVG fails to load */
  mono?: boolean
  /** Force dark fallback text — for light backgrounds */
  dark?: boolean
  /** Fallback wordmark suffix after 'Q' (used only when logo.svg fails to load) */
  suffix?: string
  /** Optional small descriptor shown alongside the logo when expanded */
  subtitle?: string
  /** Override accessible label */
  alt?: string
}

const SIZE_CONFIG: Record<'sm' | 'md' | 'lg' | 'xl', {
  imgClass: string
  collapsedClass: string
  fallbackFont: number
  subtitleFont: number
  gap: number
}> = {
  sm: {
    imgClass: 'h-[24px] w-auto max-w-[144px]',
    collapsedClass: 'h-[18px] w-auto max-w-[52px]',
    fallbackFont: 16,
    subtitleFont: 8,
    gap: 8,
  },
  md: {
    imgClass: 'h-[34px] w-auto max-w-[176px]',
    collapsedClass: 'h-7 w-8 max-w-[34px]',
    fallbackFont: 20,
    subtitleFont: 9,
    gap: 10,
  },
  lg: {
    imgClass: 'h-[44px] w-auto max-w-[220px]',
    collapsedClass: 'h-9 w-10 max-w-[40px]',
    fallbackFont: 28,
    subtitleFont: 11,
    gap: 12,
  },
  xl: {
    imgClass: 'h-[54px] w-auto max-w-[260px]',
    collapsedClass: 'h-11 w-12 max-w-[48px]',
    fallbackFont: 36,
    subtitleFont: 13,
    gap: 14,
  },
}

function normalizeSize(size: LogoSize): 'sm' | 'md' | 'lg' | 'xl' {
  switch (size) {
    case 'small':
    case 'sm':
      return 'sm'
    case 'large':
    case 'lg':
      return 'lg'
    case 'xl':
      return 'xl'
    case 'medium':
    case 'md':
    default:
      return 'md'
  }
}

/**
 * Centralized application Logo component backed by `public/LOGO/logo.svg`.
 * Replacing `/public/LOGO/logo.svg` updates branding everywhere without code changes.
 * Preserves aspect ratio, supports transparent SVGs without distorting colors,
 * and cleanly falls back to brand text if `logo.svg` is missing or fails to load.
 */
export const Logo: React.FC<LogoProps> = ({
  className,
  size = 'medium',
  animate = true,
  collapsed = false,
  mono = false,
  dark = false,
  suffix = 'ub.ai',
  subtitle,
  alt,
}) => {
  const [loadFailed, setLoadFailed] = useState(false)
  const { isDark } = useTheme()
  const needsDarkTint = isDark && !dark
  const normalized = normalizeSize(size)
  const cfg = SIZE_CONFIG[normalized]

  useEffect(() => {
    setLoadFailed(false)
  }, [])

  const fallbackColor = mono
    ? (dark ? '#111827' : '#ffffff')
    : 'var(--text-primary)'

  const subtitleColor = mono
    ? (dark ? 'rgba(17,24,39,0.6)' : 'rgba(255,255,255,0.65)')
    : 'var(--text-muted)'

  const label = alt || (subtitle ? `${BRAND.name} ${subtitle}` : BRAND.fullName)

  const content = loadFailed ? (
    <span
      className="font-inter font-extrabold tracking-tight inline-flex items-center shrink-0 select-none"
      style={{ fontSize: cfg.fallbackFont, lineHeight: 1, color: fallbackColor }}
      role="img"
      aria-label={label}
    >
      <span className={mono ? undefined : 'text-gradient-q'}>Q</span>
      {!collapsed && <span>{suffix}</span>}
    </span>
  ) : (
    <span className="relative inline-flex items-center shrink-0">
      <img
        src={LOGO_SRC}
        alt={label}
        draggable={false}
        decoding="async"
        fetchPriority="low"
        onError={() => setLoadFailed(true)}
        className={cn(
          'block object-contain object-left select-none shrink-0 bg-transparent',
          collapsed ? cn(cfg.collapsedClass, 'object-center') : cfg.imgClass,
          needsDarkTint && 'opacity-0',
        )}
      />
      {needsDarkTint && (
        <span
          aria-hidden="true"
          data-logo-tint="dark"
          className="pointer-events-none absolute inset-0"
          style={getDarkLogoMaskStyle(collapsed ? 'center' : 'left center')}
        />
      )}
    </span>
  )

  return (
    <motion.div
      className={cn('inline-flex items-center shrink-0 select-none', className)}
      style={{ gap: cfg.gap }}
      initial={animate ? { opacity: 0, scale: 0.94 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      {content}

      {!collapsed && subtitle && (
        <span
          className="font-inter font-medium uppercase whitespace-nowrap tracking-[0.14em]"
          style={{ fontSize: cfg.subtitleFont, lineHeight: 1, color: subtitleColor }}
        >
          {subtitle}
        </span>
      )}
    </motion.div>
  )
}

/**
 * Icon-sized wrapper referencing the same centralized `/LOGO/logo.svg` asset.
 */
export const QalyIcon: React.FC<{
  size?: number
  mono?: boolean
  dark?: boolean
  className?: string
  animate?: boolean
}> = ({ size = 32, mono = false, dark = false, className, animate = false }) => {
  const [loadFailed, setLoadFailed] = useState(false)
  const { isDark } = useTheme()
  const needsDarkTint = isDark && !dark
  const fallbackColor = mono ? (dark ? '#111827' : '#ffffff') : undefined

  return (
    <motion.span
      className={cn('relative inline-flex items-center justify-center shrink-0 select-none', className)}
      style={{ width: size, height: size }}
      initial={animate ? { opacity: 0, scale: 0.85 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      role="img"
      aria-label={BRAND.fullName}
    >
      {loadFailed ? (
        <span
          className={cn('font-inter font-extrabold leading-none', !mono && 'text-gradient-q')}
          style={{ fontSize: Math.round(size * 0.78), color: fallbackColor }}
        >
          Q
        </span>
      ) : (
        <>
          <img
            src={LOGO_SRC}
            alt={BRAND.fullName}
            draggable={false}
            fetchPriority="low"
            onError={() => setLoadFailed(true)}
            className={cn('w-full h-full object-contain select-none bg-transparent', needsDarkTint && 'opacity-0')}
          />
          {needsDarkTint && (
            <span
              aria-hidden="true"
              data-logo-tint="dark"
              className="pointer-events-none absolute inset-0"
              style={getDarkLogoMaskStyle('center')}
            />
          )}
        </>
      )}
    </motion.span>
  )
}

export const QubIcon = QalyIcon
