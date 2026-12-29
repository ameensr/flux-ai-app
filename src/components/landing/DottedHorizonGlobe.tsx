import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

type LonLat = [number, number]

// High-detail coastline polygons (lon, lat in degrees) for Great Britain, Ireland, mainland Europe & Scandinavia
const POLYGONS: Array<{ id: string; poly: LonLat[] }> = [
  {
    id: 'gb',
    poly: [
      [-5.6, 50.1], [-3.5, 50.3], [-1.2, 50.6], [1.4, 51.1], [1.7, 52.5],
      [0.3, 53.1], [-0.1, 53.6], [-1.5, 55.2], [-2.1, 56.1], [-1.8, 57.6],
      [-3.2, 58.6], [-5.1, 58.5], [-5.8, 57.2], [-5.4, 55.6], [-4.6, 54.8],
      [-3.1, 53.4], [-4.6, 53.3], [-5.2, 51.8], [-3.2, 51.4], [-5.1, 50.9],
    ],
  },
  {
    id: 'ireland',
    poly: [
      [-9.8, 51.5], [-8.2, 51.9], [-6.3, 52.2], [-6.0, 53.4], [-5.5, 54.6],
      [-6.5, 55.2], [-8.4, 55.1], [-9.9, 54.2], [-9.6, 52.8], [-10.3, 52.1],
    ],
  },
  {
    id: 'mainland',
    poly: [
      [-9.3, 38.7], [-9.0, 42.9], [-6.5, 43.6], [-1.8, 43.4],
      [-1.3, 45.8], [-4.6, 48.4], [-1.9, 48.7], [-1.6, 49.7], [0.2, 49.5], [1.7, 50.9],
      [3.4, 51.4], [4.9, 53.0], [7.2, 53.6], [8.6, 54.0],
      [8.1, 57.1], [10.6, 57.7], [10.8, 55.5], [12.5, 55.9], [12.1, 54.2],
      [14.2, 53.9], [18.6, 54.5], [21.0, 55.8], [24.0, 57.0], [24.8, 59.4], [28.5, 60.1],
      [36.0, 62.0], [38.0, 45.0], [29.0, 41.2], [26.0, 40.5], [23.8, 38.0], [21.5, 37.0],
      [20.2, 39.8], [18.5, 41.5], [14.0, 45.6],
      [12.5, 44.2], [14.5, 42.5], [18.4, 40.1], [15.8, 38.1], [14.2, 40.8],
      [12.1, 41.9], [9.2, 44.4],
      [6.8, 43.3], [3.2, 43.0], [2.1, 41.4], [-0.4, 39.4], [-2.1, 36.8], [-5.5, 36.1], [-8.9, 37.0],
    ],
  },
  {
    id: 'scandinavia',
    poly: [
      [5.1, 59.0], [5.0, 61.5], [7.8, 63.8], [12.5, 66.2], [17.0, 68.5],
      [25.5, 70.8], [30.5, 70.0], [29.5, 64.5], [26.5, 60.5], [21.5, 60.5],
      [18.5, 60.0], [17.8, 58.6], [14.5, 56.1], [12.8, 55.6], [11.9, 57.7], [9.8, 59.1],
    ],
  },
  {
    id: 'sicily',
    poly: [
      [12.4, 37.8], [15.6, 38.2], [15.1, 36.7], [13.5, 37.1],
    ],
  },
  {
    id: 'iceland',
    poly: [
      [-24.2, 65.5], [-21.5, 66.3], [-15.2, 66.2], [-14.0, 64.8], [-20.5, 63.6], [-23.8, 64.1],
    ],
  },
  {
    id: 'north_africa',
    poly: [
      [-9.5, 30.0], [-7.5, 33.8], [-5.4, 35.8], [0.0, 35.9], [6.5, 36.9],
      [10.8, 36.9], [11.5, 33.0], [20.0, 32.0], [28.0, 31.2], [28.0, 25.0], [-10.0, 25.0],
    ],
  },
]

