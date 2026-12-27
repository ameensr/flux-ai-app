import React, { useCallback, useEffect, useRef, useState } from 'react'
import { motion, type PanInfo } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Target,
} from 'lucide-react'
import type { ChartThemeId } from './chartTheme'

export interface PriorityCarouselItem {
  id: string
  title: string
  description: string
  owner: string
  dueDate: string
}

interface PrioritiesCarouselProps {
  priorities: PriorityCarouselItem[]
  projectName?: string
  theme: ChartThemeId
}

interface MinimalCardSkin {
  background: string
  border: string
  shadowActive: string
  shadowSide: string
  circleA: string
  circleB: string
  kickerColor: string
  titleColor: string
  descColor: string
  metaColor: string
  mutedColor: string
  accentDot: string
}

function getPriorityCardSkin(idx: number, theme: ChartThemeId): MinimalCardSkin {
  const isDark = theme === 'dark'

  // Lead Card (P01): Matte Obsidian-Olive with soft central lime-sage glow (matching minimal reference card)
  if (idx === 0) {
    return {
      background:
        'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(124,139,92,0.52) 0%, rgba(45,54,40,0.45) 48%, rgba(20,22,20,0.98) 100%), linear-gradient(145deg, #1E231D 0%, #141614 100%)',
      border: isDark ? 'rgba(221,245,58,0.20)' : 'rgba(17,17,17,0.14)',
      shadowActive: isDark
        ? '0 24px 52px rgba(0,0,0,0.56), inset 0 1px 0 rgba(255,255,255,0.12)'
        : '0 24px 50px rgba(17,17,17,0.22), 0 6px 16px rgba(17,17,17,0.10), inset 0 1px 0 rgba(255,255,255,0.16)',
      shadowSide: isDark
        ? '0 12px 28px rgba(0,0,0,0.42)'
        : '0 10px 24px rgba(17,17,17,0.14)',
      circleA: 'rgba(255,255,255,0.55)',
      circleB: 'rgba(221,245,58,0.48)',
      kickerColor: 'rgba(240,236,226,0.72)',
      titleColor: '#FAF8F3',
      descColor: 'rgba(240,236,226,0.76)',
      metaColor: 'rgba(250,248,243,0.90)',
      mutedColor: 'rgba(240,236,226,0.55)',
      accentDot: '#DDF53A',
    }
  }

  // Soft Modern Fintech minimal matte surfaces (Olive, Terracotta, Dusty Pink, Sage)
  const palettes = isDark
    ? [
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(158,176,120,0.22) 0%, rgba(28,31,27,0.85) 55%, #141614 100%)',
          border: 'rgba(158,176,120,0.22)',
          circleA: 'rgba(255,255,255,0.42)',
          circleB: 'rgba(158,176,120,0.52)',
          accent: '#9EB078',
        },
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(228,142,112,0.22) 0%, rgba(33,27,25,0.85) 55%, #151414 100%)',
          border: 'rgba(228,142,112,0.22)',
          circleA: 'rgba(255,255,255,0.42)',
          circleB: 'rgba(228,142,112,0.52)',
          accent: '#E48E70',
        },
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(226,171,181,0.20) 0%, rgba(32,27,29,0.85) 55%, #151415 100%)',
          border: 'rgba(226,171,181,0.22)',
          circleA: 'rgba(255,255,255,0.42)',
          circleB: 'rgba(226,171,181,0.52)',
          accent: '#E2ABB5',
        },
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(221,245,58,0.16) 0%, rgba(27,29,25,0.88) 55%, #141514 100%)',
          border: 'rgba(221,245,58,0.20)',
          circleA: 'rgba(255,255,255,0.42)',
          circleB: 'rgba(221,245,58,0.48)',
          accent: '#DDF53A',
        },
      ]
    : [
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(124,139,92,0.14) 0%, rgba(247,247,244,0.94) 58%, #F2F2EE 100%)',
          border: 'rgba(17,17,17,0.08)',
          circleA: 'rgba(17,17,17,0.22)',
          circleB: 'rgba(124,139,92,0.48)',
          accent: '#7C8B5C',
        },
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(212,122,91,0.14) 0%, rgba(251,247,245,0.94) 58%, #F8F3F0 100%)',
          border: 'rgba(17,17,17,0.08)',
          circleA: 'rgba(17,17,17,0.22)',
          circleB: 'rgba(212,122,91,0.48)',
          accent: '#D47A5B',
        },
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(214,156,166,0.16) 0%, rgba(250,246,247,0.94) 58%, #F7F1F3 100%)',
          border: 'rgba(17,17,17,0.08)',
          circleA: 'rgba(17,17,17,0.22)',
          circleB: 'rgba(214,156,166,0.52)',
          accent: '#D69CA6',
        },
        {
          bg: 'radial-gradient(ellipse 68% 68% at 52% 48%, rgba(221,245,58,0.20) 0%, rgba(248,249,243,0.94) 58%, #F3F5EC 100%)',
          border: 'rgba(17,17,17,0.09)',
          circleA: 'rgba(17,17,17,0.24)',
          circleB: 'rgba(195,219,42,0.65)',
          accent: '#7C8B5C',
        },
      ]

  const p = palettes[(idx - 1) % palettes.length]

  return {
    background: p.bg,
    border: p.border,
    shadowActive: isDark
      ? '0 22px 48px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08)'
      : '0 20px 44px rgba(17,17,17,0.08), 0 4px 12px rgba(17,17,17,0.04), inset 0 1px 0 rgba(255,255,255,0.85)',
    shadowSide: isDark
      ? '0 10px 24px rgba(0,0,0,0.34)'
      : '0 8px 20px rgba(17,17,17,0.05)',
    circleA: p.circleA,
    circleB: p.circleB,
    kickerColor: isDark ? '#9E9E96' : '#6E6E67',
    titleColor: isDark ? '#F5F5F3' : '#111111',
    descColor: isDark ? '#B8B8B0' : '#4E4E48',
    metaColor: isDark ? '#E6E6E0' : '#222220',
    mutedColor: isDark ? '#7E7E76' : '#8C8C84',
    accentDot: p.accent,
  }
}

