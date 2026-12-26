import React from 'react'
import { cn } from "@/lib/utils"

type GlassCardProps = React.HTMLAttributes<HTMLDivElement> & {
  children: React.ReactNode
  hoverEffect?: boolean
  glowEffect?: boolean
  variant?: 'default' | 'elevated' | 'subtle'
}

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ children, className, hoverEffect = false, glowEffect = false, variant = 'default', style, ...props }, ref) => {
    return (
      <div
        className={cn(
          "glass-panel rounded-[24px] p-6 relative overflow-hidden transition-all duration-300",
          hoverEffect && "hover:-translate-y-1 hover:shadow-lg cursor-pointer",
          variant === 'elevated' && "glass-panel-elevated",
          variant === 'subtle' && "bg-surface/60 backdrop-blur-md",
          className
        )}
        style={style}
        ref={ref}
        {...props}
      >
        {/* Specular top edge highlight for soft glass depth */}
        <div
          className="absolute inset-x-0 top-0 h-[1px] pointer-events-none z-10"
          style={{
            background: 'linear-gradient(90deg, transparent, var(--glass-highlight, rgba(255,255,255,0.22)), transparent)',
          }}
        />

        {/* Subtle slate-blue ambient glow if requested */}
        {glowEffect && (
          <div
            className="absolute -top-12 -right-12 w-36 h-36 rounded-full pointer-events-none opacity-20 blur-2xl"
            style={{
              background: 'radial-gradient(circle, var(--accent-blue, #7898BA) 0%, transparent 70%)',
            }}
          />
        )}

        {/* Inner hairline border */}
        <div
          className="absolute inset-0 rounded-[inherit] pointer-events-none"
          style={{ border: '1px solid var(--glass-border)' }}
        />
        <div className="relative z-10">{children}</div>
      </div>
    )
  }
)

GlassCard.displayName = "GlassCard"
