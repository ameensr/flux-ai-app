import React, { useState, useId } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Sector,
  BarChart,
  Bar,
  Cell as BarCell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import type { PieSectorShapeProps } from 'recharts/types/polar/Pie'
import {
  type ChartThemeId,
  ClassicTabularLegend,
  DonutSliceGradient,
  BarFillGradient,
  PremiumTooltip,
  gridPreset,
  axisPreset,
  classicColor,
  resolveChartAnimation,
  BAR_RADIUS,
} from './chartTheme'

export interface FintechDonutDatum {
  name: string
  value: number
  hex: string
}

interface AnimatedFintechDonutProps {
  data: FintechDonutDatum[]
  total: number
  centerSublabel: string
  theme: ChartThemeId
  renderKey: string | number
  animate: boolean
  idPrefix: string
  maxLegendItems?: number
  renderTotal?: (total: number) => React.ReactNode
}

/**
 * Interactive, ambient-animated Soft Modern Fintech doughnut visualization:
 * - Subtle slow-rotating orbital dial + dynamic radial aura tinted to hovered segment
 * - Synchronized hover state between Recharts sectors and tabular legend rows
 * - Smooth spring crossfade in the center showing hovered category share & count
 */
export const AnimatedFintechDonut: React.FC<AnimatedFintechDonutProps> = ({
  data,
  total,
  centerSublabel,
  theme,
  renderKey,
  animate,
  idPrefix,
  maxLegendItems,
  renderTotal,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const legendItems = maxLegendItems ? data.slice(0, maxLegendItems) : data
  const activeItem = hoveredIndex !== null && hoveredIndex < data.length ? data[hoveredIndex] : null
  const activePercent = activeItem && total > 0 ? Math.round((activeItem.value / total) * 100) : 0
  const auraColor = activeItem ? activeItem.hex : data[0]?.hex || '#9EB078'

  const renderSectorShape = (props: PieSectorShapeProps) => {
    const {
      cx = 0,
      cy = 0,
      innerRadius = 56,
      outerRadius = 80,
      startAngle = 0,
      endAngle = 0,
      cornerRadius = 8,
      fill,
      index,
      isActive,
    } = props

    const active = Boolean(isActive || hoveredIndex === index)
    const dimmed = hoveredIndex !== null && !active

    return (
      <g
        style={{
          opacity: dimmed ? 0.34 : 1,
          transition: 'opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {active && (
          <>
            <Sector
              cx={cx}
              cy={cy}
              innerRadius={Number(outerRadius) + 5}
              outerRadius={Number(outerRadius) + 8.5}
              startAngle={startAngle}
              endAngle={endAngle}
              cornerRadius={6}
              fill={data[index]?.hex || fill}
              opacity={0.32}
            />
            <Sector
              cx={cx}
              cy={cy}
              innerRadius={Number(innerRadius) - 3}
              outerRadius={Number(innerRadius) - 1.5}
              startAngle={startAngle}
              endAngle={endAngle}
              cornerRadius={4}
              fill={data[index]?.hex || fill}
              opacity={0.5}
            />
          </>
        )}
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={active ? Number(innerRadius) - 1.5 : Number(innerRadius)}
          outerRadius={active ? Number(outerRadius) + 5.5 : Number(outerRadius)}
          startAngle={startAngle}
          endAngle={endAngle}
          cornerRadius={cornerRadius}
          fill={fill}
        />
      </g>
    )
  }

  return (
    <div className="flex flex-col flex-1 justify-between">
      <div className="relative h-52 flex justify-center items-center">
        {/* Ambient radial sheen behind donut */}
        <motion.div
          aria-hidden="true"
          animate={
            animate
              ? {
                  scale: activeItem ? [1.02, 1.09, 1.02] : [0.96, 1.04, 0.96],
                  opacity: activeItem ? 0.24 : theme === 'dark' ? 0.12 : 0.15,
                }
              : { opacity: activeItem ? 0.2 : 0.1 }
          }
          transition={{ duration: activeItem ? 2.6 : 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute w-40 h-40 rounded-full blur-2xl pointer-events-none"
          style={{ background: auraColor }}
        />

        {/* Delicate orbital ring track */}
        <motion.div
          aria-hidden="true"
          animate={animate ? { rotate: 360 } : undefined}
          transition={animate ? { duration: 48, repeat: Infinity, ease: 'linear' } : undefined}
          className={`absolute w-[176px] h-[176px] rounded-full border border-dashed pointer-events-none transition-colors duration-300 ${
            activeItem
              ? theme === 'dark'
                ? 'border-white/[0.16]'
                : 'border-black/[0.14]'
              : theme === 'dark'
                ? 'border-white/[0.07]'
                : 'border-black/[0.06]'
          }`}
        />

        <ResponsiveContainer width="100%" height="100%">
          <PieChart key={`pie-${idPrefix}-${renderKey}`}>
            <defs>
              {data.map((entry, idx) => (
                <DonutSliceGradient
                  key={`grad-${idPrefix}-${idx}`}
                  id={`fintechSliceGrad-${idPrefix}-${idx}`}
                  color={entry.hex}
                  theme={theme}
                />
              ))}
            </defs>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={80}
              paddingAngle={4}
              cornerRadius={8}
              stroke="none"
              dataKey="value"
              shape={renderSectorShape}
              onMouseEnter={(_, index) => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              isAnimationActive={animate}
              animationBegin={70}
              animationDuration={950}
              animationEasing="ease-out"
            >
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={`url(#fintechSliceGrad-${idPrefix}-${index})`} />
              ))}
            </Pie>
            <Tooltip content={<PremiumTooltip theme={theme} />} />
          </PieChart>
        </ResponsiveContainer>

        {/* Center morphing KPI readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          <AnimatePresence mode="wait" initial={false}>
            {activeItem ? (
              <motion.div
                key={`active-${hoveredIndex}`}
                initial={{ opacity: 0, scale: 0.9, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center"
              >
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full mb-0.5 tabular-nums"
                  style={{
                    backgroundColor: `${activeItem.hex}28`,
                    color: theme === 'dark' ? '#F5F5F3' : '#111111',
                  }}
                >
                  {activePercent}%
                </span>
                <span
                  className={`text-2xl font-bold tabular-nums tracking-tight leading-none ${
                    theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'
                  }`}
                >
                  {activeItem.value}
                </span>
                <span
                  className={`text-[10px] font-medium truncate max-w-[96px] mt-1 ${
                    theme === 'dark' ? 'text-[#A8A8A0]' : 'text-[#6E6E68]'
                  }`}
                >
                  {activeItem.name}
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="idle-total"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.18 }}
                className="flex flex-col items-center"
              >
                <span
                  className={`text-3xl font-bold tabular-nums tracking-tight ${
                    theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'
                  }`}
                >
                  {renderTotal ? renderTotal(total) : total}
                </span>
                <span className={`text-[11px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                  {centerSublabel}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-3">
        <ClassicTabularLegend
          theme={theme}
          activeIndex={hoveredIndex}
          onHoverIndex={setHoveredIndex}
          items={legendItems.map(item => ({
            label: item.name,
            value: item.value,
            percent: total > 0 ? (item.value / total) * 100 : 0,
            color: item.hex,
          }))}
        />
      </div>
    </div>
  )
}

export interface FintechProdIssueDatum {
  category: string
  lastWeek: number
  mtd: number
}

interface AnimatedFintechGroupedBarProps {
  data: FintechProdIssueDatum[]
  theme: ChartThemeId
  renderKey: string | number
  animate: boolean
  activeSeriesIndex?: number | null
}

/**
 * Animated Soft Modern Fintech grouped bar visualization with:
 * - Live comparative telemetry header strip (totals + dynamic hover readout)
 * - Series spotlighting synchronized with header legend & bar hover
 * - Subtle top-cap gleam and staggered bar entrance
 */
export const AnimatedFintechGroupedBar: React.FC<AnimatedFintechGroupedBarProps> = ({
  data,
  theme,
  renderKey,
  animate,
  activeSeriesIndex = null,
}) => {
  const [hoveredCatIdx, setHoveredCatIdx] = useState<number | null>(null)

  const totalLastWeek = data.reduce((sum, d) => sum + (Number(d.lastWeek) || 0), 0)
  const totalMtd = data.reduce((sum, d) => sum + (Number(d.mtd) || 0), 0)
  const hoveredCategory = hoveredCatIdx !== null ? data[hoveredCatIdx] : null

  const shortCategoryName = (val: string) =>
    val === 'Total Production Issues'
      ? 'Prod Issues'
      : val === 'Fixes for Validation'
        ? 'Fixes Valid.'
        : val === 'Escaped Defects'
          ? 'Escaped'
          : val

  const mtdColor = classicColor('emerald', theme)

  return (
    <div className="flex flex-col flex-1 justify-between">
      {/* Compact live telemetry readout strip above bars */}
      <div
        className={`mb-3 px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors duration-200 ${
          theme === 'dark'
            ? 'bg-white/[0.03] border-white/[0.06]'
            : 'bg-[#F7F7F5] border-black/[0.05]'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {hoveredCategory ? (
            <motion.div
              key={`cat-${hoveredCategory.category}`}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16 }}
              className="flex items-center justify-between w-full gap-2"
            >
              <span
                className={`text-[11px] font-semibold truncate ${
                  theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'
                }`}
              >
                {hoveredCategory.category}
              </span>
              <div className="flex items-center gap-3 shrink-0 tabular-nums text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#DDF53A]" />
                  <span className={theme === 'dark' ? 'text-[#DDF53A] font-bold' : 'text-[#111111] font-bold'}>
                    {hoveredCategory.lastWeek}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: mtdColor }} />
                  <span className={theme === 'dark' ? 'text-[#D4D4CE] font-semibold' : 'text-[#3A3A36] font-semibold'}>
                    {hoveredCategory.mtd}
                  </span>
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="totals"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex items-center justify-between w-full gap-3 tabular-nums"
            >
              <div className="flex items-center gap-4">
                <div className="flex flex-col">
                  <span className={`text-[10px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                    Last Week Total
                  </span>
                  <span
                    className={`text-sm font-bold leading-tight ${
                      theme === 'dark' ? 'text-[#DDF53A]' : 'text-[#111111]'
                    }`}
                  >
                    {totalLastWeek}
                  </span>
                </div>
                <div className={`w-px h-6 ${theme === 'dark' ? 'bg-white/[0.08]' : 'bg-black/[0.08]'}`} />
                <div className="flex flex-col">
                  <span className={`text-[10px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                    MTD Total
                  </span>
                  <span
                    className={`text-sm font-bold leading-tight ${
                      theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'
                    }`}
                  >
                    {totalMtd}
                  </span>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  theme === 'dark'
                    ? 'bg-[#DDF53A]/10 text-[#DDF53A]'
                    : 'bg-[#DDF53A]/35 text-[#111111]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                Live Compare
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="h-64 mt-auto">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            key={`bar-prod-${renderKey}`}
            data={data}
            margin={{ top: 10, right: 8, left: -18, bottom: 16 }}
            barGap={6}
            onMouseMove={(state) => {
              if (typeof state?.activeTooltipIndex === 'number') {
                setHoveredCatIdx(state.activeTooltipIndex)
              }
            }}
            onMouseLeave={() => setHoveredCatIdx(null)}
          >
            <defs>
              <BarFillGradient id="fintechProdLastWeekGrad" color="#DDF53A" theme={theme} />
              <BarFillGradient id="fintechProdMtdGrad" color={mtdColor} theme={theme} />
            </defs>
            <CartesianGrid {...gridPreset(theme)} />
            <XAxis
              dataKey="category"
              {...axisPreset(
                {
                  interval: 0,
                  fontSize: 10,
                  tickFormatter: shortCategoryName,
                },
                theme,
              )}
            />
            <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
            <Tooltip
              content={<PremiumTooltip theme={theme} />}
              cursor={{ fill: theme === 'dark' ? 'rgba(221,245,58,0.04)' : 'rgba(17,17,17,0.03)', radius: 10 }}
            />
            <Bar
              dataKey="lastWeek"
              name="Last Week"
              fill="url(#fintechProdLastWeekGrad)"
              stroke={theme === 'light' ? 'rgba(17,17,17,0.12)' : 'none'}
              strokeWidth={1}
              radius={BAR_RADIUS}
              barSize={22}
              isAnimationActive={animate}
              animationBegin={60}
              animationDuration={900}
              animationEasing="ease-out"
            >
              {data.map((_, idx) => {
                const seriesDimmed = activeSeriesIndex !== null && activeSeriesIndex !== 0
                const catDimmed = hoveredCatIdx !== null && hoveredCatIdx !== idx
                return (
                  <BarCell
                    key={`lw-${idx}`}
                    fillOpacity={seriesDimmed || catDimmed ? 0.32 : 1}
                    style={{ transition: 'fill-opacity 220ms ease' }}
                  />
                )
              })}
            </Bar>
            <Bar
              dataKey="mtd"
              name="MTD"
              fill="url(#fintechProdMtdGrad)"
              radius={BAR_RADIUS}
              barSize={22}
              isAnimationActive={animate}
              animationBegin={180}
              animationDuration={950}
              animationEasing="ease-out"
            >
              {data.map((_, idx) => {
                const seriesDimmed = activeSeriesIndex !== null && activeSeriesIndex !== 1
                const catDimmed = hoveredCatIdx !== null && hoveredCatIdx !== idx
                return (
                  <BarCell
                    key={`mtd-${idx}`}
                    fillOpacity={seriesDimmed || catDimmed ? 0.32 : 1}
                    style={{ transition: 'fill-opacity 220ms ease' }}
                  />
                )
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

interface SparkPoint {
  x: number
  y: number
  val: number
}

function buildSmoothSparklinePath(points: SparkPoint[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }
  return d
}

export interface AnimatedMiniSparklineProps {
  data: number[]
  color: string
  className?: string
  active?: boolean
  theme?: ChartThemeId
}

/**
 * Animated Soft Modern Fintech KPI sparkline:
 * - Smooth cubic spline draw-in (`pathLength`) with diffused gradient fill
 * - Refined steady-baseline treatment when all values match (no sharp rectangular block)
 * - Living terminal telemetry pulse beacon & interactive pointer scrub readout
 */
export const AnimatedMiniSparkline: React.FC<AnimatedMiniSparklineProps> = ({
  data,
  color,
  className,
  active = false,
  theme = 'light',
}) => {
  const gradId = useId().replace(/:/g, '')
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const animate = resolveChartAnimation()

  if (!data || data.length === 0) return null

  const width = 112
  const height = 44
  const padX = 7
  const padTop = 9
  const padBottom = 8

  const minVal = Math.min(...data)
  const maxVal = Math.max(...data)
  const isFlat = maxVal === minVal

  const points: SparkPoint[] = data.map((val, idx) => {
    const x =
      data.length === 1
        ? width - padX
        : padX + (idx / (data.length - 1)) * (width - padX * 2)
    const y = isFlat
      ? height * 0.56
      : padTop + (1 - (val - minVal) / (maxVal - minVal)) * (height - padTop - padBottom)
    return { x, y, val }
  })

  const lineD = buildSmoothSparklinePath(points)
  const firstPt = points[0]
  const lastPt = points[points.length - 1]
  const areaD =
    points.length > 1
      ? `${lineD} L ${lastPt.x.toFixed(2)} ${height} L ${firstPt.x.toFixed(2)} ${height} Z`
      : ''

  const activePoint = hoverIdx !== null && hoverIdx < points.length ? points[hoverIdx] : null
  const beaconPoint = activePoint || lastPt
  const isFocused = Boolean(active || hoverIdx !== null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (points.length <= 1) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const nearestIdx = Math.round(ratio * (points.length - 1))
    setHoverIdx(nearestIdx)
  }

  return (
    <div
      className={`relative select-none ${className || 'w-24 h-12'}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverIdx(null)}
    >
      {/* Interactive scrub readout pill */}
      <AnimatePresence>
        {activePoint && (
          <motion.div
            key={`scrub-${hoverIdx}`}
            initial={{ opacity: 0, y: 4, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.92 }}
            transition={{ duration: 0.14 }}
            className="absolute -top-6 right-0 z-20 pointer-events-none px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shadow-md border"
            style={{
              backgroundColor: theme === 'dark' ? '#1F211F' : '#111111',
              color: '#FFFFFF',
              borderColor: theme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,17,0.12)',
            }}
          >
            {activePoint.val}
          </motion.div>
        )}
      </AnimatePresence>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`spark-fill-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={isFlat ? 0.16 : isFocused ? 0.34 : 0.24} />
            <stop offset="70%" stopColor={color} stopOpacity={isFlat ? 0.04 : 0.07} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`spark-shimmer-${gradId}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity={0} />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity={theme === 'dark' ? 0.22 : 0.45} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
          {areaD && (
            <clipPath id={`spark-clip-${gradId}`}>
              <path d={areaD} />
            </clipPath>
          )}
        </defs>

        {/* Subtle reference baseline rail */}
        <line
          x1={padX}
          y1={height * 0.56}
          x2={width - padX}
          y2={height * 0.56}
          stroke={theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(17,17,17,0.06)'}
          strokeWidth={1}
          strokeDasharray="2.5 3"
        />

        {/* Soft gradient area under spline */}
        {areaD && (
          <motion.path
            d={areaD}
            fill={`url(#spark-fill-${gradId})`}
            initial={animate ? { opacity: 0 } : false}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: '-20px' }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        )}

        {/* Ambient horizontal shimmer wave clipped inside filled curve */}
        {animate && areaD && (
          <g clipPath={`url(#spark-clip-${gradId})`}>
            <motion.rect
              x={-width * 0.45}
              y={0}
              width={width * 0.45}
              height={height}
              fill={`url(#spark-shimmer-${gradId})`}
              animate={{ x: [-width * 0.5, width * 1.15] }}
              transition={{
                duration: isFocused ? 1.8 : 3.4,
                repeat: Infinity,
                repeatDelay: isFocused ? 1.0 : 2.6,
                ease: 'easeInOut',
              }}
            />
          </g>
        )}

        {/* Animated spline stroke draw-in */}
        {points.length > 1 && (
          <motion.path
            d={lineD}
            fill="none"
            stroke={color}
            strokeWidth={isFocused ? 2.4 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={animate ? { pathLength: 0, opacity: 0.35 } : false}
            whileInView={{ pathLength: 1, opacity: 1 }}
            viewport={{ once: true, margin: '-20px' }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.3, 1] }}
            style={{ transition: 'stroke-width 200ms ease' }}
          />
        )}

        {/* Interactive vertical crosshair & intermediate milestone dots on scrub */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={6}
            x2={activePoint.x}
            y2={height - 2}
            stroke={color}
            strokeOpacity={0.45}
            strokeWidth={1}
            strokeDasharray="2 2"
          />
        )}

        {isFocused &&
          points.length > 1 &&
          points.map((pt, idx) => (
            <circle
              key={`pt-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r={hoverIdx === idx ? 3.2 : 1.7}
              fill={hoverIdx === idx ? (theme === 'dark' ? '#DDF53A' : '#111111') : color}
              opacity={hoverIdx === idx ? 1 : 0.5}
            />
          ))}

        {/* Living pulse radar ring on latest / active telemetry node */}
        {animate && (
          <motion.circle
            cx={beaconPoint.x}
            cy={beaconPoint.y}
            r={3.2}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            animate={{ scale: [1, 2.35], opacity: [0.65, 0] }}
            transition={{ duration: isFocused ? 1.4 : 2.3, repeat: Infinity, ease: 'easeOut' }}
            style={{ transformOrigin: `${beaconPoint.x}px ${beaconPoint.y}px` }}
          />
        )}

        {/* Terminal / active data point node */}
        <circle
          cx={beaconPoint.x}
          cy={beaconPoint.y}
          r={isFocused ? 3.6 : 2.8}
          fill={color}
          stroke={theme === 'dark' ? '#161716' : '#FFFFFF'}
          strokeWidth={1.5}
        />
      </svg>
    </div>
  )
}

