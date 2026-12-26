import React from 'react'

type ThemeId = 'light' | 'dark'

interface ChartCalloutProps {
  viewBox?: { x?: number; y?: number; cx?: number; cy?: number }
  theme: ThemeId
  title: string
  value: string
  accent?: string
}

/**
 * Soft Modern Fintech callout pill pinned to a chart point (#111111 pill with #DDF53A lime accent).
 */
export const ChartCallout: React.FC<ChartCalloutProps> = ({ viewBox, theme, title, value, accent = '#DDF53A' }) => {
  if (!viewBox) return null
  const x = viewBox.cx ?? viewBox.x ?? 0
  const y = viewBox.cy ?? viewBox.y ?? 0
  const boxW = 112
  const boxH = 38
  const bx = x - boxW / 2
  const by = Math.max(2, y - boxH - 14)

  return (
    <g style={{ pointerEvents: 'none' }}>
      <line
        x1={x}
        y1={y - 5}
        x2={x}
        y2={by + boxH}
        stroke={theme === 'dark' ? 'rgba(245,245,243,0.35)' : 'rgba(17,17,17,0.25)'}
        strokeWidth={1.5}
        strokeDasharray="2 3"
      />
      <rect
        x={bx}
        y={by}
        width={boxW}
        height={boxH}
        rx={12}
        fill={theme === 'dark' ? '#1F211F' : '#111111'}
        stroke={theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'none'}
        strokeWidth={1}
      />
      <text x={bx + boxW / 2} y={by + 14} textAnchor="middle" fontSize={8} fontWeight={600} fill="#9E9E96" letterSpacing={0.5}>
        {title.toUpperCase()}
      </text>
      <text x={bx + boxW / 2} y={by + 28} textAnchor="middle" fontSize={12} fontWeight={700} fill={accent}>
        {value}
      </text>
    </g>
  )
}
