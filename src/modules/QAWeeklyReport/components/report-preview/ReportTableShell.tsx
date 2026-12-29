import React, { useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { prefersReducedMotion } from './chartTheme'

type ThemeId = 'light' | 'dark'

interface ReportTableShellProps {
  theme: ThemeId
  children: React.ReactNode
  className?: string
}

/** Soft Modern Fintech table container — clean rounded surface, minimal hairline borders. */
export const ReportTableShell: React.FC<ReportTableShellProps> = ({ theme, children, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-40px' }}
    transition={{ duration: 0.4, ease: 'easeOut' }}
    className={`rounded-[24px] border overflow-hidden transition-colors duration-200 ${
      theme === 'dark'
        ? 'bg-[#161716] border-white/[0.07] shadow-[0_6px_24px_rgba(0,0,0,0.28)]'
        : 'bg-white border-black/[0.06] shadow-[0_2px_16px_rgba(17,17,17,0.03)]'
    } ${className}`}
  >
    <div className="overflow-x-auto">
      {children}
    </div>
  </motion.div>
)

export const reportTableHeadClass = (theme: ThemeId) =>
  `border-b ${
    theme === 'dark'
      ? 'border-white/[0.07] bg-[#1B1C1B] text-[#8C8C84]'
      : 'border-black/[0.06] bg-[#F7F7F5] text-[#787872]'
  } text-[10px] font-semibold uppercase tracking-wider`

export const reportTableRowClass = (theme: ThemeId, idx: number) =>
  `border-b text-xs transition-colors duration-150 ${
    theme === 'dark'
      ? 'border-white/[0.05] hover:bg-white/[0.03]'
      : 'border-black/[0.05] hover:bg-[#F7F7F5]'
  } ${idx % 2 === 0 ? '' : theme === 'dark' ? 'bg-white/[0.012]' : 'bg-[#FAFAF8]'}`

/**
 * Elevated Soft Modern Fintech 3D table stage for floating card-strip rows.
 * Gives hovered rows unconstrained vertical/3D breathing room while maintaining
 * full column alignment and horizontal scroll safety.
 */
export const Report3DTableShell: React.FC<ReportTableShellProps> = ({ theme, children, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-40px' }}
    transition={{ duration: 0.45, ease: 'easeOut' }}
    className={`rounded-[28px] border overflow-hidden transition-colors duration-200 ${
      theme === 'dark'
        ? 'bg-[#141514] border-white/[0.08] shadow-[0_12px_36px_rgba(0,0,0,0.42)]'
        : 'bg-[#F7F7F5] border-black/[0.06] shadow-[0_6px_28px_rgba(17,17,17,0.04)]'
    } ${className}`}
  >
    <div className="overflow-x-auto px-3 sm:px-4 pt-2 pb-4" style={{ perspective: '1200px' }}>
      {children}
    </div>
  </motion.div>
)

export const report3DTableHeadClass = (theme: ThemeId) =>
  `${
    theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#787872]'
  } text-[10px] font-semibold uppercase tracking-[0.14em]`

interface Fintech3DRowProps {
  theme: ThemeId
  idx?: number
  onClick?: () => void
  children: React.ReactNode
}

/**
 * Interactive 3D Floating Card-Strip Table Row:
 * - Cursor-reactive 3D tilt (rotateX / rotateY) with spring recovery
 * - Smooth Z-elevation & subtle scale on hover with Soft Modern Fintech depth shadow
 * - Accent lime border highlight cleanly wrapping rounded row cells
 */
export const Fintech3DRow: React.FC<Fintech3DRowProps> = ({ theme, idx = 0, onClick, children }) => {
  const reduced = prefersReducedMotion()
  const [hovered, setHovered] = useState(false)

  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const springX = useSpring(mx, { stiffness: 260, damping: 24 })
  const springY = useSpring(my, { stiffness: 260, damping: 24 })
  const rotateX = useTransform(springY, [-0.5, 0.5], reduced ? [0, 0] : [2.4, -2.4])
  const rotateY = useTransform(springX, [-0.5, 0.5], reduced ? [0, 0] : [-1.8, 1.8])

  const handleMouseMove = (e: React.MouseEvent<HTMLTableRowElement>) => {
    if (reduced) return
    const rect = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5)
    my.set((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5)
  }

  const handleMouseEnter = () => setHovered(true)

  const handleMouseLeave = () => {
    setHovered(false)
    mx.set(0)
    my.set(0)
  }

  const surfaceBg = hovered
    ? theme === 'dark'
      ? '#1F211E'
      : '#FFFFFF'
    : theme === 'dark'
      ? idx % 2 === 0
        ? '#181918'
        : '#161716'
      : idx % 2 === 0
        ? '#FFFFFF'
        : '#FCFCFA'

  const cellBorder = hovered
    ? theme === 'dark'
      ? 'rgba(221, 245, 58, 0.34)'
      : 'rgba(17, 17, 17, 0.14)'
    : theme === 'dark'
      ? 'rgba(255, 255, 255, 0.06)'
      : 'rgba(17, 17, 17, 0.05)'

  return (
    <motion.tr
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ delay: Math.min(idx * 0.035, 0.25), duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      whileHover={
        reduced
          ? undefined
          : {
              y: -3,
              scale: 1.008,
              transition: { type: 'spring', stiffness: 360, damping: 24 },
            }
      }
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1000,
        transformStyle: 'preserve-3d',
        position: 'relative',
        zIndex: hovered ? 20 : 1,
        filter: hovered
          ? theme === 'dark'
            ? 'drop-shadow(0 16px 28px rgba(0, 0, 0, 0.58))'
            : 'drop-shadow(0 16px 28px rgba(17, 17, 17, 0.10))'
          : theme === 'dark'
            ? 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.22))'
            : 'drop-shadow(0 1px 4px rgba(17, 17, 17, 0.03))',
      }}
      className={`group text-xs transition-colors duration-200 ${onClick ? 'cursor-pointer' : ''} ${
        [
          '[&>td]:border-y',
          '[&>td:first-child]:border-l [&>td:first-child]:rounded-l-2xl',
          '[&>td:last-child]:border-r [&>td:last-child]:rounded-r-2xl',
          '[&>td]:transition-colors [&>td]:duration-200',
        ].join(' ')
      }`}
    >
      {React.Children.map(children, (child, cellIdx) => {
        if (!React.isValidElement<{ style?: React.CSSProperties }>(child)) return child
        const prevStyle = child.props.style || {}
        const isFirst = cellIdx === 0
        return React.cloneElement(child, {
          style: {
            ...prevStyle,
            backgroundColor: surfaceBg,
            borderColor: cellBorder,
            ...(isFirst
              ? {
                  boxShadow: hovered
                    ? 'inset 4px 0 0 #DDF53A'
                    : theme === 'dark'
                      ? 'inset 3px 0 0 rgba(158, 176, 120, 0.35)'
                      : 'inset 3px 0 0 rgba(124, 139, 92, 0.28)',
                }
              : undefined),
          },
        })
      })}
    </motion.tr>
  )
}

