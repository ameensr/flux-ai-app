// src/components/landing/weather/rainBase.ts
// Shared 3-layer seeded precipitation core for rain, drizzle, and thunderstorm.

import { createPuddles, drawWetSurfaceBand } from './atmosphere'
import {
  createSeededRng,
  DEPTH_LAYERS,
  getLayerParallaxOffset,
  rangeSeeded,
  WEATHER_BASE_SEED,
} from './seedAndNoise'
import type {
  DepthLayer,
  PuddleDef,
  PuddleRipple,
  WeatherEngineContext,
  WeatherType,
} from './types'

export interface RainDrop {
  x: number
  y: number
  vx: number
  vy: number
  length: number
  width: number
  opacity: number
  blurPx: number
  layer: DepthLayer
  layerIdx: number
}

export interface RainSplash {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
}

export interface EdgeDroplet {
  xRatio: number
  y: number
  vy: number
  radius: number
  opacity: number
  tailLength: number
  side: 'left' | 'right'
}

export interface RainFlavorConfig {
  id: WeatherType
  seedOffset: number
  baseCount: number
  speedRange: [number, number]
  lengthRange: [number, number]
  widthRange: [number, number]
  opacityRange: [number, number]
  windSensitivity: number
  enableWetSurface: boolean
  enableSplashes: boolean
  enableEdgeDroplets: boolean
}

export interface RainState {
  config: RainFlavorConfig
  drops: RainDrop[]
  splashes: RainSplash[]
  puddles: PuddleDef[]
  ripples: PuddleRipple[]
  edgeDroplets: EdgeDroplet[]
  lastWidth: number
  lastHeight: number
  lastQualityKey: string
  spawnAccumulator: number
}

function buildDrops(
  config: RainFlavorConfig,
  ctx: WeatherEngineContext
): RainDrop[] {
  const count = Math.max(
    6,
    Math.round(config.baseCount * ctx.intensity * ctx.quality.particleMultiplier)
  )
  const drops: RainDrop[] = []
  const w = Math.max(1, ctx.width)
  const h = Math.max(1, ctx.height)

  DEPTH_LAYERS.forEach((profile, layerIdx) => {
    const rng = createSeededRng(
      (WEATHER_BASE_SEED + config.seedOffset + layerIdx * 997) >>> 0
    )
    const layerCount = Math.max(2, Math.round(count * profile.countShare))
    for (let i = 0; i < layerCount; i++) {
      const baseSpeed = rangeSeeded(rng, config.speedRange[0], config.speedRange[1])
      drops.push({
        x: rng() * w,
        y: rng() * h,
        vx: 0,
        vy: baseSpeed * profile.speedScale,
        length: rangeSeeded(rng, config.lengthRange[0], config.lengthRange[1]) * profile.sizeScale,
        width: rangeSeeded(rng, config.widthRange[0], config.widthRange[1]) * profile.sizeScale,
        opacity:
          rangeSeeded(rng, config.opacityRange[0], config.opacityRange[1]) *
          profile.opacityScale,
        blurPx: profile.blurPx * ctx.quality.blurMultiplier,
        layer: profile.layer,
        layerIdx,
      })
    }
  })

  return drops
}

function buildEdgeDroplets(
  config: RainFlavorConfig,
  ctx: WeatherEngineContext
): EdgeDroplet[] {
  if (!config.enableEdgeDroplets || !ctx.quality.enableEdgeDetails) return []
  const rng = createSeededRng((WEATHER_BASE_SEED + config.seedOffset + 4211) >>> 0)
  const count = ctx.quality.level === 'high' ? 8 : 5
  const h = Math.max(1, ctx.height)
  const droplets: EdgeDroplet[] = []
  for (let i = 0; i < count; i++) {
    const side: 'left' | 'right' = i % 2 === 0 ? 'left' : 'right'
    // Keep strictly within outer 7% edges away from center heading & buttons
    const xRatio =
      side === 'left' ? rangeSeeded(rng, 0.012, 0.065) : rangeSeeded(rng, 0.935, 0.988)
    droplets.push({
      xRatio,
      y: rng() * h,
      vy: rangeSeeded(rng, 18, 42),
      radius: rangeSeeded(rng, 1.8, 3.2),
      opacity: rangeSeeded(rng, 0.16, 0.34),
      tailLength: rangeSeeded(rng, 18, 44),
      side,
    })
  }
  return droplets
}

