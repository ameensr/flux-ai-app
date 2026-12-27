import React from 'react'
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { ButtonProps } from "@/components/ui/button"

interface FloatingButtonProps extends ButtonProps {
  glow?: boolean
}

export const FloatingButton = React.forwardRef<HTMLButtonElement, FloatingButtonProps>(
  ({ className, glow = true, children, ...props }, ref) => {
    const isFullWidth = typeof className === 'string' && /\bw-full\b/.test(className)
    return (
      <motion.div
        whileHover={{ scale: 1.018 }}
        whileTap={{ scale: 0.975 }}
        className={cn("relative group", isFullWidth ? "flex w-full" : "inline-flex")}
      >
        {glow && (
          <div
            className="absolute inset-0 blur-xl opacity-0 group-hover:opacity-70 transition-opacity duration-500 rounded-full pointer-events-none"
            style={{ background: 'rgba(120, 152, 186, 0.35)' }}
          />
        )}
        <Button
          ref={ref}
          className={cn(
            "relative rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] hover:bg-[#0E1F36] dark:hover:bg-[#90AFCE] border border-white/10 px-7 h-11 text-sm font-semibold tracking-tight shadow-[0_8px_22px_-4px_rgba(20,43,74,0.32)] transition-all duration-200",
            className
          )}
          {...props}
        >
          {children}
        </Button>
      </motion.div>
    )
  }
)

FloatingButton.displayName = "FloatingButton"