export const PrioritiesCarousel: React.FC<PrioritiesCarouselProps> = ({
  priorities,
  projectName,
  theme,
}) => {
  const isDark = theme === 'dark'
  const [activeIdx, setActiveIdx] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageWidth, setStageWidth] = useState(960)

  useEffect(() => {
    if (priorities.length === 0) {
      setActiveIdx(0)
    } else if (activeIdx >= priorities.length) {
      setActiveIdx(priorities.length - 1)
    }
  }, [priorities.length, activeIdx])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => {
      if (el.clientWidth > 0) setStageWidth(el.clientWidth)
    }
    update()
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update)
      ro.observe(el)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  const goPrev = useCallback(() => {
    setActiveIdx(prev => Math.max(0, prev - 1))
  }, [])

  const goNext = useCallback(() => {
    setActiveIdx(prev => Math.min(Math.max(0, priorities.length - 1), prev + 1))
  }, [priorities.length])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goPrev()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      goNext()
    }
  }

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -45 || info.velocity.x < -300) {
      goNext()
    } else if (info.offset.x > 45 || info.velocity.x > 300) {
      goPrev()
    }
  }

  if (!priorities || priorities.length === 0) {
    return (
      <div
        className={`p-10 text-center rounded-[22px] border border-dashed ${
          isDark
            ? 'bg-[#161716]/60 border-white/10 text-[#8C8C84]'
            : 'bg-[#FAF9F7]/80 border-black/10 text-[#7A7A73]'
        }`}
      >
        <Target className="w-6 h-6 mx-auto mb-2 opacity-50" />
        <p className="text-xs font-medium">No priorities set for next week.</p>
      </div>
    )
  }

  const isMobile = stageWidth < 640
  const isTablet = stageWidth >= 640 && stageWidth < 960
  const cardWidth = isMobile
    ? Math.max(250, Math.min(330, stageWidth - 48))
    : isTablet
      ? 380
      : 420
  const xStep = isMobile
    ? Math.round(cardWidth * 0.56)
    : isTablet
      ? 215
      : 255

  const safeActiveIdx = Math.min(activeIdx, priorities.length - 1)
  const totalCount = priorities.length

  return (
    <div
      className="flex flex-col gap-5 select-none outline-none"
      tabIndex={0}
      role="region"
      aria-label="Next Week Priorities Carousel"
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
    >
      {/* ── Minimal Stacked Wallet Card Stage ── */}
      <div
        ref={stageRef}
        className="relative w-full h-[270px] sm:h-[282px] flex items-center justify-center overflow-hidden"
        style={{ perspective: '1400px' }}
      >
        {priorities.map((priority, idx) => {
          const offset = idx - safeActiveIdx
          const absOffset = Math.abs(offset)

          if (absOffset > 2) return null

          const isSelected = offset === 0
          const skin = getPriorityCardSkin(idx, theme)
          const rankLabel = `P${String(idx + 1).padStart(2, '0')}`
          const ownerName = priority.owner?.trim() || 'Unassigned'

          const xPos =
            offset === 0
              ? 0
              : absOffset === 1
                ? offset * xStep
                : offset * Math.round(xStep * 0.85)
          const scale = offset === 0 ? 1 : absOffset === 1 ? 0.88 : 0.77
          const rotateY = offset === 0 ? 0 : Math.max(-12, Math.min(12, offset * -8))
          const rotateZ = offset === 0 ? 0 : offset * 2
          const opacity = offset === 0 ? 1 : absOffset === 1 ? 0.80 : 0.45
          const zIndex = offset === 0 ? 30 : absOffset === 1 ? 20 : 10

          return (
            <motion.div
              key={priority.id || `${idx}-${priority.title}`}
              role="button"
              tabIndex={isSelected ? 0 : -1}
              aria-pressed={isSelected}
              aria-label={`Priority ${idx + 1} of ${totalCount}: ${priority.title || 'Untitled priority'}`}
              onClick={() => {
                if (!isSelected) setActiveIdx(idx)
              }}
              onKeyDown={e => {
                if ((e.key === 'Enter' || e.key === ' ') && !isSelected) {
                  e.preventDefault()
                  setActiveIdx(idx)
                }
              }}
              drag={isSelected && totalCount > 1 ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={isSelected && totalCount > 1 ? handleDragEnd : undefined}
              initial={false}
              animate={{
                x: xPos,
                scale,
                rotateY,
                rotateZ,
                opacity,
                zIndex,
              }}
              whileHover={
                !isSelected
                  ? { scale: scale + 0.03, opacity: Math.min(1, opacity + 0.14) }
                  : undefined
              }
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 28,
                mass: 0.9,
              }}
              style={{
                position: 'absolute',
                width: cardWidth,
                height: isMobile ? 228 : 244,
                background: skin.background,
                border: `1px solid ${skin.border}`,
                boxShadow: isSelected ? skin.shadowActive : skin.shadowSide,
                transformStyle: 'preserve-3d',
                cursor: isSelected ? (totalCount > 1 ? 'grab' : 'default') : 'pointer',
              }}
              className="rounded-[22px] p-6 sm:p-7 flex flex-col justify-between overflow-hidden backdrop-blur-xl"
            >
              {/* Top Row: Minimal Overlapping Circles Emblem (left) + Subtle Signal/Rank (right) */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center" aria-hidden="true">
                  <span
                    className="w-6 h-6 rounded-full block"
                    style={{ backgroundColor: skin.circleA }}
                  />
                  <span
                    className="w-6 h-6 rounded-full -ml-2.5 block backdrop-blur-xs"
                    style={{ backgroundColor: skin.circleB }}
                  />
                </div>

                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase"
                  style={{ color: skin.kickerColor }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: skin.accentDot }}
                  />
                  {rankLabel}
                </span>
              </div>

              {/* Middle Zone: Quiet Label + Crisp Title + Minimal Description */}
              <div className="my-auto py-1">
                {projectName && (
                  <p
                    className="text-[11px] font-medium truncate mb-1"
                    style={{ color: skin.kickerColor }}
                  >
                    {projectName}
                  </p>
                )}

                <h3
                  className="text-lg sm:text-[21px] font-semibold tracking-tight leading-snug line-clamp-2"
                  style={{ color: skin.titleColor }}
                >
                  {priority.title || 'Untitled priority'}
                </h3>

                {priority.description && (
                  <p
                    className={`text-xs leading-relaxed mt-1.5 transition-opacity duration-200 ${
                      isSelected ? 'line-clamp-2 opacity-100' : 'line-clamp-1 opacity-60'
                    }`}
                    style={{ color: skin.descColor }}
                  >
                    {priority.description}
                  </p>
                )}
              </div>

              {/* Bottom Row: Clean Unboxed Meta Pair (Due Date · Owner) + Index */}
              <div className="flex items-center justify-between gap-3 text-xs font-medium">
                <div className="flex items-center gap-3 min-w-0">
                  {priority.dueDate && (
                    <span className="tabular-nums shrink-0" style={{ color: skin.metaColor }}>
                      {priority.dueDate}
                    </span>
                  )}
                  <span className="truncate" style={{ color: skin.metaColor }}>
                    {ownerName}
                  </span>
                </div>

                <span
                  className="text-[11px] font-mono tabular-nums shrink-0"
                  style={{ color: skin.mutedColor }}
                >
                  {String(idx + 1).padStart(2, '0')}/{String(totalCount).padStart(2, '0')}
                </span>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* ── Minimal Navigation Strip ── */}
      {totalCount > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={goPrev}
            disabled={safeActiveIdx === 0}
            aria-label="Previous priority"
            className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              isDark
                ? 'bg-[#161716] border-white/[0.10] text-[#F5F5F3] hover:border-[#DDF53A]/45'
                : 'bg-white border-black/[0.08] text-[#111111] shadow-xs hover:border-black/[0.20]'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border ${
              isDark
                ? 'bg-[#161716]/90 border-white/[0.08]'
                : 'bg-white/90 border-black/[0.06] shadow-xs'
            }`}
            role="tablist"
            aria-label="Choose priority card"
          >
            {priorities.map((p, idx) => {
              const isActive = idx === safeActiveIdx
              return (
                <button
                  key={p.id || idx}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Select priority ${idx + 1}: ${p.title || 'Untitled priority'}`}
                  onClick={() => setActiveIdx(idx)}
                  className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                  style={{
                    width: isActive ? 20 : 6,
                    backgroundColor: isActive
                      ? '#DDF53A'
                      : isDark
                        ? 'rgba(255,255,255,0.20)'
                        : 'rgba(17,17,17,0.16)',
                    border: isActive && !isDark ? '1px solid rgba(17,17,17,0.22)' : undefined,
                  }}
                />
              )
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={safeActiveIdx === totalCount - 1}
            aria-label="Next priority"
            className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              isDark
                ? 'bg-[#161716] border-white/[0.10] text-[#F5F5F3] hover:border-[#DDF53A]/45'
                : 'bg-white border-black/[0.08] text-[#111111] shadow-xs hover:border-black/[0.20]'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}