export function initRainState(
  config: RainFlavorConfig,
  ctx: WeatherEngineContext
): RainState {
  const qualityKey = `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`
  return {
    config,
    drops: buildDrops(config, ctx),
    splashes: [],
    puddles: config.enableWetSurface
      ? createPuddles(ctx.quality.puddleCount, WEATHER_BASE_SEED + config.seedOffset)
      : [],
    ripples: [],
    edgeDroplets: buildEdgeDroplets(config, ctx),
    lastWidth: ctx.width,
    lastHeight: ctx.height,
    lastQualityKey: qualityKey,
    spawnAccumulator: 0,
  }
}

export function updateRainState(
  state: RainState,
  ctx: WeatherEngineContext
): void {
  const qualityKey = `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`
  if (
    state.lastQualityKey !== qualityKey ||
    Math.abs(state.lastWidth - ctx.width) > 220
  ) {
    state.drops = buildDrops(state.config, ctx)
    state.puddles = state.config.enableWetSurface
      ? createPuddles(ctx.quality.puddleCount, WEATHER_BASE_SEED + state.config.seedOffset)
      : []
    state.edgeDroplets = buildEdgeDroplets(state.config, ctx)
    state.lastWidth = ctx.width
    state.lastHeight = ctx.height
    state.lastQualityKey = qualityKey
  }

  const dtFactor = Math.min(2.4, ctx.dt * 60)
  const w = Math.max(1, ctx.width)
  const h = Math.max(1, ctx.height)
  const surfaceY = state.config.enableWetSurface && ctx.quality.enableWetSurface ? h * 0.925 : h
  const reflectThresholdY = h * 0.72
  const windForce = ctx.wind.velocity * state.config.windSensitivity
  const layerWindFactors = [
    windForce * 0.65 * 0.14,
    windForce * 0.9 * 0.14,
    windForce * 1.15 * 0.14,
  ]
  const puddles = state.puddles
  const canRipple = state.config.enableSplashes && ctx.quality.enableRipples
  const puddleCount = puddles.length
  const puddleMinX: number[] = []
  const puddleMaxX: number[] = []
  const puddleCy: number[] = []
  for (let p = 0; p < puddleCount; p++) {
    const cx = puddles[p].cxRatio * w
    const rx = puddles[p].rxRatio * w
    puddleMinX.push(cx - rx)
    puddleMaxX.push(cx + rx)
    puddleCy.push(puddles[p].cyRatio * h)
  }

  ctx.dropReflections.length = 0

  for (let i = 0; i < state.drops.length; i++) {
    const d = state.drops[i]
    d.vx = layerWindFactors[d.layerIdx] * d.vy
    d.x += d.vx * dtFactor
    d.y += d.vy * dtFactor

    if (d.x < -30) d.x += w + 60
    else if (d.x > w + 30) d.x -= w + 60

    if (d.y > reflectThresholdY) {
      ctx.dropReflections.push({
        x: d.x,
        y: d.y,
        length: d.length,
        alpha: d.opacity,
        width: d.width,
      })
    }

    if (d.y > surfaceY) {
      if (canRipple && d.layerIdx !== 0) {
        if (i % 6 === 0 && state.splashes.length < 32) {
          // V-shaped twin upward spray droplets on surface impact
          const splashSize = Math.max(0.85, d.width * 0.85)
          state.splashes.push(
            {
              x: d.x,
              y: surfaceY,
              vx: -1.1 - (i % 3) * 0.28,
              vy: -(1.5 + (i % 3) * 0.4),
              life: 0,
              maxLife: 0.2 + (i % 3) * 0.04,
              size: splashSize,
            },
            {
              x: d.x,
              y: surfaceY,
              vx: 1.1 + (i % 2) * 0.3,
              vy: -(1.4 + (i % 2) * 0.45),
              life: 0,
              maxLife: 0.2 + (i % 2) * 0.04,
              size: splashSize * 0.85,
            }
          )
        }
        if (puddleCount > 0 && state.ripples.length < 22 && i % 5 === 0) {
          for (let p = 0; p < puddleCount; p++) {
            if (d.x >= puddleMinX[p] && d.x <= puddleMaxX[p]) {
              state.ripples.push({
                x: d.x,
                y: puddleCy[p],
                radius: 1.5,
                maxRadius: 15 + (i % 4) * 4,
                alpha: 0.42,
                speed: 28 + (i % 3) * 6,
              })
              break
            }
          }
        }
      }

      d.y = -d.length - ((i * 17) % 45)
      d.x = (d.x + ((i * 73) % 120) - 60 + w) % w
    }
  }

  // Update splashes
  for (let i = state.splashes.length - 1; i >= 0; i--) {
    const s = state.splashes[i]
    s.life += ctx.dt
    s.x += s.vx * dtFactor
    s.y += s.vy * dtFactor
    s.vy += 0.22 * dtFactor
    if (s.life >= s.maxLife) {
      state.splashes.splice(i, 1)
    }
  }

  // Update puddle ripple rings
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const r = state.ripples[i]
    r.radius += r.speed * ctx.dt
    const progress = r.radius / r.maxRadius
    r.alpha = Math.max(0, 0.36 * (1 - progress))
    if (r.radius >= r.maxRadius) {
      state.ripples.splice(i, 1)
    }
  }

  // Update edge screen droplets (Step 9)
  for (let i = 0; i < state.edgeDroplets.length; i++) {
    const ed = state.edgeDroplets[i]
    const pulse = 0.45 + 0.55 * Math.max(0, Math.sin(ctx.time * 0.9 + i * 1.7))
    ed.y += ed.vy * pulse * ctx.dt
    if (ed.y > h + ed.tailLength) {
      ed.y = -ed.tailLength
    }
  }
}

