// src/components/landing/weather/mistBase.ts
// Shared 3-layer sculpted mist & fog banks with stratified vapor ribbons and hazy lamp cones.

import { drawHalfResLightBeams } from './atmosphere'
import {
  createSeededRng,
  DEPTH_LAYERS,
  getLayerParallaxOffset,
  rangeSeeded,
  valueNoise2D,
  WEATHER_BASE_SEED,
} from './seedAndNoise'
import type { DepthLayer, WeatherEngineContext } from './types'

export interface MistPuff {
  x: number
  y: number
  vx: number
  radius: number
  opacity: number
  layer: DepthLayer
  layerIdx: number
}

export interface MistRibbon {
  yRatio: number
  heightRatio: number
  speed: number
  phase: number
  opacity: number
}

export interface MistFlavorConfig {
  mode: 'mist' | 'fog'
  seedOffset: number
  baseCount: number
  speedRange: [number, number]
  radiusRange: [number, number]
  opacityRange: [number, number]
  windSensitivity: number
}

export interface MistState {
  config: MistFlavorConfig
  puffs: MistPuff[]
  ribbons: MistRibbon[]
  lastWidth: number
  lastQualityKey: string
}

function buildPuffs(config: MistFlavorConfig, ctx: WeatherEngineContext): MistPuff[] {
  const total = Math.max(
    6,
    Math.round(config.baseCount * ctx.intensity * ctx.quality.particleMultiplier)
  )
  const puffs: MistPuff[] = []
  const w = Math.max(1, ctx.width)
  const h = Math.max(1, ctx.height)

  DEPTH_LAYERS.forEach((profile, layerIdx) => {
    const rng = createSeededRng(
      (WEATHER_BASE_SEED + config.seedOffset + layerIdx * 997) >>> 0
    )
    const count = Math.max(2, Math.round(total * profile.countShare))
    for (let i = 0; i < count; i++) {
      // Keep heavier puffs in lower & upper bands or side edges so center hero text remains crisp
      const onLowerBand = i % 2 === 0
      const y = onLowerBand ? h * (0.64 + rng() * 0.36) : h * (0.08 + rng() * 0.24)
      puffs.push({
        x: rng() * w,
        y,
        vx: rangeSeeded(rng, config.speedRange[0], config.speedRange[1]) * profile.speedScale,
        radius:
          rangeSeeded(rng, config.radiusRange[0], config.radiusRange[1]) *
          (0.82 + profile.sizeScale * 0.25),
        opacity:
          rangeSeeded(rng, config.opacityRange[0], config.opacityRange[1]) *
          profile.opacityScale,
        layer: profile.layer,
        layerIdx,
      })
    }
  })

  return puffs
}

function buildRibbons(config: MistFlavorConfig): MistRibbon[] {
  const rng = createSeededRng((WEATHER_BASE_SEED + config.seedOffset + 1901) >>> 0)
  const count = config.mode === 'fog' ? 4 : 3
  const ribbons: MistRibbon[] = []
  for (let i = 0; i < count; i++) {
    ribbons.push({
      yRatio: 0.66 + i * 0.085,
      heightRatio: config.mode === 'fog' ? 0.14 : 0.1,
      speed: rangeSeeded(rng, 0.22, 0.45),
      phase: rng() * 10,
      opacity: config.mode === 'fog' ? rangeSeeded(rng, 0.055, 0.095) : rangeSeeded(rng, 0.038, 0.07),
    })
  }
  return ribbons
}

export function initMistState(
  config: MistFlavorConfig,
  ctx: WeatherEngineContext
): MistState {
  return {
    config,
    puffs: buildPuffs(config, ctx),
    ribbons: buildRibbons(config),
    lastWidth: ctx.width,
    lastQualityKey: `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`,
  }
}

