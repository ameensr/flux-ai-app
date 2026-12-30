// src/components/landing/weather/clear.ts
// Clear sky module: slow-noise crepuscular sun shafts, subtle solar corona + optical lens bokeh,
// and 3-layer warm ascending peripheral dust motes away from main hero text.

import { drawHalfResLightBeams } from './atmosphere'
import {
  createSeededRng,
  DEPTH_LAYERS,
  getLayerParallaxOffset,
  rangeSeeded,
  WEATHER_BASE_SEED,
} from './seedAndNoise'
import type { DepthLayer, WeatherEffectModule, WeatherEngineContext } from './types'

export interface DustMote {
  xRatio: number
  yRatio: number
  vx: number
  vy: number
  radius: number
  opacity: number
  phase: number
  layer: DepthLayer
  layerIdx: number
}

export interface ClearState {
  motes: DustMote[]
  lastQualityKey: string
}

function buildDustMotes(ctx: WeatherEngineContext): DustMote[] {
  if (!ctx.quality.enableEdgeDetails) return []
  const total = Math.max(8, Math.round(32 * ctx.quality.particleMultiplier))
  const motes: DustMote[] = []

  DEPTH_LAYERS.forEach((profile, layerIdx) => {
    const rng = createSeededRng((WEATHER_BASE_SEED + 808 + layerIdx * 997) >>> 0)
    const count = Math.max(2, Math.round(total * profile.countShare))
    for (let i = 0; i < count; i++) {
      // Keep dust motes gently in peripheral sky zones away from hero headline & CTA buttons
      const onSides = i % 3 !== 0
      const xRatio = onSides
        ? i % 2 === 0
          ? rangeSeeded(rng, 0.03, 0.24)
          : rangeSeeded(rng, 0.76, 0.97)
        : rangeSeeded(rng, 0.14, 0.86)
      const yRatio = onSides ? rng() : i % 2 === 0 ? rangeSeeded(rng, 0.03, 0.18) : rangeSeeded(rng, 0.82, 0.96)

      motes.push({
        xRatio,
        yRatio,
        vx: rangeSeeded(rng, -0.008, 0.008) * profile.speedScale,
        vy: rangeSeeded(rng, -0.015, -0.005) * profile.speedScale,
        radius: rangeSeeded(rng, 1.3, 2.8) * profile.sizeScale,
        opacity: rangeSeeded(rng, 0.16, 0.42) * profile.opacityScale,
        phase: rng() * Math.PI * 2,
        layer: profile.layer,
        layerIdx,
      })
    }
  })

  return motes
}

export const clearModule: WeatherEffectModule<ClearState> = {
  id: 'clear',

  init(ctx: WeatherEngineContext): ClearState {
    return {
      motes: buildDustMotes(ctx),
      lastQualityKey: `${ctx.quality.level}`,
    }
  },

  update(state: ClearState, ctx: WeatherEngineContext): void {
    const qualityKey = `${ctx.quality.level}`
    if (state.lastQualityKey !== qualityKey) {
      state.motes = buildDustMotes(ctx)
      state.lastQualityKey = qualityKey
    }

    // Upper-right solar corona light source for bloom & illumination
    ctx.lightSources.push({
      x: ctx.width * 0.78 + ctx.parallax.pointerX * 10,
      y: ctx.height * 0.04,
      radius: Math.max(135, ctx.width * 0.17),
      intensity: 0.46 + ctx.intensity * 0.25,
      color: '252, 224, 168',
      kind: 'sun',
    })

    for (let i = 0; i < state.motes.length; i++) {
      const m = state.motes[i]
      m.phase += ctx.dt * 1.15
      m.xRatio += (m.vx + Math.sin(m.phase) * 0.004) * ctx.dt
      m.yRatio += m.vy * ctx.dt

      if (m.yRatio < -0.03) m.yRatio = 1.02
      if (m.xRatio < -0.03) m.xRatio = 1.02
      else if (m.xRatio > 1.03) m.xRatio = -0.02
    }
  },

  draw(
    canvasCtx: CanvasRenderingContext2D,
    state: ClearState,
    ctx: WeatherEngineContext
  ): void {
    drawHalfResLightBeams(canvasCtx, 'clear', ctx)

    const { width, height, isDark, intensity, parallax, sprites } = ctx

    // Subtle upper-right solar corona & diagonal optical lens flare glints (kept delicate)
    const moteSprite = isDark
      ? sprites.sunMoteDark ?? sprites.softGlowDark
      : sprites.sunMoteLight ?? sprites.softGlowLight
    if (moteSprite) {
      const sx = width * 0.78 + parallax.pointerX * 10
      const sy = height * 0.04 + parallax.pointerY * 6
      const coronaR = Math.min(width, height) * 0.22
      canvasCtx.save()
      canvasCtx.globalAlpha = (isDark ? 0.18 : 0.24) * (0.6 + intensity * 0.4)
      canvasCtx.drawImage(moteSprite, sx - coronaR, sy - coronaR, coronaR * 2, coronaR * 2)

      // Faint secondary optical bokeh discs along upper-right diagonal (strictly clear of hero headline)
      const flares = [
        { t: 0.16, r: 18, a: 0.09 },
        { t: 0.28, r: 11, a: 0.07 },
      ]
      const dx = width * 0.5 - sx
      const dy = height * 0.5 - sy
      for (let f = 0; f < flares.length; f++) {
        const fl = flares[f]
        const fx = sx + dx * fl.t
        const fy = sy + dy * fl.t
        canvasCtx.globalAlpha = fl.a * (0.6 + intensity * 0.4)
        canvasCtx.drawImage(moteSprite, fx - fl.r, fy - fl.r, fl.r * 2, fl.r * 2)
      }
      canvasCtx.restore()
    }

    if (!ctx.quality.enableEdgeDetails || state.motes.length === 0) return

    const offsets = [
      getLayerParallaxOffset('far', parallax.pointerX, parallax.pointerY, parallax.scrollY),
      getLayerParallaxOffset('middle', parallax.pointerX, parallax.pointerY, parallax.scrollY),
      getLayerParallaxOffset('near', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    ]
    const rgb = isDark ? '252, 226, 174' : '212, 168, 92'

    canvasCtx.save()
    for (let i = 0; i < state.motes.length; i++) {
      const m = state.motes[i]
      const off = offsets[m.layerIdx]
      const x = m.xRatio * width + off.dx
      const y = m.yRatio * height + off.dy
      const twinkle = 0.6 + 0.4 * Math.sin(m.phase * 1.6)
      const alpha = m.opacity * twinkle * (isDark ? 0.92 : 0.78)

      if (moteSprite) {
        canvasCtx.globalAlpha = alpha
        const r = m.radius * 2.2
        canvasCtx.drawImage(moteSprite, x - r, y - r, r * 2, r * 2)
      } else {
        canvasCtx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`
        canvasCtx.beginPath()
        canvasCtx.arc(x, y, m.radius, 0, Math.PI * 2)
        canvasCtx.fill()
      }
    }
    canvasCtx.restore()
  },
}
