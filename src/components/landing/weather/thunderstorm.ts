// src/components/landing/weather/thunderstorm.ts
// Thunderstorm weather module: heavy 3-layer wind-whipped rain, upper brooding storm anvil deck
// with intracloud sheet illumination, and 3-tier jagged branching lightning (zero harsh flicker).

import {
  drawRainState,
  initRainState,
  updateRainState,
  type RainFlavorConfig,
  type RainState,
} from './rainBase'
import { createSeededRng, rangeSeeded, WEATHER_BASE_SEED } from './seedAndNoise'
import type { WeatherEffectModule, WeatherEngineContext } from './types'

const THUNDER_RAIN_CONFIG: RainFlavorConfig = {
  id: 'thunderstorm',
  seedOffset: 303,
  baseCount: 190,
  speedRange: [13, 21],
  lengthRange: [17, 32],
  widthRange: [1.25, 2.2],
  opacityRange: [0.34, 0.78],
  windSensitivity: 0.95,
  enableWetSurface: true,
  enableSplashes: true,
  enableEdgeDroplets: true,
}

export interface BoltSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  width: number
}

interface StormCloudNode {
  xRatio: number
  yRatio: number
  widthRatio: number
  heightRatio: number
  speed: number
  opacity: number
}

export interface ThunderstormState {
  rain: RainState
  stormClouds: StormCloudNode[]
  nextBoltIn: number
  boltEnvelope: number
  boltDuration: number
  boltElapsed: number
  originX: number
  originY: number
  segments: BoltSegment[]
  strikeCount: number
}

function buildStormClouds(): StormCloudNode[] {
  const rng = createSeededRng((WEATHER_BASE_SEED + 3311) >>> 0)
  const nodes: StormCloudNode[] = []
  for (let i = 0; i < 6; i++) {
    nodes.push({
      xRatio: i / 5 + (rng() - 0.5) * 0.08,
      yRatio: rangeSeeded(rng, 0.01, 0.085),
      widthRatio: rangeSeeded(rng, 0.24, 0.36),
      heightRatio: rangeSeeded(rng, 0.11, 0.17),
      speed: rangeSeeded(rng, 0.008, 0.018),
      opacity: rangeSeeded(rng, 0.26, 0.45),
    })
  }
  return nodes
}

function subdivideLightningSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  depth: number,
  rng: () => number,
  out: BoltSegment[]
): void {
  if (depth <= 0) {
    out.push({ x1, y1, x2, y2, width })
    return
  }
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  const jitter = (rng() - 0.5) * len * 0.34
  // Displace perpendicularly to mimic organic dielectric breakdown zigzags
  const nx = -dy / Math.max(1, len)
  const ny = dx / Math.max(1, len)
  const mx = (x1 + x2) * 0.5 + nx * jitter
  const my = (y1 + y2) * 0.5 + ny * jitter * 0.45
  subdivideLightningSegment(x1, y1, mx, my, width, depth - 1, rng, out)
  subdivideLightningSegment(mx, my, x2, y2, width, depth - 1, rng, out)
}

function buildBranchingBolt(
  width: number,
  height: number,
  strikeCount: number
): { originX: number; originY: number; segments: BoltSegment[] } {
  const rng = createSeededRng((WEATHER_BASE_SEED + 3030 + strikeCount * 7919) >>> 0)
  // Anchor strikes in outer upper sky thirds away from center headline readability
  const leftSide = strikeCount % 2 === 0
  const originX = leftSide
    ? width * (0.12 + rng() * 0.17)
    : width * (0.71 + rng() * 0.17)
  const originY = height * 0.01

  const segments: BoltSegment[] = []
  let cx = originX
  let cy = originY
  const trunkSteps = 6
  const targetBottom = height * (0.52 + rng() * 0.14)
  const stepY = (targetBottom - originY) / trunkSteps

  for (let i = 0; i < trunkSteps; i++) {
    const nx = cx + (rng() - 0.5) * (width * 0.06)
    const ny = cy + stepY * (0.82 + rng() * 0.34)
    const segW = Math.max(1.1, 2.8 - i * 0.28)
    subdivideLightningSegment(cx, cy, nx, ny, segW, 2, rng, segments)

    // Secondary fractal forks + fine tertiary twigs
    if (i >= 1 && i <= 4 && rng() > 0.25) {
      let bx = nx
      let by = ny
      const branchDir = rng() > 0.5 ? 1 : -1
      const branchSteps = 2
      for (let b = 0; b < branchSteps; b++) {
        const bnx = bx + branchDir * (20 + rng() * 34)
        const bny = by + 22 + rng() * 30
        const bWidth = Math.max(0.6, segW * (0.55 - b * 0.14))
        subdivideLightningSegment(bx, by, bnx, bny, bWidth, 1, rng, segments)

        if (b === 0 && rng() > 0.4) {
          subdivideLightningSegment(
            bnx,
            bny,
            bnx + branchDir * (14 + rng() * 20),
            bny + 18 + rng() * 22,
            Math.max(0.42, bWidth * 0.55),
            1,
            rng,
            segments
          )
        }

        bx = bnx
        by = bny
      }
    }

    cx = nx
    cy = ny
  }

  return { originX, originY: height * 0.09, segments }
}

