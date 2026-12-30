// src/components/landing/weather/snow.ts
// Snow weather module: 3 depth layers mixing rotating 6-point dendritic crystals & soft flurries,
// gusting wind, dark-mode highlights, and lacy crystalline corner frost away from center text.

import {
  createSeededRng,
  DEPTH_LAYERS,
  getLayerParallaxOffset,
  rangeSeeded,
  WEATHER_BASE_SEED,
} from './seedAndNoise'
import type { DepthLayer, WeatherEffectModule, WeatherEngineContext } from './types'

export interface SnowFlake {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  opacity: number
  wobblePhase: number
  wobbleAmp: number
  rotation: number
  spinSpeed: number
  highlight: boolean
  isCrystal: boolean
  isBokeh: boolean
  layer: DepthLayer
  layerIdx: number
}

export interface SnowState {
  flakes: SnowFlake[]
  lastWidth: number
  lastQualityKey: string
}

function buildFlakes(ctx: WeatherEngineContext): SnowFlake[] {
  const total = Math.max(10, Math.round(108 * ctx.intensity * ctx.quality.particleMultiplier))
  const flakes: SnowFlake[] = []
  const w = Math.max(1, ctx.width)
  const h = Math.max(1, ctx.height)

  DEPTH_LAYERS.forEach((profile, layerIdx) => {
    const rng = createSeededRng((WEATHER_BASE_SEED + 404 + layerIdx * 997) >>> 0)
    const count = Math.max(3, Math.round(total * profile.countShare))
    for (let i = 0; i < count; i++) {
      const isBokeh = layerIdx === 2 && i % 2 === 0
      const isCrystal = !isBokeh && ((layerIdx === 2 && i % 4 === 1) || (layerIdx === 1 && i % 5 === 0))
      flakes.push({
        x: rng() * w,
        y: rng() * h,
        vx: (rng() - 0.5) * 0.45,
        vy: rangeSeeded(rng, 0.85, 2.35) * profile.speedScale,
        radius: rangeSeeded(rng, 1.9, 4.6) * profile.sizeScale,
        opacity: rangeSeeded(rng, 0.38, 0.84) * profile.opacityScale,
        wobblePhase: rng() * Math.PI * 2,
        wobbleAmp: rangeSeeded(rng, 0.25, 0.72) * profile.sizeScale,
        rotation: rng() * Math.PI * 2,
        spinSpeed: rangeSeeded(rng, -0.55, 0.55),
        highlight: layerIdx === 2 && i % 3 === 0,
        isCrystal,
        isBokeh,
        layer: profile.layer,
        layerIdx,
      })
    }
  })

  return flakes
}

function drawCornerFrost(
  canvasCtx: CanvasRenderingContext2D,
  ctx: WeatherEngineContext
): void {
  if (!ctx.quality.enableEdgeDetails) return
  const { width, height, isDark, intensity } = ctx
  const armLen = Math.min(width, height) * 0.115
  const alpha = (isDark ? 0.16 : 0.14) * (0.6 + intensity * 0.4)
  const mainColor = isDark
    ? `rgba(218, 238, 255, ${alpha.toFixed(3)})`
    : `rgba(128, 162, 202, ${alpha.toFixed(3)})`
  const fineColor = isDark
    ? `rgba(232, 246, 255, ${(alpha * 0.65).toFixed(3)})`
    : `rgba(148, 182, 218, ${(alpha * 0.65).toFixed(3)})`

  const corners = [
    { x: 0, y: 0, dx: 1, dy: 1 },
    { x: width, y: 0, dx: -1, dy: 1 },
    { x: 0, y: height, dx: 1, dy: -1 },
    { x: width, y: height, dx: -1, dy: -1 },
  ]

  canvasCtx.save()
  canvasCtx.lineCap = 'round'
  const branches = [0.16, 0.48, 0.78, 1.08, 1.38]

  for (let c = 0; c < corners.length; c++) {
    const corner = corners[c]

    // Soft frosted ice sheen hugging the glass corner before crisp crystal veins
    const mistGrad = canvasCtx.createRadialGradient(
      corner.x,
      corner.y,
      0,
      corner.x,
      corner.y,
      armLen * 1.15
    )
    const mistRgb = isDark ? '205, 228, 252' : '168, 196, 228'
    mistGrad.addColorStop(0, `rgba(${mistRgb}, ${(alpha * 0.95).toFixed(3)})`)
    mistGrad.addColorStop(0.55, `rgba(${mistRgb}, ${(alpha * 0.35).toFixed(3)})`)
    mistGrad.addColorStop(1, `rgba(${mistRgb}, 0)`)
    canvasCtx.fillStyle = mistGrad
    canvasCtx.beginPath()
    canvasCtx.arc(corner.x, corner.y, armLen * 1.15, 0, Math.PI * 2)
    canvasCtx.fill()

    canvasCtx.strokeStyle = mainColor
    canvasCtx.lineWidth = 1.05
    canvasCtx.beginPath()

    for (let a = 0; a < branches.length; a++) {
      const ang = branches[a]
      const len = armLen * (a % 2 === 1 ? 0.96 : 0.7)
      const ex = corner.x + Math.cos(ang) * len * corner.dx
      const ey = corner.y + Math.sin(ang) * len * corner.dy
      canvasCtx.moveTo(corner.x, corner.y)
      canvasCtx.lineTo(ex, ey)

      for (let step = 0.35; step <= 0.85; step += 0.25) {
        const bx = corner.x + (ex - corner.x) * step
        const by = corner.y + (ey - corner.y) * step
        const subLen = len * (0.28 - step * 0.1)
        canvasCtx.moveTo(bx, by)
        canvasCtx.lineTo(
          bx + Math.cos(ang + 0.52) * subLen * corner.dx,
          by + Math.sin(ang + 0.52) * subLen * corner.dy
        )
        canvasCtx.moveTo(bx, by)
        canvasCtx.lineTo(
          bx + Math.cos(ang - 0.52) * subLen * corner.dx,
          by + Math.sin(ang - 0.52) * subLen * corner.dy
        )
      }
    }
    canvasCtx.stroke()

    // Subtle lacy halo in very tip of corner
    canvasCtx.strokeStyle = fineColor
    canvasCtx.lineWidth = 0.7
    canvasCtx.beginPath()
    canvasCtx.arc(corner.x, corner.y, armLen * 0.24, 0, Math.PI * 2)
    canvasCtx.stroke()
  }
  canvasCtx.restore()
}

