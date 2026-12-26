import React from 'react'
import { motion } from 'framer-motion'

type ThemeId = 'light' | 'dark'

export interface RankedProgressItem {
  label: string
  count: number
  percent: number
  /** Full Tailwind background class or CSS hex/var color. */
  colorClass: string
}

interface RankedProgressListProps {
  theme: ThemeId
  items: RankedProgressItem[]
  hasPlayed?: boolean
  compact?: boolean
}

/**
 * Soft Modern Fintech horizontal progress bars — muted warm track (#EAEAE6 / rgba white 0.08),
 * crisp label + tabular counts, and rounded coordinated bar fills.
 */
export const RankedProgressList: React.FC<RankedProgressListProps> = ({
  theme,
  items,
  compact = false,
}) => {
  return (
    <div className={`flex flex-col ${compact ? 'gap-2.5' : 'gap-4'}`}>
      {items.map((item, idx) => {
        const isHex = item.colorClass.startsWith('#') || item.colorClass.startsWith('rgb')
        return (
          <div key={item.label} className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${isHex ? '' : item.colorClass}`}
                  style={isHex ? { backgroundColor: item.colorClass } : undefined}
                />
                <span className={`text-xs font-medium truncate ${theme === 'dark' ? 'text-[#D4D4CE]' : 'text-[#3A3A36]'}`}>
                  {item.label}
                </span>
              </div>
              <span className={`text-xs font-semibold shrink-0 tabular-nums ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                {item.count}{' '}
                <span className={`font-normal ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                  ({item.percent.toFixed(1)}%)
                </span>
              </span>
            </div>
            <div
              className={`${compact ? 'h-2' : 'h-2.5'} rounded-full overflow-hidden ${
                theme === 'dark' ? 'bg-white/[0.08]' : 'bg-[#EAEAE6]'
              }`}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(0, item.percent))}%` }}
                transition={{ duration: 0.75, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full rounded-full ${isHex ? '' : item.colorClass}`}
                style={isHex ? { backgroundColor: item.colorClass } : undefined}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