function pointInPoly(lon: number, lat: number, poly: LonLat[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0]
    const yi = poly[i][1]
    const xj = poly[j][0]
    const yj = poly[j][1]
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

interface LandColumn {
  x: number
  y: number
  z: number
  accent: number
  extraHeight: number
  phase: number
}

const STEP_LAT_DEG = 0.44
const STEP_LAT_RAD = (STEP_LAT_DEG * Math.PI) / 180

function buildContinentColumns(): LandColumn[] {
  const cols: LandColumn[] = []
  const DEG = Math.PI / 180
  // Center horizontally around -1.2° lon so Great Britain aligns cleanly below center axis
  const centerLon = -1.2
  const centerLat = 49.5

  let rowIdx = 0
  for (let lat = 28; lat <= 70; lat += STEP_LAT_DEG) {
    rowIdx++
    const cosLat = Math.max(0.28, Math.cos(lat * DEG))
    const stepLon = STEP_LAT_DEG / cosLat
    const offsetLon = (rowIdx % 2) * (stepLon * 0.5)

    for (let lon = -28 + offsetLon; lon <= 38; lon += stepLon) {
      let hitId: string | null = null
      for (const p of POLYGONS) {
        if (pointInPoly(lon, lat, p.poly)) {
          hitId = p.id
          break
        }
      }
      if (!hitId) continue

      let accent = 0
      let extraHeight = 0
      if (hitId === 'gb') {
        accent = 1
        extraHeight = 1
      } else if (hitId === 'mainland') {
        const dLon = (lon - 1.2) / 5.8
        const dLat = (lat - 50.5) / 3.2
        const dist = Math.sqrt(dLon * dLon + dLat * dLat)
        if (dist < 1.15) {
          accent = Math.max(0, 0.56 * (1 - dist / 1.15))
          extraHeight = accent * 0.45
        }
      }

      const dLonRad = (lon - centerLon) * DEG
      const latRad = lat * DEG
      const cLatRad = centerLat * DEG

      const x = Math.cos(latRad) * Math.sin(dLonRad)
      const y0 = Math.sin(latRad) * Math.cos(cLatRad) - Math.cos(latRad) * Math.sin(cLatRad) * Math.cos(dLonRad)
      const z0 = Math.sin(latRad) * Math.sin(cLatRad) + Math.cos(latRad) * Math.cos(cLatRad) * Math.cos(dLonRad)

      cols.push({
        x,
        y: y0,
        z: z0,
        accent,
        extraHeight,
        phase: lon * 0.4 + lat * 0.35,
      })
    }
  }

  return cols
}

let cachedLandColumns: LandColumn[] | null = null
function getLandColumns(): LandColumn[] {
  if (!cachedLandColumns) {
    cachedLandColumns = buildContinentColumns()
  }
  return cachedLandColumns
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = Math.max(0, Math.min(1, t))
  const r = Math.round(a[0] + (b[0] - a[0]) * c)
  const g = Math.round(a[1] + (b[1] - a[1]) * c)
  const bl = Math.round(a[2] + (b[2] - a[2]) * c)
  return `rgb(${r},${g},${bl})`
}

/**
 * Interactive 3D Sculpted Globe Horizon matching the curved landmass dome aesthetic:
 * - Soft-lit curved ocean globe arc anchored symmetrically across the lower viewport
 * - Tightly packed 3D extruded cylindrical columns forming UK, Ireland & European coastlines
 * - Highlighted centerpiece island cluster in the app's Creative Cinematic navy/slate-blue palette
 */
export const DottedHorizonGlobe: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pointerTarget = useRef({ yaw: 0, pitch: 0 })
  const pointerCurrent = useRef({ yaw: 0, pitch: 0 })
  const { theme } = useTheme()
  const prefersReduced = usePrefersReducedMotion()
  const [isVisible, setIsVisible] = useState(true) // Start visible to avoid flash
  const themeRef = useRef(theme)
  const isVisibleRef = useRef(isVisible)
  const drawStaticRef = useRef<(() => void) | null>(null)
  themeRef.current = theme
  isVisibleRef.current = isVisible

  // Pause animation when not visible (but keep initial render)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    )
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let ctx: CanvasRenderingContext2D | null = null
    try {
      ctx = canvas.getContext('2d') // Use alpha for transparency
    } catch {
      return
    }
    if (!ctx) return

    const landColumns = getLandColumns()
    let rafId = 0
    let disposed = false
    let lastFrameTime = 0
    const TARGET_FPS = prefersReduced ? 0 : 30 // Cap at 30fps for performance
    const FRAME_INTERVAL = TARGET_FPS > 0 ? 1000 / TARGET_FPS : 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
    }

    resize()
    window.addEventListener('resize', resize)

    const drawFrame = (timeMs: number) => {
      if (disposed || !ctx) return
      if (!prefersReduced && !isVisibleRef.current) {
        rafId = 0
        return
      }
      
      // Throttle to target FPS (skip if not visible, but draw at least once)
      if (!prefersReduced && isVisibleRef.current && timeMs - lastFrameTime < FRAME_INTERVAL && timeMs > 0) {
        rafId = requestAnimationFrame(drawFrame)
        return
      }
      lastFrameTime = timeMs
      
      const width = canvas.width
      const height = canvas.height
      if (width === 0 || height === 0) {
        if (!prefersReduced && isVisibleRef.current) rafId = requestAnimationFrame(drawFrame)
        return
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = width / dpr
      const h = height / dpr

      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, w, h)

      // Smooth damped pointer parallax
      pointerCurrent.current.yaw += (pointerTarget.current.yaw - pointerCurrent.current.yaw) * 0.06
      pointerCurrent.current.pitch += (pointerTarget.current.pitch - pointerCurrent.current.pitch) * 0.06

      const ambientYaw = prefersReduced ? 0 : Math.sin(timeMs * 0.00025) * 0.018
      const yaw = pointerCurrent.current.yaw + ambientYaw
      const pitchTilt = 1.09 + pointerCurrent.current.pitch

      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)
      const cosP = Math.cos(pitchTilt)
      const sinP = Math.sin(pitchTilt)

      // Wide sweeping globe radius anchored symmetrically to canvas width
      const R = Math.max(w * 1.16, 1240)
      const cx = w * 0.5
      const crestY = Math.max(18, h * 0.1) // top headroom so extruded horizon peaks never clip
      const cy = crestY + R

      const isDark = themeRef.current === 'dark'

      // 1. Draw the smooth curved ocean sphere surface
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)

      const oceanGrad = ctx.createRadialGradient(cx - w * 0.1, crestY + h * 0.18, R * 0.03, cx, crestY + R * 0.48, R * 0.65)
      if (isDark) {
        oceanGrad.addColorStop(0, '#162438')
        oceanGrad.addColorStop(0.45, '#0F1A2B')
        oceanGrad.addColorStop(1, '#080E17')
      } else {
        oceanGrad.addColorStop(0, '#F6F8FB')
        oceanGrad.addColorStop(0.5, '#EDF1F6')
        oceanGrad.addColorStop(1, '#E1E7EF')
      }
      ctx.fillStyle = oceanGrad
      ctx.fill()

      // Subtle horizon edge rim highlight
      ctx.beginPath()
      ctx.arc(cx, cy, R - 0.75, Math.PI * 1.2, Math.PI * 1.8)
      ctx.strokeStyle = isDark ? 'rgba(120, 152, 186, 0.25)' : 'rgba(255, 255, 255, 0.95)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()

      // 2. Project landmass columns proportionally to R so honeycomb packing scales cleanly at any viewport
      const spacingPx = R * STEP_LAT_RAD
      const baseColRadius = Math.min(5.6, spacingPx * 0.44)

      interface ProjectedCol {
        sx: number
        sy: number
        baseSy: number
        tiltFactor: number
        accent: number
        radius: number
        stemPx: number
      }

      const items: ProjectedCol[] = []

      for (let i = 0; i < landColumns.length; i++) {
        const col = landColumns[i]

        const rx = col.x * cosY + col.z * sinY * 0.22
        const rz0 = -col.x * sinY * 0.22 + col.z * cosY
        const ry = col.y * cosP + rz0 * sinP
        const rz = -col.y * sinP + rz0 * cosP

        if (rz < 0.04 || ry < 0.55) continue

        const baseX = cx + rx * R
        const baseY = cy - ry * R

        // Ensure column base stays inside canvas bounds cleanly
        if (baseX < -16 || baseX > w + 16 || baseY > h + 20) continue

        const breath = prefersReduced ? 0 : Math.sin(timeMs * 0.002 + col.phase) * 0.5 + 0.5
        const heightBoost = col.accent > 0.1 ? (6.2 + col.extraHeight * 9.5 + breath * 1.6) : 3.8
        const topRadiusScale = 1 + heightBoost / R

        const sx = cx + rx * R * topRadiusScale
        const sy = cy - ry * R * topRadiusScale

        const tiltFactor = Math.max(0.28, Math.min(0.82, rz * 0.96))
        const radius = baseColRadius * (0.88 + 0.18 * rz)

        items.push({
          sx,
          sy,
          baseSy: baseY,
          tiltFactor,
          accent: col.accent,
          radius,
          stemPx: Math.max(2.6, baseY - sy + 2.6),
        })
      }

      // Draw far-side (top of horizon) first so closer foreground cylinders overlap naturally
      items.sort((a, b) => a.baseSy - b.baseSy)

      const baseTop: [number, number, number] = isDark ? [34, 54, 80] : [255, 255, 255]
      const baseSide: [number, number, number] = isDark ? [20, 34, 52] : [212, 220, 232]
      const accTop: [number, number, number] = isDark ? [136, 172, 208] : [26, 56, 94]
      const accSide: [number, number, number] = isDark ? [64, 96, 132] : [15, 34, 58]

      // Calculate center of highlighted region for beam effect
      let glowCenterX = 0, glowCenterY = 0, glowCount = 0
      for (let i = 0; i < items.length; i++) {
        if (items[i].accent > 0.5) {
          glowCenterX += items[i].sx
          glowCenterY += items[i].sy
          glowCount++
        }
      }
      if (glowCount > 0) {
        glowCenterX /= glowCount
        glowCenterY /= glowCount
      }

      // Premium soft beam effect - ethereal light emanating from highlighted region
      if (glowCount > 0) {
        ctx.save()
        
        // Outer atmospheric haze
        const hazeRadius = Math.min(w, h) * 0.6
        const hazeGrad = ctx.createRadialGradient(
          glowCenterX, glowCenterY - 20, 0,
          glowCenterX, glowCenterY - 20, hazeRadius
        )
        if (isDark) {
          hazeGrad.addColorStop(0, 'rgba(100, 160, 220, 0.12)')
          hazeGrad.addColorStop(0.3, 'rgba(80, 140, 200, 0.06)')
          hazeGrad.addColorStop(0.6, 'rgba(60, 120, 180, 0.02)')
          hazeGrad.addColorStop(1, 'rgba(60, 120, 180, 0)')
        } else {
          hazeGrad.addColorStop(0, 'rgba(100, 140, 200, 0.15)')
          hazeGrad.addColorStop(0.3, 'rgba(80, 120, 180, 0.08)')
          hazeGrad.addColorStop(0.6, 'rgba(60, 100, 160, 0.03)')
          hazeGrad.addColorStop(1, 'rgba(60, 100, 160, 0)')
        }
        ctx.fillStyle = hazeGrad
        ctx.fillRect(0, 0, w, h)

        // Vertical soft beam - light pillar effect
        const beamWidth = 120
        const beamGrad = ctx.createLinearGradient(
          glowCenterX - beamWidth, 0,
          glowCenterX + beamWidth, 0
        )
        if (isDark) {
          beamGrad.addColorStop(0, 'rgba(100, 160, 220, 0)')
          beamGrad.addColorStop(0.3, 'rgba(120, 170, 230, 0.04)')
          beamGrad.addColorStop(0.5, 'rgba(140, 190, 255, 0.08)')
          beamGrad.addColorStop(0.7, 'rgba(120, 170, 230, 0.04)')
          beamGrad.addColorStop(1, 'rgba(100, 160, 220, 0)')
        } else {
          beamGrad.addColorStop(0, 'rgba(60, 100, 160, 0)')
          beamGrad.addColorStop(0.3, 'rgba(80, 120, 180, 0.06)')
          beamGrad.addColorStop(0.5, 'rgba(100, 140, 200, 0.12)')
          beamGrad.addColorStop(0.7, 'rgba(80, 120, 180, 0.06)')
          beamGrad.addColorStop(1, 'rgba(60, 100, 160, 0)')
        }
        ctx.fillStyle = beamGrad
        ctx.fillRect(glowCenterX - beamWidth, 0, beamWidth * 2, glowCenterY + 50)

        // Core glow - intense center bloom
        const coreRadius = 60
        const coreGrad = ctx.createRadialGradient(
          glowCenterX, glowCenterY - 10, 0,
          glowCenterX, glowCenterY - 10, coreRadius
        )
        if (isDark) {
          coreGrad.addColorStop(0, 'rgba(160, 200, 255, 0.25)')
          coreGrad.addColorStop(0.2, 'rgba(140, 180, 240, 0.15)')
          coreGrad.addColorStop(0.5, 'rgba(100, 150, 210, 0.06)')
          coreGrad.addColorStop(1, 'rgba(80, 130, 190, 0)')
        } else {
          coreGrad.addColorStop(0, 'rgba(80, 130, 200, 0.2)')
          coreGrad.addColorStop(0.2, 'rgba(60, 110, 180, 0.12)')
          coreGrad.addColorStop(0.5, 'rgba(40, 90, 160, 0.05)')
          coreGrad.addColorStop(1, 'rgba(40, 90, 160, 0)')
        }
        ctx.fillStyle = coreGrad
        ctx.beginPath()
        ctx.arc(glowCenterX, glowCenterY - 10, coreRadius, 0, Math.PI * 2)
        ctx.fill()

        // Animated pulse ring (subtle)
        if (!prefersReduced) {
          const pulsePhase = (timeMs * 0.001) % (Math.PI * 2)
          const pulseScale = 1 + Math.sin(pulsePhase) * 0.15
          const pulseOpacity = 0.08 + Math.sin(pulsePhase) * 0.04
          const pulseRadius = 45 * pulseScale
          
          const pulseGrad = ctx.createRadialGradient(
            glowCenterX, glowCenterY, pulseRadius * 0.7,
            glowCenterX, glowCenterY, pulseRadius
          )
          if (isDark) {
            pulseGrad.addColorStop(0, `rgba(180, 210, 255, 0)`)
            pulseGrad.addColorStop(0.5, `rgba(180, 210, 255, ${pulseOpacity})`)
            pulseGrad.addColorStop(1, `rgba(180, 210, 255, 0)`)
          } else {
            pulseGrad.addColorStop(0, `rgba(60, 100, 160, 0)`)
            pulseGrad.addColorStop(0.5, `rgba(60, 100, 160, ${pulseOpacity})`)
            pulseGrad.addColorStop(1, `rgba(60, 100, 160, 0)`)
          }
          ctx.fillStyle = pulseGrad
          ctx.beginPath()
          ctx.arc(glowCenterX, glowCenterY, pulseRadius, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.restore()
      }

      // Second pass: Draw the columns
      for (let i = 0; i < items.length; i++) {
        const p = items[i]
        const rx = p.radius
        const ry = rx * p.tiltFactor

        // Directional cast shadow on curved sphere surface
        ctx.fillStyle = isDark ? 'rgba(4, 8, 15, 0.34)' : 'rgba(15, 23, 42, 0.08)'
        ctx.beginPath()
        ctx.ellipse(p.sx + rx * 0.65, p.baseSy + ry * 0.45, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2)
        ctx.fill()

        const sideColor = lerpColor(baseSide, accSide, p.accent)
        const topColor = lerpColor(baseTop, accTop, p.accent)

        // Extruded 3D cylinder stem & rounded bottom
        ctx.fillStyle = sideColor
        ctx.fillRect(p.sx - rx, p.sy, rx * 2, p.stemPx)
        ctx.beginPath()
        ctx.ellipse(p.sx, p.sy + p.stemPx, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()

        // Illuminated top disc
        ctx.fillStyle = topColor
        ctx.beginPath()
        ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()

        // Bright rim highlight for accented columns
        if (p.accent > 0.35) {
          ctx.strokeStyle = isDark ? 'rgba(180, 210, 255, 0.6)' : 'rgba(80, 120, 180, 0.5)'
          ctx.lineWidth = 1
          ctx.stroke()
        }
      }

      // Smooth bottom atmospheric fade so footer sits crisply at page bottom
      const bottomMask = ctx.createLinearGradient(0, h * 0.78, 0, h)
      bottomMask.addColorStop(0, 'rgba(0,0,0,0)')
      bottomMask.addColorStop(1, isDark ? 'rgba(9,15,24,0.92)' : 'rgba(247,249,252,0.92)')
      ctx.fillStyle = bottomMask
      ctx.fillRect(0, h * 0.78, w, h * 0.22)

      ctx.restore()

      // Continue animation only if visible and not reduced motion
      if (!prefersReduced && isVisibleRef.current) {
        rafId = requestAnimationFrame(drawFrame)
      } else {
        rafId = 0
      }
    }

    drawStaticRef.current = () => {
      if (!disposed && !rafId) {
        if (prefersReduced || !isVisibleRef.current) {
          drawFrame(0)
        } else {
          rafId = requestAnimationFrame(drawFrame)
        }
      }
    }

    // Draw initial static frame immediately
    drawFrame(0)
    
    // Start animation loop only if not reduced motion and visible
    if (!prefersReduced && isVisibleRef.current) {
      rafId = requestAnimationFrame(drawFrame)
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
      pointerTarget.current = {
        yaw: Math.max(-0.16, Math.min(0.16, nx * 0.12)),
        pitch: Math.max(-0.07, Math.min(0.07, ny * 0.05)),
      }
    }

    const onPointerLeave = () => {
      pointerTarget.current = { yaw: 0, pitch: 0 }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    canvas.addEventListener('pointerleave', onPointerLeave)

    return () => {
      disposed = true
      drawStaticRef.current = null
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [prefersReduced])

  // Redraw / resume loop when theme or visibility changes without rebinding DOM listeners
  useEffect(() => {
    drawStaticRef.current?.()
  }, [theme, isVisible])

  return (
    <div
      className={`relative w-full overflow-hidden pointer-events-auto ${className}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
}