export function drawRainState(
  canvasCtx: CanvasRenderingContext2D,
  state: RainState,
  ctx: WeatherEngineContext
): void {
  if (state.config.enableWetSurface) {
    drawWetSurfaceBand(canvasCtx, state.puddles, state.ripples, ctx)
  }

  const { isDark, lightningGlow, lightSources, parallax, sprites } = ctx
  const dropSprite = isDark ? sprites.taperedDropDark : sprites.taperedDropLight
  const bokehSprite = isDark ? sprites.taperedDropBokehDark : sprites.taperedDropBokehLight
  const litSprite = isDark ? sprites.taperedDropLit : sprites.taperedDropLight
  const fallbackRgb = isDark ? '176, 210, 252' : '74, 128, 198'
  const litRgb = isDark ? '240, 248, 255' : '42, 92, 174'

  // Precompute parallax offsets per depth layer
  const offsets: Array<{ dx: number; dy: number }> = [
    getLayerParallaxOffset('far', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    getLayerParallaxOffset('middle', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    getLayerParallaxOffset('near', parallax.pointerX, parallax.pointerY, parallax.scrollY),
  ]

  const lightCount = lightSources.length
  const windForce = ctx.wind.velocity * state.config.windSensitivity
  // Per-layer wind tilt angle is uniform across all drops in the same layer
  const layerCos = [1, 1, 1]
  const layerSin = [0, 0, 0]
  for (let l = 0; l < 3; l++) {
    const ratio = -windForce * (0.65 + l * 0.25) * 0.14
    const ang = Math.atan(ratio)
    layerCos[l] = Math.cos(ang) * ctx.dpr
    layerSin[l] = Math.sin(ang) * ctx.dpr
  }

  // Precompute squared proximity thresholds once per frame outside the drop loop
  const preSrcMaxR: number[] = []
  const preSrcMaxRSq: number[] = []
  for (let s = 0; s < lightCount; s++) {
    const mr = lightSources[s].radius * 2.1
    preSrcMaxR.push(mr)
    preSrcMaxRSq.push(mr * mr)
  }

  if (dropSprite) {
    canvasCtx.save()
    for (let i = 0; i < state.drops.length; i++) {
      const d = state.drops[i]
      const off = offsets[d.layerIdx]
      const x = d.x + off.dx
      const y = d.y + off.dy

      let brighten = lightningGlow * 0.35
      if (lightCount > 0) {
        for (let s = 0; s < lightCount; s++) {
          const src = lightSources[s]
          const dx = x - src.x
          const dy = y - src.y
          const distSq = dx * dx + dy * dy
          if (distSq < preSrcMaxRSq[s]) {
            const proximity = 1 - Math.sqrt(distSq) / preSrcMaxR[s]
            brighten = Math.min(1, brighten + proximity * src.intensity * 0.95)
          }
        }
      }

      const alpha = Math.min(0.92, d.opacity * (isDark ? 0.9 : 0.72) + brighten * 0.42)
      const c = layerCos[d.layerIdx]
      const s = layerSin[d.layerIdx]
      canvasCtx.setTransform(c, s, -s, c, x * ctx.dpr, y * ctx.dpr)
      canvasCtx.globalAlpha = alpha
      const useBokeh = d.layerIdx === 2 && (i & 3) === 0 && bokehSprite && brighten <= 0.32
      const sprite = useBokeh
        ? bokehSprite
        : brighten > 0.32 && litSprite
          ? litSprite
          : dropSprite
      const drawW = useBokeh
        ? Math.max(4.6, d.width * 4.4)
        : Math.max(2.2, d.width * 2.6 + d.blurPx * 1.1)
      canvasCtx.drawImage(sprite, -drawW * 0.5, -d.length, drawW, d.length)
    }
    canvasCtx.restore()
  } else {
    for (let i = 0; i < state.drops.length; i++) {
      const d = state.drops[i]
      const off = offsets[d.layerIdx]
      const x = d.x + off.dx
      const y = d.y + off.dy

      let brighten = lightningGlow * 0.35
      if (lightCount > 0) {
        for (let s = 0; s < lightCount; s++) {
          const src = lightSources[s]
          const dx = x - src.x
          const dy = y - src.y
          const distSq = dx * dx + dy * dy
          if (distSq < preSrcMaxRSq[s]) {
            const proximity = 1 - Math.sqrt(distSq) / preSrcMaxR[s]
            brighten = Math.min(1, brighten + proximity * src.intensity * 0.95)
          }
        }
      }

      const alpha = Math.min(0.92, d.opacity * (isDark ? 0.9 : 0.72) + brighten * 0.42)
      canvasCtx.strokeStyle =
        brighten > 0.32
          ? `rgba(${litRgb}, ${alpha.toFixed(3)})`
          : `rgba(${fallbackRgb}, ${alpha.toFixed(3)})`
      canvasCtx.lineWidth = Math.max(0.8, d.width)
      canvasCtx.beginPath()
      canvasCtx.moveTo(x - d.vx * 1.4, y - d.length)
      canvasCtx.lineTo(x, y)
      canvasCtx.stroke()
    }
  }

  // Draw impact splashes (Step 7)
  if (state.config.enableSplashes && ctx.quality.enableRipples && state.splashes.length > 0) {
    canvasCtx.fillStyle = isDark ? 'rgba(216, 236, 255, 0.55)' : 'rgba(90, 146, 212, 0.48)'
    for (let i = 0; i < state.splashes.length; i++) {
      const s = state.splashes[i]
      const fade = Math.max(0, 1 - s.life / s.maxLife)
      canvasCtx.globalAlpha = fade * 0.65
      canvasCtx.beginPath()
      canvasCtx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
      canvasCtx.fill()
    }
    canvasCtx.globalAlpha = 1
  }

  // Draw detailed sliding glass-edge droplets with refraction rim, caustic crescent & drop shadow
  if (state.config.enableEdgeDroplets && ctx.quality.enableEdgeDetails && state.edgeDroplets.length > 0) {
    canvasCtx.save()
    for (let i = 0; i < state.edgeDroplets.length; i++) {
      const ed = state.edgeDroplets[i]
      const baseEx = ed.xRatio * ctx.width
      const ey = ed.y
      const wobble = Math.sin(ey * 0.032 + i * 2.1) * 2.4
      const ex = baseEx + wobble

      // Faint tapering water trail behind sliding bead
      canvasCtx.strokeStyle = isDark
        ? `rgba(180, 214, 250, ${(ed.opacity * 0.34).toFixed(3)})`
        : `rgba(82, 130, 190, ${(ed.opacity * 0.28).toFixed(3)})`
      canvasCtx.lineWidth = Math.max(0.75, ed.radius * 0.38)
      canvasCtx.lineCap = 'round'
      canvasCtx.beginPath()
      canvasCtx.moveTo(baseEx + Math.sin((ey - ed.tailLength) * 0.032 + i * 2.1) * 2.4, ey - ed.tailLength)
      canvasCtx.quadraticCurveTo(
        baseEx - wobble * 0.6,
        ey - ed.tailLength * 0.5,
        ex,
        ey
      )
      canvasCtx.stroke()

      // Subtle underside shadow under clinging water bead
      canvasCtx.fillStyle = isDark ? 'rgba(6, 12, 24, 0.32)' : 'rgba(42, 68, 108, 0.14)'
      canvasCtx.beginPath()
      canvasCtx.ellipse(ex + 0.6, ey + ed.radius * 0.28, ed.radius * 0.92, ed.radius * 1.1, 0, 0, Math.PI * 2)
      canvasCtx.fill()

      // Translucent refractive water bead rim
      canvasCtx.strokeStyle = isDark
        ? `rgba(198, 226, 255, ${(ed.opacity * 0.85).toFixed(3)})`
        : `rgba(74, 120, 182, ${(ed.opacity * 0.72).toFixed(3)})`
      canvasCtx.fillStyle = isDark
        ? `rgba(148, 192, 240, ${(ed.opacity * 0.28).toFixed(3)})`
        : `rgba(190, 218, 246, ${(ed.opacity * 0.34).toFixed(3)})`
      canvasCtx.lineWidth = 0.8
      canvasCtx.beginPath()
      canvasCtx.ellipse(ex, ey, ed.radius * 0.88, ed.radius * 1.16, 0, 0, Math.PI * 2)
      canvasCtx.fill()
      canvasCtx.stroke()

      // Bright internal caustic crescent at lower tip + upper specular pinpoint
      canvasCtx.fillStyle = isDark
        ? `rgba(244, 250, 255, ${(ed.opacity * 0.95).toFixed(3)})`
        : `rgba(255, 255, 255, ${(ed.opacity * 0.92).toFixed(3)})`
      canvasCtx.beginPath()
      canvasCtx.arc(ex - ed.radius * 0.25, ey - ed.radius * 0.34, Math.max(0.45, ed.radius * 0.28), 0, Math.PI * 2)
      canvasCtx.fill()
      canvasCtx.beginPath()
      canvasCtx.ellipse(ex + ed.radius * 0.14, ey + ed.radius * 0.52, ed.radius * 0.42, ed.radius * 0.18, -0.35, 0, Math.PI * 2)
      canvasCtx.fill()
    }
    canvasCtx.restore()
  }
}