export const snowModule: WeatherEffectModule<SnowState> = {
  id: 'snow',

  init(ctx: WeatherEngineContext): SnowState {
    return {
      flakes: buildFlakes(ctx),
      lastWidth: ctx.width,
      lastQualityKey: `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`,
    }
  },

  update(state: SnowState, ctx: WeatherEngineContext): void {
    const qualityKey = `${ctx.quality.level}:${Math.round(ctx.intensity * 20)}`
    if (
      state.lastQualityKey !== qualityKey ||
      Math.abs(state.lastWidth - ctx.width) > 220
    ) {
      state.flakes = buildFlakes(ctx)
      state.lastWidth = ctx.width
      state.lastQualityKey = qualityKey
    }

    const dtFactor = Math.min(2.4, ctx.dt * 60)
    const w = Math.max(1, ctx.width)
    const h = Math.max(1, ctx.height)
    const windDrift = ctx.wind.velocity * 1.45

    for (let i = 0; i < state.flakes.length; i++) {
      const f = state.flakes[i]
      f.wobblePhase += ctx.dt * (1.2 + f.layerIdx * 0.35)
      f.rotation += f.spinSpeed * ctx.dt
      const flutter = Math.sin(f.wobblePhase) * f.wobbleAmp
      const windEffect = windDrift * (0.45 + f.layerIdx * 0.32)

      f.x += (f.vx + flutter + windEffect) * dtFactor
      f.y += f.vy * dtFactor

      if (f.y > h + 16) {
        f.y = -14
        f.x = (f.x + w) % w
      }
      if (f.x < -18) f.x += w + 36
      else if (f.x > w + 18) f.x -= w + 36

      if (ctx.isDark && f.highlight && ctx.quality.enableBloom) {
        ctx.lightSources.push({
          x: f.x,
          y: f.y,
          radius: f.radius * 4.2,
          intensity: Math.min(0.45, f.opacity * 0.45),
          color: '235, 244, 255',
          kind: 'highlight',
        })
      }
    }
  },

  draw(
    canvasCtx: CanvasRenderingContext2D,
    state: SnowState,
    ctx: WeatherEngineContext
  ): void {
    const { isDark, parallax, sprites } = ctx
    const puffSprite = isDark ? sprites.snowFlakeDark : sprites.snowFlakeLight
    const bokehSprite = isDark ? sprites.snowBokehDark : sprites.snowBokehLight
    const crystalSprite = isDark ? sprites.crystalSnowDark : sprites.crystalSnowLight
    const offsets = [
      getLayerParallaxOffset('far', parallax.pointerX, parallax.pointerY, parallax.scrollY),
      getLayerParallaxOffset('middle', parallax.pointerX, parallax.pointerY, parallax.scrollY),
      getLayerParallaxOffset('near', parallax.pointerX, parallax.pointerY, parallax.scrollY),
    ]

    canvasCtx.save()
    for (let i = 0; i < state.flakes.length; i++) {
      const f = state.flakes[i]
      const off = offsets[f.layerIdx]
      const x = f.x + off.dx
      const y = f.y + off.dy
      const alpha = Math.min(0.92, f.opacity * (isDark ? 0.88 : 0.78))

      if (f.isCrystal && crystalSprite) {
        const size = f.radius * 2.4
        const c = Math.cos(f.rotation) * ctx.dpr
        const s = Math.sin(f.rotation) * ctx.dpr
        canvasCtx.setTransform(c, s, -s, c, x * ctx.dpr, y * ctx.dpr)
        canvasCtx.globalAlpha = alpha * 0.86
        canvasCtx.drawImage(crystalSprite, -size, -size, size * 2, size * 2)
      } else if (f.isBokeh && bokehSprite) {
        canvasCtx.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0)
        canvasCtx.globalAlpha = alpha * 0.62
        const r = f.radius * 2.9
        canvasCtx.drawImage(bokehSprite, x - r, y - r, r * 2, r * 2)
      } else if (puffSprite) {
        canvasCtx.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0)
        canvasCtx.globalAlpha = alpha
        const r = f.radius * 1.9
        canvasCtx.drawImage(puffSprite, x - r, y - r, r * 2, r * 2)
      } else {
        canvasCtx.fillStyle = isDark
          ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
          : `rgba(170, 198, 228, ${alpha.toFixed(3)})`
        canvasCtx.beginPath()
        canvasCtx.arc(x, y, f.radius, 0, Math.PI * 2)
        canvasCtx.fill()
      }
    }
    canvasCtx.restore()

    drawCornerFrost(canvasCtx, ctx)
  },
}
