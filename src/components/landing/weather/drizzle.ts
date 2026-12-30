// src/components/landing/weather/drizzle.ts
// Drizzle weather module: gossamer 3-layer misty spray needles, floating suspended vapor beads,
// and delicate soft shimmer without heavy rain chaos.

import {
  drawRainState,
  initRainState,
  updateRainState,
  type RainFlavorConfig,
  type RainState,
} from './rainBase'
import {
  createSeededRng,
  rangeSeeded,
  WEATHER_BASE_SEED,
} from './seedAndNoise'
import type { WeatherEffectModule, WeatherEngineContext } from './types'

const DRIZZLE_CONFIG: RainFlavorConfig = {
  id: 'drizzle',
  seedOffset: 202,
  baseCount: 108,
  speedRange: [5.2, 8.8],
  lengthRange: [8, 15],
  widthRange: [0.7, 1.15],
  opacityRange: [0.22, 0.5],
  windSensitivity: 0.65,
  enableWetSurface: false,
  enableSplashes: false,
  enableEdgeDroplets: false,
}

interface VaporBead {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  opacity: number
  phase: number
}

export interface DrizzleDetailedState {
  rain: RainState
  beads: VaporBead[]
}

function buildVaporBeads(ctx: WeatherEngineContext): VaporBead[] {
  const rng = createSeededRng((WEATHER_BASE_SEED + 2202) >>> 0)
  const count = Math.max(8, Math.round(24 * ctx.intensity * ctx.quality.particleMultiplier))
  const w = Math.max(1, ctx.width)
  const h = Math.max(1, ctx.height)
  const beads: VaporBead[] = []
  for (let i = 0; i < count; i++) {
    beads.push({
      x: rng() * w,
      y: rng() * h,
      vx: rangeSeeded(rng, -0.25, 0.35),
      vy: rangeSeeded(rng, 0.45, 1.25),
      radius: rangeSeeded(rng, 1.0, 2.2),
      opacity: rangeSeeded(rng, 0.14, 0.32),
      phase: rng() * Math.PI * 2,
    })
  }
  return beads
}

export const drizzleModule: WeatherEffectModule<DrizzleDetailedState> = {
  id: 'drizzle',

  init(ctx: WeatherEngineContext): DrizzleDetailedState {
    return {
      rain: initRainState(DRIZZLE_CONFIG, ctx),
      beads: buildVaporBeads(ctx),
    }
  },

  update(state: DrizzleDetailedState, ctx: WeatherEngineContext): void {
    updateRainState(state.rain, ctx)
    const dtFactor = Math.min(2.4, ctx.dt * 60)
    const w = Math.max(1, ctx.width)
    const h = Math.max(1, ctx.height)
    const windShift = ctx.wind.velocity * 0.55

    for (let i = 0; i < state.beads.length; i++) {
      const b = state.beads[i]
      b.phase += ctx.dt * 2.1
      b.x += (b.vx + windShift + Math.sin(b.phase) * 0.25) * dtFactor
      b.y += b.vy * dtFactor
      if (b.y > h + 8) {
        b.y = -8
        b.x = (b.x + w) % w
      }
      if (b.x < -12) b.x += w + 24
      else if (b.x > w + 12) b.x -= w + 24
    }
  },

  draw(
    canvasCtx: CanvasRenderingContext2D,
    state: DrizzleDetailedState,
    ctx: WeatherEngineContext
  ): void {
    drawRainState(canvasCtx, state.rain, ctx)

    const { isDark, parallax, sprites } = ctx
    const sprite = isDark ? sprites.snowFlakeDark : sprites.snowFlakeLight
    canvasCtx.save()
    for (let i = 0; i < state.beads.length; i++) {
      const b = state.beads[i]
      const x = b.x + parallax.pointerX * 8
      const y = b.y + parallax.pointerY * 6
      if (sprite) {
        canvasCtx.globalAlpha = b.opacity * 0.75
        const r = b.radius * 2.2
        canvasCtx.drawImage(sprite, x - r, y - r, r * 2, r * 2)
      } else {
        canvasCtx.fillStyle = isDark
          ? `rgba(186, 216, 252, ${b.opacity.toFixed(3)})`
          : `rgba(92, 140, 198, ${(b.opacity * 0.85).toFixed(3)})`
        canvasCtx.beginPath()
        canvasCtx.arc(x, y, b.radius, 0, Math.PI * 2)
        canvasCtx.fill()
      }
    }
    canvasCtx.restore()
  },
}
