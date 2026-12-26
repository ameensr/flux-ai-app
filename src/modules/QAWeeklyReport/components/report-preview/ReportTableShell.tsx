import React from 'react'
import { motion } from 'framer-motion'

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
