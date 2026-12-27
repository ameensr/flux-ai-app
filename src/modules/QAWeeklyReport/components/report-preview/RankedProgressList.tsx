import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { resolveChartAnimation } from './chartTheme'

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
  showOverviewStrip?: boolean
}

function resolveHexColor(colorClass: string): string | null {
  if (colorClass.startsWith('#') || colorClass.startsWith('rgb')) return colorClass
  const match = colorClass.match(/#(?:[0-9a-fA-F]{3,8})/)
  return match ? match[0] : null
}

/**
 * Animated Soft Modern Fintech horizontal progress bars:
 * - Coordinated multi-segment composition strip at top (optional, auto-enabled in full view)
 * - Smooth spring staggered bar fills with subtle glossy sheen sweep
 * - Bidirectional hover spotlight across the composition strip and status rows
 */
export const RankedProgressList: React.FC<RankedProgressListProps> = ({
  theme,
  items,
  compact = false,
  showOverviewStrip = !compact && items.length > 1,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const animate = resolveChartAnimation()
  const hoveredItem = hoveredIdx !== null ? items[hoveredIdx] : null
  const hoveredHex = hoveredItem ? resolveHexColor(hoveredItem.colorClass) : null

  return (
    <div className={`flex flex-col ${compact ? 'gap-2.5' : 'gap-4'}`}>
      {/* Multi-segment animated proportional bar at the top */}
      {showOverviewStrip && (
        <div className="flex flex-col gap-2 pb-1">
          <div className="flex items-center justify-between gap-3 text-[11px]">
            <AnimatePresence mode="wait" initial={false}>
              {hoveredItem ? (
                <motion.div
                  key={`strip-active-${hoveredItem.label}`}
                  initial={{ opacity: 0, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center gap-2 min-w-0"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: hoveredHex || '#7C8B5C' }}
                  />
                  <span className={`font-semibold truncate ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                    {hoveredItem.label}
                  </span>
                  <span className={`tabular-nums ${theme === 'dark' ? 'text-[#DDF53A]' : 'text-[#5C5C56]'}`}>
                    {hoveredItem.count} ({hoveredItem.percent.toFixed(1)}%)
                  </span>
                </motion.div>
              ) : (
                <motion.span
                  key="strip-idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className={`font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}
                >
                  Distribution Mix ({items.length} statuses)
                </motion.span>
              )}
            </AnimatePresence>

            {items[0] && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 tabular-nums ${
                  theme === 'dark'
                    ? 'bg-white/[0.06] text-[#D4D4CE]'
                    : 'bg-[#F2F2F0] text-[#3A3A36]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#DDF53A]" />
                Top: {items[0].label} ({items[0].percent.toFixed(0)}%)
              </span>
            )}
          </div>

          <div
            className={`w-full h-2.5 rounded-full overflow-hidden flex gap-0.5 p-0.5 ${
              theme === 'dark' ? 'bg-white/[0.06]' : 'bg-[#EAEAE6]'
            }`}
          >
            {items.map((item, idx) => {
              const hex = resolveHexColor(item.colorClass)
              const isHex = item.colorClass.startsWith('#') || item.colorClass.startsWith('rgb')
              const isActive = hoveredIdx === idx
              const isDimmed = hoveredIdx !== null && !isActive
              const safeWidth = Math.max(item.percent > 0 ? 1.2 : 0, item.percent)
              if (safeWidth <= 0) return null
              return (
                <motion.div
                  key={`seg-${item.label}`}
                  initial={animate ? { width: 0, opacity: 0.4 } : false}
                  animate={{
                    width: `${safeWidth}%`,
                    opacity: isDimmed ? 0.28 : 1,
                    scaleY: isActive ? 1.15 : 1,
                  }}
                  transition={{
                    width: { duration: 0.85, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] },
                    opacity: { duration: 0.2 },
                    scaleY: { duration: 0.2 },
                  }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  title={`${item.label}: ${item.count} (${item.percent.toFixed(1)}%)`}
                  className={`h-full rounded-full cursor-pointer transition-shadow duration-200 ${isHex ? '' : item.colorClass}`}
                  style={{
                    ...(isHex ? { backgroundColor: item.colorClass } : undefined),
                    boxShadow: isActive && hex ? `0 0 10px ${hex}66` : 'none',
                  }}
                />
              )
            })}
          </div>
        </div>
      )}

      {/* Individual interactive status rows */}
      <div className={`flex flex-col ${compact ? 'gap-2.5' : 'gap-2'}`}>
        {items.map((item, idx) => {
          const isHex = item.colorClass.startsWith('#') || item.colorClass.startsWith('rgb')
          const hex = resolveHexColor(item.colorClass)
          const clampedPercent = Math.min(100, Math.max(0, item.percent))
          const isActive = hoveredIdx === idx
          const isDimmed = hoveredIdx !== null && !isActive

          return (
            <motion.div
              key={item.label}
              initial={animate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: isDimmed ? 0.42 : 1, y: 0 }}
              transition={{
                opacity: { duration: 0.2 },
                y: { duration: 0.35, delay: idx * 0.035, ease: [0.16, 1, 0.3, 1] },
              }}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`group/row flex flex-col ${compact ? 'gap-1' : 'gap-2'} ${
                compact ? '' : 'px-3 py-2.5 -mx-3 rounded-2xl transition-colors duration-200'
              } ${
                !compact && isActive
                  ? theme === 'dark'
                    ? 'bg-white/[0.045]'
                    : 'bg-[#F7F7F5]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {!compact && (
                    <span
                      className={`text-[10px] font-semibold tabular-nums w-5 text-center rounded-md py-0.5 shrink-0 transition-colors duration-200 ${
                        isActive
                          ? 'bg-[#DDF53A] text-[#111111]'
                          : theme === 'dark'
                            ? 'bg-white/[0.06] text-[#8C8C84]'
                            : 'bg-[#F2F2F0] text-[#7A7A73]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-200 ${isHex ? '' : item.colorClass}`}
                    style={{
                      ...(isHex ? { backgroundColor: item.colorClass } : undefined),
                      transform: isActive ? 'scale(1.25)' : 'scale(1)',
                      boxShadow: isActive && hex ? `0 0 0 3.5px ${hex}2e` : 'none',
                    }}
                  />
                  <span
                    className={`text-xs font-medium truncate transition-colors duration-200 ${
                      isActive
                        ? theme === 'dark'
                          ? 'text-[#F5F5F3]'
                          : 'text-[#111111]'
                        : theme === 'dark'
                          ? 'text-[#D4D4CE]'
                          : 'text-[#3A3A36]'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span
                    className={`text-xs font-semibold transition-colors duration-200 ${
                      isActive
                        ? theme === 'dark'
                          ? 'text-[#DDF53A]'
                          : 'text-[#111111]'
                        : theme === 'dark'
                          ? 'text-[#F5F5F3]'
                          : 'text-[#111111]'
                    }`}
                  >
                    {item.count}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full transition-colors duration-200 ${
                      isActive
                        ? theme === 'dark'
                          ? 'bg-white/[0.1] text-[#F5F5F3]'
                          : 'bg-black/[0.07] text-[#111111]'
                        : theme === 'dark'
                          ? 'text-[#8C8C84]'
                          : 'text-[#7A7A73]'
                    }`}
                  >
                    ({item.percent.toFixed(1)}%)
                  </span>
                </div>
              </div>

              <div
                className={`relative ${compact ? 'h-2' : 'h-2.5'} rounded-full overflow-hidden ${
                  theme === 'dark' ? 'bg-white/[0.08]' : 'bg-[#EAEAE6]'
                }`}
              >
                <motion.div
                  initial={animate ? { width: 0 } : false}
                  animate={{ width: `${clampedPercent}%` }}
                  transition={{
                    duration: 0.85,
                    delay: idx * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`relative h-full rounded-full overflow-hidden ${isHex ? '' : item.colorClass}`}
                  style={{
                    ...(isHex ? { backgroundColor: item.colorClass } : undefined),
                    boxShadow: isActive && hex ? `0 0 12px ${hex}55` : 'none',
                  }}
                >
                  {/* Subtle shimmer gleam sliding along the bar */}
                  {animate && clampedPercent > 4 && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ x: ['-120%', '220%'] }}
                      transition={{
                        duration: isActive ? 1.35 : 3.2,
                        delay: idx * 0.2,
                        repeat: Infinity,
                        repeatDelay: isActive ? 0.6 : 2.8,
                        ease: 'easeInOut',
                      }}
                      className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none"
                    />
                  )}
                </motion.div>
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
