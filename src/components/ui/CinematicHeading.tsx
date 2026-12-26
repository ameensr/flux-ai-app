import React from 'react'
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
import { springMove } from '@/lib/motion'

interface CinematicHeadingProps {
  title: string
  subtitle?: string
  align?: 'left' | 'center' | 'right'
  className?: string
}

export const CinematicHeading: React.FC<CinematicHeadingProps> = ({
  title,
  subtitle,
  align = 'center',
  className
}) => {
  return (
    <div className={cn(
      "flex flex-col gap-2.5 sm:gap-3 mb-8 sm:mb-10",
      align === 'center' ? "items-center text-center" : align === 'right' ? "items-end text-right" : "items-start text-left",
      className
    )}>
      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springMove}
        className="text-[clamp(1.85rem,4.2vw,3.1rem)] font-bold tracking-tight leading-[1.08]"
        style={{ color: 'var(--text-primary)' }}
      >
        {title}
      </motion.h1>
      {subtitle && (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springMove, delay: 0.05 }}
          className="text-sm sm:text-base max-w-2xl leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {subtitle}
        </motion.p>
      )}
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ ...springMove, delay: 0.08 }}
        className={cn(
          "h-[2px] w-16 rounded-full",
          align === 'center' ? 'mx-auto' : align === 'right' ? 'ml-auto' : ''
        )}
        style={{
          background: 'linear-gradient(90deg, #142B4A 0%, #7898BA 100%)',
        }}
      />
    </div>
  )
}