export const thunderstormModule: WeatherEffectModule<ThunderstormState> = {
  id: 'thunderstorm',

  init(ctx: WeatherEngineContext): ThunderstormState {
    const initial = buildBranchingBolt(ctx.width, ctx.height, 1)
    return {
      rain: initRainState(THUNDER_RAIN_CONFIG, ctx),
      stormClouds: buildStormClouds(),
      nextBoltIn: 2.0,
      boltEnvelope: 0,
      boltDuration: 0.58,
      boltElapsed: 1,
      originX: initial.originX,
      originY: initial.originY,
      segments: initial.segments,
      strikeCount: 1,
    }
  },

  update(state: ThunderstormState, ctx: WeatherEngineContext): void {
    // Slowly drift upper storm anvil deck with gusts
    for (let i = 0; i < state.stormClouds.length; i++) {
      const sc = state.stormClouds[i]
      sc.xRatio += (sc.speed + ctx.wind.velocity * 0.012) * ctx.dt
      if (sc.xRatio > 1.18) sc.xRatio = -0.22
      else if (sc.xRatio < -0.22) sc.xRatio = 1.18
    }

    state.nextBoltIn -= ctx.dt
    if (state.nextBoltIn <= 0) {
      state.strikeCount += 1
      const bolt = buildBranchingBolt(ctx.width, ctx.height, state.strikeCount)
      state.originX = bolt.originX
      state.originY = bolt.originY
      state.segments = bolt.segments
      state.boltElapsed = 0
      state.boltDuration = 0.58
      const intervalRng = createSeededRng(WEATHER_BASE_SEED + state.strikeCount * 131)
      state.nextBoltIn = 3.8 + intervalRng() * 3.4
    }

    if (state.boltElapsed < state.boltDuration) {
      state.boltElapsed += ctx.dt
      const t = Math.min(1, state.boltElapsed / state.boltDuration)
      const rise = Math.min(1, t / 0.11)
      const tail = Math.exp(-3.2 * Math.max(0, t - 0.11))
      state.boltEnvelope = Math.max(0, rise * tail * (0.68 + ctx.intensity * 0.32))
    } else {
      state.boltEnvelope = 0
    }

    ctx.lightningGlow = state.boltEnvelope
    ctx.lightningBranches = state.boltEnvelope > 0.02 ? state.segments : []

    if (state.boltEnvelope > 0.02) {
      const topSeg = state.segments[Math.floor(state.segments.length * 0.25)]
      const lowerSeg = state.segments[Math.floor(state.segments.length * 0.65)]
      ctx.lightSources.push({
        x: topSeg ? topSeg.x1 : state.originX,
        y: topSeg ? topSeg.y1 : state.originY,
        radius: Math.max(160, ctx.width * 0.22),
        intensity: state.boltEnvelope,
        color: '205, 228, 255',
        kind: 'lightning',
      })
      if (lowerSeg) {
        ctx.lightSources.push({
          x: lowerSeg.x2,
          y: lowerSeg.y2,
          radius: Math.max(130, ctx.width * 0.16),
          intensity: state.boltEnvelope * 0.85,
          color: '190, 220, 255',
          kind: 'lightning',
        })
      }
    }

    updateRainState(state.rain, ctx)
  },

  draw(
    canvasCtx: CanvasRenderingContext2D,
    state: ThunderstormState,
    ctx: WeatherEngineContext
  ): void {
    const { width, height, isDark, intensity, parallax, sprites } = ctx

    // Draw brooding upper storm cloud deck first
    const cloudSprite = isDark ? sprites.stormCloudDark : sprites.stormCloudLight
    if (cloudSprite) {
      canvasCtx.save()
      for (let i = 0; i < state.stormClouds.length; i++) {
        const sc = state.stormClouds[i]
        const cx = sc.xRatio * width + parallax.pointerX * 6
        const cy = sc.yRatio * height + parallax.pointerY * 4
        const cw = sc.widthRatio * width
        const ch = sc.heightRatio * height
        const cloudLit =
          state.boltEnvelope > 0.02
            ? Math.max(0, 1 - Math.abs(cx - state.originX) / (width * 0.35)) * state.boltEnvelope * 0.32
            : 0
        canvasCtx.globalAlpha = Math.min(0.65, sc.opacity * (0.55 + intensity * 0.45) + cloudLit)
        canvasCtx.drawImage(cloudSprite, cx - cw * 0.5, cy - ch * 0.5, cw, ch)
      }
      canvasCtx.restore()
    }

    drawRainState(canvasCtx, state.rain, ctx)

    if (state.boltEnvelope <= 0.02 || state.segments.length === 0) return

    canvasCtx.save()
    // Localized atmospheric discharge contrast & cloud glow around bolt origin (no full-screen flash)
    const glowSprite = isDark ? sprites.softGlowDark : sprites.softGlowLight
    const glowR = Math.max(200, width * 0.26)
    if (!isDark) {
      // Subtle slate-indigo storm shadow backdrop around bolt column so core pops in Light Mode
      const backdropGrad = canvasCtx.createRadialGradient(
        state.originX,
        state.originY + height * 0.16,
        12,
        state.originX,
        state.originY + height * 0.16,
        glowR
      )
      backdropGrad.addColorStop(0, `rgba(26, 48, 86, ${(state.boltEnvelope * 0.2).toFixed(3)})`)
      backdropGrad.addColorStop(0.55, `rgba(42, 72, 118, ${(state.boltEnvelope * 0.085).toFixed(3)})`)
      backdropGrad.addColorStop(1, 'rgba(42, 72, 118, 0)')
      canvasCtx.fillStyle = backdropGrad
      canvasCtx.beginPath()
      canvasCtx.arc(state.originX, state.originY + height * 0.16, glowR, 0, Math.PI * 2)
      canvasCtx.fill()
    } else if (glowSprite) {
      canvasCtx.globalAlpha = state.boltEnvelope * 0.46
      canvasCtx.drawImage(
        glowSprite,
        state.originX - glowR,
        state.originY - glowR * 0.65,
        glowR * 2,
        glowR * 2
      )
    }

    canvasCtx.lineCap = 'round'
    canvasCtx.lineJoin = 'round'

    // Outer wide electric discharge corona
    canvasCtx.strokeStyle = isDark
      ? `rgba(162, 204, 255, ${(state.boltEnvelope * 0.36).toFixed(3)})`
      : `rgba(38, 82, 166, ${(state.boltEnvelope * 0.36).toFixed(3)})`
    for (let i = 0; i < state.segments.length; i++) {
      const seg = state.segments[i]
      canvasCtx.lineWidth = seg.width * (isDark ? 3.8 : 5.2)
      canvasCtx.beginPath()
      canvasCtx.moveTo(seg.x1, seg.y1)
      canvasCtx.lineTo(seg.x2, seg.y2)
      canvasCtx.stroke()
    }

    // Mid high-contrast electric plasma rim (especially crisp in Light Mode)
    if (!isDark) {
      canvasCtx.strokeStyle = `rgba(32, 76, 172, ${(state.boltEnvelope * 0.88).toFixed(3)})`
      for (let i = 0; i < state.segments.length; i++) {
        const seg = state.segments[i]
        canvasCtx.lineWidth = seg.width * 2.15
        canvasCtx.beginPath()
        canvasCtx.moveTo(seg.x1, seg.y1)
        canvasCtx.lineTo(seg.x2, seg.y2)
        canvasCtx.stroke()
      }
    }

    // Crisp incandescent white-cyan inner filament
    canvasCtx.strokeStyle = isDark
      ? `rgba(244, 250, 255, ${(state.boltEnvelope * 0.95).toFixed(3)})`
      : `rgba(248, 252, 255, ${(state.boltEnvelope * 0.98).toFixed(3)})`
    for (let i = 0; i < state.segments.length; i++) {
      const seg = state.segments[i]
      canvasCtx.lineWidth = isDark ? seg.width : Math.max(1.0, seg.width * 0.92)
      canvasCtx.beginPath()
      canvasCtx.moveTo(seg.x1, seg.y1)
      canvasCtx.lineTo(seg.x2, seg.y2)
      canvasCtx.stroke()
    }

    canvasCtx.restore()
  },
}
