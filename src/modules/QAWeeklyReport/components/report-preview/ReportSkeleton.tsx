import React from 'react'
import { motion } from 'framer-motion'

type ThemeId = 'light' | 'dark'

/**
 * Soft Modern Fintech loading skeleton matching #F2F2F0 / #0E0F0E surfaces.
 */
export const ReportSkeleton: React.FC<{ theme: ThemeId }> = ({ theme }) => {
  const shimmer = theme === 'dark' ? 'bg-white/[0.06]' : 'bg-[#E5E5E0]'
  const bg = theme === 'dark' ? 'bg-[#0E0F0E] text-[#F5F5F3]' : 'bg-[#F2F2F0] text-[#111111]'

  const Pulse: React.FC<{ className?: string }> = ({ className }) => (
    <motion.div
      className={`rounded-2xl ${shimmer} ${className}`}
      animate={{ opacity: [0.55, 0.9, 0.55] }}
      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
    />
  )

  return (
    <div className={`min-h-screen ${bg} transition-colors duration-300`}>
      <div className={`border-b px-4 sm:px-6 py-4 ${theme === 'dark' ? 'border-white/[0.07]' : 'border-black/[0.06]'}`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Pulse className="h-8 w-32" />
          <Pulse className="h-8 w-64 hidden md:block" />
          <Pulse className="h-8 w-24" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 flex flex-col gap-12">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8 items-center">
          <div className="flex flex-col gap-4">
            <Pulse className="h-6 w-40" />
            <Pulse className="h-12 w-3/4" />
            <Pulse className="h-4 w-full max-w-lg" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-4">
              <Pulse className="h-44 w-full rounded-[24px]" />
              <Pulse className="h-44 w-full rounded-[24px]" />
              <Pulse className="h-44 w-full rounded-[24px]" />
            </div>
          </div>
          <Pulse className="h-64 w-full rounded-[24px]" />
        </div>

        <div className="flex flex-col gap-5">
          <Pulse className="h-6 w-56" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Pulse key={i} className="h-36 w-full rounded-[24px]" />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center py-4">
          <span className={`text-[11px] uppercase font-semibold tracking-widest ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
            Loading Executive Report…
          </span>
        </div>
      </div>
    </div>
  )
}