export function updateMistState(state: MistState, ctx: WeatherEngineContext): void {
  const qualityKey = `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`
  if (
    state.lastQualityKey !== qualityKey ||
    Math.abs(state.lastWidth - ctx.width) > 220
  ) {
    state.puffs = buildPuffs(state.config, ctx)
    state.lastWidth = ctx.width
    state.lastQualityKey = qualityKey
  }

  const dtFactor = Math.min(2.4, ctx.dt * 60)
  const w = Math.max(1, ctx.width)
  const windShift = ctx.wind.velocity * state.config.windSensitivity

  for (let i = 0; i < state.puffs.length; i++) {
    const p = state.puffs[i]
    const layerWind = windShift * (0.55 + p.layerIdx * 0.35)
    p.x += (p.vx + layerWind) * dtFactor
    if (p.x > w + p.radius) {
      p.x = -p.radius
    } else if (p.x < -p.radius * 1.1) {
      p.x = w + p.radius
    }
  }

  for (let i = 0; i < state.ribbons.length; i++) {
    state.ribbons[i].phase += (state.ribbons[i].speed + windShift * 0.15) * ctx.dt
  }
}

export function drawMistState(
  canvasCtx: CanvasRenderingContext2D,
  state: MistState,
  ctx: WeatherEngineContext
): void {
  drawHalfResLightBeams(canvasCtx, state.config.mode, ctx)

  const { width, height, isDark, intensity, parallax, sprites } = ctx
  const volumeSprite = isDark
    ? sprites.cloudPuffDark ?? sprites.softGlowDark
    : sprites.cloudPuffLight ?? sprites.softGlowLight
  const offsets = [
    getLayerParallaxOffset('far', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    getLayerParallaxOffset('middle', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    getLayerParallaxOffset('near', parallax.pointerX, parallax.pointerY, parallax.scrollY),
  ]
  const color = isDark ? '186, 204, 228' : '212, 222, 236'

  canvasCtx.save()
  // Layered sculpted mist/fog banks
  for (let i = 0; i < state.puffs.length; i++) {
    const p = state.puffs[i]
    const off = offsets[p.layerIdx]
    const x = p.x + off.dx
    const y = p.y + off.dy
    const alpha = Math.min(0.22, p.opacity * (state.config.mode === 'fog' ? 1.5 : 1.15))

    if (volumeSprite) {
      canvasCtx.globalAlpha = alpha
      canvasCtx.drawImage(
        volumeSprite,
        x - p.radius * 1.15,
        y - p.radius * 0.55,
        p.radius * 2.3,
        p.radius * 1.1
      )
    } else {
      const grad = canvasCtx.createRadialGradient(x, y, 0, x, y, p.radius)
      grad.addColorStop(0, `rgba(${color}, ${alpha.toFixed(3)})`)
      grad.addColorStop(1, `rgba(${color}, 0)`)
      canvasCtx.fillStyle = grad
      canvasCtx.beginPath()
      canvasCtx.arc(x, y, p.radius, 0, Math.PI * 2)
      canvasCtx.fill()
    }
  }

  // Stratified lower horizon vapor ribbons (noise-modulated wave opacity)
  for (let i = 0; i < state.ribbons.length; i++) {
    const rb = state.ribbons[i]
    const wave = valueNoise2D(rb.phase, i * 1.9)
    const ry = rb.yRatio * height + parallax.pointerY * 5
    const rh = rb.heightRatio * height * (0.85 + wave * 0.3)
    const alpha = rb.opacity * (0.5 + intensity * 0.5) * (0.75 + wave * 0.4)
    const grad = canvasCtx.createLinearGradient(0, ry - rh * 0.5, 0, ry + rh * 0.5)
    grad.addColorStop(0, `rgba(${color}, 0)`)
    grad.addColorStop(0.5, `rgba(${color}, ${alpha.toFixed(4)})`)
    grad.addColorStop(1, `rgba(${color}, 0)`)
    canvasCtx.fillStyle = grad
    canvasCtx.fillRect(0, ry - rh * 0.5, width, rh)
  }

  canvasCtx.restore()
}
