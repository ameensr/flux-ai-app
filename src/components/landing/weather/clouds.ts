// src/components/landing/weather/clouds.ts
// Clouds weather module: 3-layer sculpted cumulus volumes synced with gusting wind
// + drifting upper-sky cloud wisps.

import {
  createSeededRng,
  DEPTH_LAYERS,
  getLayerParallaxOffset,
  rangeSeeded,
  WEATHER_BASE_SEED,
} from './seedAndNoise'
import type { DepthLayer, WeatherEffectModule, WeatherEngineContext } from './types'

export interface CloudVolume {
  x: number
  yRatio: number
  rxRatio: number
  ryRatio: number
  baseSpeed: number
  opacity: number
  layer: DepthLayer
  layerIdx: number
}

export interface CloudWisp {
  x: number
  yRatio: number
  length: number
  thickness: number
  speed: number
  opacity: number
}

export interface CloudsState {
  clouds: CloudVolume[]
  wisps: CloudWisp[]
  lastQualityKey: string
}

function buildClouds(ctx: WeatherEngineContext): { clouds: CloudVolume[]; wisps: CloudWisp[] } {
  const w = Math.max(1, ctx.width)
  const clouds: CloudVolume[] = []
  DEPTH_LAYERS.forEach((profile, layerIdx) => {
    const rng = createSeededRng((WEATHER_BASE_SEED + 707 + layerIdx * 997) >>> 0)
    const count = ctx.quality.level === 'low' ? 1 : 2
    for (let i = 0; i < count; i++) {
      clouds.push({
        x: rng() * w,
        yRatio: rangeSeeded(rng, 0.08, 0.28),
        rxRatio: rangeSeeded(rng, 0.16, 0.26) * (0.85 + profile.sizeScale * 0.15),
        ryRatio: rangeSeeded(rng, 0.09, 0.15) * (0.85 + profile.sizeScale * 0.15),
        baseSpeed: rangeSeeded(rng, 0.12, 0.28) * profile.speedScale,
        opacity: rangeSeeded(rng, 0.12, 0.22) * profile.opacityScale,
        layer: profile.layer,
        layerIdx,
      })
    }
  })

  const wisps: CloudWisp[] = []
  if (ctx.quality.enableEdgeDetails) {
    const wRng = createSeededRng((WEATHER_BASE_SEED + 777) >>> 0)
    const wispCount = ctx.quality.level === 'high' ? 6 : 4
    for (let i = 0; i < wispCount; i++) {
      wisps.push({
        x: wRng() * w,
        yRatio: rangeSeeded(wRng, 0.04, 0.19),
        length: rangeSeeded(wRng, 110, 195),
        thickness: rangeSeeded(wRng, 22, 38),
        speed: rangeSeeded(wRng, 0.26, 0.52),
        opacity: rangeSeeded(wRng, 0.07, 0.13),
      })
    }
  }

  return { clouds, wisps }
}

export const cloudsModule: WeatherEffectModule<CloudsState> = {
  id: 'clouds',

  init(ctx: WeatherEngineContext): CloudsState {
    const built = buildClouds(ctx)
    return {
      ...built,
      lastQualityKey: `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`,
    }
  },

  update(state: CloudsState, ctx: WeatherEngineContext): void {
    const qualityKey = `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`
    if (state.lastQualityKey !== qualityKey) {
      const built = buildClouds(ctx)
      state.clouds = built.clouds
      state.wisps = built.wisps
      state.lastQualityKey = qualityKey
    }

    const dtFactor = Math.min(2.4, ctx.dt * 60)
    const w = Math.max(1, ctx.width)
    const windShift = ctx.wind.velocity * 0.65

    for (let i = 0; i < state.clouds.length; i++) {
      const c = state.clouds[i]
      const margin = c.rxRatio * w
      c.x += (c.baseSpeed + windShift * (0.5 + c.layerIdx * 0.25)) * dtFactor
      if (c.x > w + margin) c.x = -margin
      else if (c.x < -margin) c.x = w + margin
    }

    for (let i = 0; i < state.wisps.length; i++) {
      const wp = state.wisps[i]
      wp.x += (wp.speed + windShift * 0.9) * dtFactor
      if (wp.x > w + wp.length) wp.x = -wp.length
      else if (wp.x < -wp.length) wp.x = w + wp.length
    }
  },

  draw(
    canvasCtx: CanvasRenderingContext2D,
    state: CloudsState,
    ctx: WeatherEngineContext
  ): void {
    const { width, height, isDark, intensity, parallax, sprites } = ctx
    const cloudSprite = isDark
      ? sprites.cloudPuffDark ?? sprites.softGlowDark
      : sprites.cloudPuffLight ?? sprites.softGlowLight
    const offsets = [
      getLayerParallaxOffset('far', parallax.pointerX, parallax.pointerY, parallax.scrollY),
      getLayerParallaxOffset('middle', parallax.pointerX, parallax.pointerY, parallax.scrollY),
      getLayerParallaxOffset('near', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    ]
    const rgb = isDark ? '120, 152, 186' : '152, 180, 212'

    canvasCtx.save()
    for (let i = 0; i < state.clouds.length; i++) {
      const c = state.clouds[i]
      const off = offsets[c.layerIdx]
      const cx = c.x + off.dx
      const cy = c.yRatio * height + off.dy
      const rx = c.rxRatio * width
      const ry = c.ryRatio * height
      const alpha = c.opacity * (0.65 + intensity * 0.5)

      if (cloudSprite) {
        canvasCtx.globalAlpha = Math.min(0.28, alpha)
        canvasCtx.drawImage(cloudSprite, cx - rx, cy - ry, rx * 2, ry * 2)
      } else {
        const grad = canvasCtx.createRadialGradient(cx, cy, 0, cx, cy, rx)
        grad.addColorStop(0, `rgba(${rgb}, ${alpha.toFixed(3)})`)
        grad.addColorStop(1, `rgba(${rgb}, 0)`)
        canvasCtx.fillStyle = grad
        canvasCtx.beginPath()
        canvasCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
        canvasCtx.fill()
      }
    }

    if (ctx.quality.enableEdgeDetails && state.wisps.length > 0) {
      const nearOff = offsets[2]
      for (let i = 0; i < state.wisps.length; i++) {
        const wp = state.wisps[i]
        const wx = wp.x + nearOff.dx
        const wy = wp.yRatio * height + nearOff.dy
        const alpha = wp.opacity * (0.6 + intensity * 0.4)
        if (cloudSprite) {
          canvasCtx.globalAlpha = alpha
          canvasCtx.drawImage(
            cloudSprite,
            wx - wp.length * 0.5,
            wy - wp.thickness * 0.5,
            wp.length,
            wp.thickness
          )
        }
      }
    }

    canvasCtx.restore()
  },
}
