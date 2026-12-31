// src/components/landing/weather/atmosphere.ts
// Shared atmospheric subsystems: quality presets, gusting wind, parallax, sprite caching,
// wet surface + puddles, dark-theme offscreen bloom, half-res beams, and mood/vignette/grain.

import { createSeededRng, valueNoise2D, WEATHER_BASE_SEED } from './seedAndNoise'
import type {
  LightSource,
  MoodCrossfadeState,
  ParallaxState,
  PuddleDef,
  PuddleRipple,
  QualityLevel,
  QualityPreset,
  SpriteCache,
  WeatherEngineContext,
  WeatherMoodPalette,
  WeatherQuality,
  WeatherType,
  WindState,
} from './types'

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: {
    level: 'low',
    particleMultiplier: 0.42,
    enableBloom: false,
    bloomScale: 0.25,
    enableBeams: true,
    beamScale: 0.35,
    beamSamples: 2,
    enableWetSurface: false,
    puddleCount: 0,
    enableRipples: false,
    enableGrain: false,
    enableEdgeDetails: false,
    blurMultiplier: 0.5,
  },
  medium: {
    level: 'medium',
    particleMultiplier: 0.72,
    enableBloom: true,
    bloomScale: 0.25,
    enableBeams: true,
    beamScale: 0.5,
    beamSamples: 4,
    enableWetSurface: true,
    puddleCount: 3,
    enableRipples: true,
    enableGrain: true,
    enableEdgeDetails: true,
    blurMultiplier: 0.85,
  },
  high: {
    level: 'high',
    particleMultiplier: 1.0,
    enableBloom: true,
    bloomScale: 0.34,
    enableBeams: true,
    beamScale: 0.5,
    beamSamples: 6,
    enableWetSurface: true,
    puddleCount: 4,
    enableRipples: true,
    enableGrain: true,
    enableEdgeDetails: true,
    blurMultiplier: 1.0,
  },
}

/**
 * Picks Low / Medium / High automatically from device capabilities.
 */
export function detectAutoQuality(): QualityLevel {
  if (typeof navigator === 'undefined') return 'medium'
  const cores = navigator.hardwareConcurrency ?? 4
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  const isTouch =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches

  if (cores <= 2 || memory <= 2) return 'low'
  if (isTouch || cores <= 4 || memory <= 4) return 'medium'
  return 'high'
}

export function resolveQualityPreset(
  setting: WeatherQuality | undefined,
  adaptiveStepDown = 0
): QualityPreset {
  const base: QualityLevel =
    !setting || setting === 'auto' ? detectAutoQuality() : setting
  const order: QualityLevel[] = ['low', 'medium', 'high']
  const idx = Math.max(0, order.indexOf(base) - adaptiveStepDown)
  return QUALITY_PRESETS[order[idx]]
}

// ── Shared Gusting Wind (Step 2) ──────────────────────────────────────────────
export function createWindState(): WindState {
  return {
    current: 0.12,
    gust: 0,
    velocity: 0.12,
    phaseA: 0.4,
    phaseB: 1.7,
  }
}

export function updateWindState(
  wind: WindState,
  dt: number,
  intensity: number,
  windFactor = 1
): void {
  wind.phaseA += dt * 0.38
  wind.phaseB += dt * 0.91
  const wave = Math.sin(wind.phaseA) * 0.55 + Math.sin(wind.phaseB * 1.37) * 0.45
  const squall = Math.max(0, Math.sin(wind.phaseA * 0.43 + 0.8)) ** 2 * 0.65
  const targetGust = (wave * 0.45 + squall) * (0.5 + intensity * 0.7) * windFactor
  const blend = 1 - Math.exp(-dt * 1.8)
  wind.gust += (targetGust - wind.gust) * blend
  wind.current = (0.12 + 0.15 * intensity) * windFactor
  wind.velocity = wind.current + wind.gust
}

// ── Touch-Aware Smoothed Parallax (Step 8) ────────────────────────────────────
export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  const coarse =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  return coarse || 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0
}

export function createParallaxState(): ParallaxState {
  const isTouch = detectTouchDevice()
  return {
    pointerX: 0,
    pointerY: 0,
    targetPointerX: 0,
    targetPointerY: 0,
    scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    isTouch,
  }
}

export function updateParallaxState(
  parallax: ParallaxState,
  dt: number,
  targetScrollY: number
): void {
  const damping = 1 - Math.exp(-dt * 5.2)
  if (!parallax.isTouch) {
    parallax.pointerX += (parallax.targetPointerX - parallax.pointerX) * damping
    parallax.pointerY += (parallax.targetPointerY - parallax.pointerY) * damping
  } else {
    parallax.pointerX = 0
    parallax.pointerY = 0
  }
  parallax.scrollY += (targetScrollY - parallax.scrollY) * damping
}

// ── Pre-baked Sprite & Pattern Cache (Step 10 Performance Optimization) ───────
function createOffscreen(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function buildTaperedDropSprite(colorRgb: string): HTMLCanvasElement | null {
  const c = createOffscreen(10, 76)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  // Realistic shutter-blurred streak: soft entry, dense middle refraction core, tapered bright exit
  const grad = ctx.createLinearGradient(5, 0, 5, 76)
  grad.addColorStop(0, `rgba(${colorRgb}, 0)`)
  grad.addColorStop(0.24, `rgba(${colorRgb}, 0.16)`)
  grad.addColorStop(0.68, `rgba(${colorRgb}, 0.68)`)
  grad.addColorStop(0.9, `rgba(${colorRgb}, 0.92)`)
  grad.addColorStop(1, `rgba(${colorRgb}, 0)`)

  ctx.beginPath()
  ctx.moveTo(5, 1)
  ctx.quadraticCurveTo(6.6, 50, 5.9, 71)
  ctx.quadraticCurveTo(5, 75, 4.1, 71)
  ctx.quadraticCurveTo(3.4, 50, 5, 1)
  ctx.closePath()
  ctx.fillStyle = grad
  ctx.fill()

  // Subtle side caustic highlight mimicking optical refraction
  const glint = ctx.createLinearGradient(4.5, 44, 4.5, 72)
  glint.addColorStop(0, 'rgba(255, 255, 255, 0)')
  glint.addColorStop(0.65, 'rgba(255, 255, 255, 0.45)')
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = glint
  ctx.fillRect(4.3, 44, 0.85, 28)
  return c
}

function buildBokehDropSprite(colorRgb: string): HTMLCanvasElement | null {
  const c = createOffscreen(18, 84)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  const grad = ctx.createRadialGradient(9, 46, 1, 9, 46, 36)
  grad.addColorStop(0, `rgba(${colorRgb}, 0.34)`)
  grad.addColorStop(0.55, `rgba(${colorRgb}, 0.14)`)
  grad.addColorStop(1, `rgba(${colorRgb}, 0)`)
  ctx.save()
  ctx.scale(0.24, 1.1)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 76, 84)
  ctx.restore()
  return c
}

function buildSnowBokehSprite(colorRgb: string): HTMLCanvasElement | null {
  const c = createOffscreen(48, 48)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  // Shallow depth-of-field optical snow orb (soft diffuse core with gentle frosted rim)
  const grad = ctx.createRadialGradient(24, 24, 2, 24, 24, 23)
  grad.addColorStop(0, `rgba(${colorRgb}, 0.38)`)
  grad.addColorStop(0.65, `rgba(${colorRgb}, 0.24)`)
  grad.addColorStop(0.84, `rgba(${colorRgb}, 0.32)`)
  grad.addColorStop(1, `rgba(${colorRgb}, 0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 48, 48)
  return c
}

function buildSoftGlowSprite(colorRgb: string): HTMLCanvasElement | null {
  const c = createOffscreen(64, 64)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, `rgba(${colorRgb}, 1)`)
  grad.addColorStop(0.35, `rgba(${colorRgb}, 0.45)`)
  grad.addColorStop(1, `rgba(${colorRgb}, 0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  return c
}

function buildSnowFlakeSprite(colorRgb: string, highlightRgb: string): HTMLCanvasElement | null {
  const c = createOffscreen(32, 32)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, `rgba(${highlightRgb}, 0.96)`)
  grad.addColorStop(0.45, `rgba(${colorRgb}, 0.65)`)
  grad.addColorStop(1, `rgba(${colorRgb}, 0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 32, 32)
  return c
}

/** Pre-baked 6-branch dendritic snow crystal sprite (reused cleanly via drawImage + rotation). */
function buildCrystalSnowSprite(strokeRgb: string, coreRgb: string): HTMLCanvasElement | null {
  const size = 64
  const c = createOffscreen(size, size)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  const cx = 32
  const cy = 32
  const armLen = 22

  // Subtle soft icy aura behind crystal arms
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26)
  halo.addColorStop(0, `rgba(${coreRgb}, 0.42)`)
  halo.addColorStop(0.6, `rgba(${strokeRgb}, 0.14)`)
  halo.addColorStop(1, `rgba(${strokeRgb}, 0)`)
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = `rgba(${strokeRgb}, 0.92)`
  ctx.lineCap = 'round'

  for (let i = 0; i < 6; i++) {
    ctx.save()
    ctx.rotate((i * Math.PI) / 3)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -armLen)
    // Primary and secondary feather barbs
    ctx.moveTo(0, -9)
    ctx.lineTo(-5, -14)
    ctx.moveTo(0, -9)
    ctx.lineTo(5, -14)
    ctx.moveTo(0, -16)
    ctx.lineTo(-4, -20)
    ctx.moveTo(0, -16)
    ctx.lineTo(4, -20)
    ctx.stroke()
    ctx.restore()
  }

  ctx.fillStyle = `rgba(${coreRgb}, 0.98)`
  ctx.beginPath()
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  return c
}

/** Multi-lobed sculptural cloud volume sprite with sunlit upper edge and deeper base. */
function buildCloudPuffSprite(
  topRgb: string,
  midRgb: string,
  shadowRgb: string
): HTMLCanvasElement | null {
  const w = 160
  const h = 96
  const c = createOffscreen(w, h)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null

  const lobes = [
    { x: 46, y: 56, rx: 38, ry: 22, shade: shadowRgb, alpha: 0.55 },
    { x: 114, y: 56, rx: 38, ry: 22, shade: shadowRgb, alpha: 0.52 },
    { x: 64, y: 42, rx: 40, ry: 28, shade: midRgb, alpha: 0.72 },
    { x: 98, y: 40, rx: 36, ry: 26, shade: midRgb, alpha: 0.7 },
    { x: 80, y: 34, rx: 34, ry: 26, shade: topRgb, alpha: 0.85 },
  ]

  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i]
    ctx.save()
    ctx.translate(l.x, l.y)
    ctx.scale(l.rx, l.ry)
    const grad = ctx.createRadialGradient(0, -0.22, 0.05, 0, 0, 1)
    grad.addColorStop(0, `rgba(${l.shade}, ${l.alpha})`)
    grad.addColorStop(0.62, `rgba(${l.shade}, ${(l.alpha * 0.42).toFixed(3)})`)
    grad.addColorStop(1, `rgba(${l.shade}, 0)`)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  return c
}

function buildSunMoteSprite(coreRgb: string, rimRgb: string): HTMLCanvasElement | null {
  const c = createOffscreen(32, 32)
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return null
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, `rgba(${coreRgb}, 1)`)
  grad.addColorStop(0.32, `rgba(${rimRgb}, 0.65)`)
  grad.addColorStop(0.7, `rgba(${rimRgb}, 0.14)`)
  grad.addColorStop(1, `rgba(${rimRgb}, 0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 32, 32)
  return c
}

function buildGrainPattern(
  targetCtx: CanvasRenderingContext2D,
  isDark: boolean
): CanvasPattern | null {
  const size = 96
  const c = createOffscreen(size, size)
  const gctx = c?.getContext('2d')
  if (!c || !gctx || typeof gctx.createImageData !== 'function') return null

  const img = gctx.createImageData(size, size)
  const rng = createSeededRng(WEATHER_BASE_SEED ^ (isDark ? 0xa5a5 : 0x5a5a))
  for (let i = 0; i < img.data.length; i += 4) {
    const shade = rng() > 0.5 ? 255 : 0
    img.data[i] = shade
    img.data[i + 1] = shade
    img.data[i + 2] = shade
    img.data[i + 3] = Math.floor(rng() * (isDark ? 10 : 8))
  }
  gctx.putImageData(img, 0, 0)
  return targetCtx.createPattern(c, 'repeat')
}

export function createSpriteCache(): SpriteCache {
  return {
    taperedDropLight: null,
    taperedDropDark: null,
    taperedDropLit: null,
    taperedDropBokehLight: null,
    taperedDropBokehDark: null,
    softGlowLight: null,
    softGlowDark: null,
    snowFlakeLight: null,
    snowFlakeDark: null,
    snowBokehLight: null,
    snowBokehDark: null,
    crystalSnowLight: null,
    crystalSnowDark: null,
    cloudPuffLight: null,
    cloudPuffDark: null,
    stormCloudDark: null,
    stormCloudLight: null,
    sunMoteLight: null,
    sunMoteDark: null,
    grainPattern: null,
    grainTheme: null,
  }
}

export function ensureSpriteCache(
  cache: SpriteCache,
  mainCtx: CanvasRenderingContext2D,
  isDark: boolean
): void {
  if (!cache.taperedDropLight) {
    cache.taperedDropLight = buildTaperedDropSprite('64, 118, 192')
    cache.taperedDropDark = buildTaperedDropSprite('182, 214, 255')
    cache.taperedDropLit = buildTaperedDropSprite('240, 248, 255')
    cache.taperedDropBokehLight = buildBokehDropSprite('88, 138, 206')
    cache.taperedDropBokehDark = buildBokehDropSprite('194, 222, 255')
    cache.softGlowLight = buildSoftGlowSprite('120, 152, 186')
    cache.softGlowDark = buildSoftGlowSprite('186, 216, 255')
    cache.snowFlakeLight = buildSnowFlakeSprite('162, 190, 222', '196, 216, 238')
    cache.snowFlakeDark = buildSnowFlakeSprite('226, 238, 255', '255, 255, 255')
    cache.snowBokehLight = buildSnowBokehSprite('178, 204, 232')
    cache.snowBokehDark = buildSnowBokehSprite('232, 242, 255')
    cache.crystalSnowLight = buildCrystalSnowSprite('138, 174, 214', '182, 210, 238')
    cache.crystalSnowDark = buildCrystalSnowSprite('216, 234, 255', '255, 255, 255')
    cache.cloudPuffLight = buildCloudPuffSprite('218, 228, 242', '186, 204, 226', '152, 174, 202')
    cache.cloudPuffDark = buildCloudPuffSprite('132, 162, 198', '96, 126, 162', '64, 88, 120')
    cache.stormCloudDark = buildCloudPuffSprite('72, 92, 124', '46, 62, 90', '22, 34, 56')
    cache.stormCloudLight = buildCloudPuffSprite('104, 124, 156', '72, 94, 128', '42, 60, 92')
    cache.sunMoteLight = buildSunMoteSprite('255, 240, 190', '222, 170, 82')
    cache.sunMoteDark = buildSunMoteSprite('255, 246, 214', '248, 208, 134')
  }
  const desiredTheme = isDark ? 'dark' : 'light'
  if (cache.grainTheme !== desiredTheme) {
    cache.grainPattern = buildGrainPattern(mainCtx, isDark)
    cache.grainTheme = desiredTheme
  }
}

// ── Color Moods + Crossfade + Vignette + Light Grain (Step 6) ─────────────────
const MOOD_PALETTES_DARK: Record<WeatherType, WeatherMoodPalette> = {
  rain: { tintRgb: [56, 108, 178], tintAlpha: 0.08, vignetteAlpha: 0.2, accentRgb: [147, 197, 253] },
  drizzle: { tintRgb: [72, 118, 175], tintAlpha: 0.055, vignetteAlpha: 0.14, accentRgb: [165, 206, 250] },
  thunderstorm: { tintRgb: [40, 74, 138], tintAlpha: 0.11, vignetteAlpha: 0.24, accentRgb: [190, 214, 255] },
  snow: { tintRgb: [220, 232, 248], tintAlpha: 0.05, vignetteAlpha: 0.12, accentRgb: [241, 246, 255] },
  fog: { tintRgb: [130, 140, 154], tintAlpha: 0.075, vignetteAlpha: 0.18, accentRgb: [185, 194, 206] },
  mist: { tintRgb: [122, 135, 152], tintAlpha: 0.055, vignetteAlpha: 0.14, accentRgb: [176, 188, 204] },
  clouds: { tintRgb: [110, 128, 152], tintAlpha: 0.045, vignetteAlpha: 0.11, accentRgb: [168, 184, 204] },
  clear: { tintRgb: [236, 190, 112], tintAlpha: 0.055, vignetteAlpha: 0.1, accentRgb: [252, 216, 146] },
}

const MOOD_PALETTES_LIGHT: Record<WeatherType, WeatherMoodPalette> = {
  rain: { tintRgb: [64, 114, 184], tintAlpha: 0.06, vignetteAlpha: 0.09, accentRgb: [96, 148, 212] },
  drizzle: { tintRgb: [82, 126, 182], tintAlpha: 0.04, vignetteAlpha: 0.065, accentRgb: [120, 162, 210] },
  thunderstorm: { tintRgb: [48, 80, 142], tintAlpha: 0.08, vignetteAlpha: 0.12, accentRgb: [110, 148, 214] },
  snow: { tintRgb: [216, 228, 246], tintAlpha: 0.055, vignetteAlpha: 0.06, accentRgb: [235, 242, 252] },
  fog: { tintRgb: [148, 156, 168], tintAlpha: 0.065, vignetteAlpha: 0.085, accentRgb: [182, 188, 198] },
  mist: { tintRgb: [146, 158, 172], tintAlpha: 0.045, vignetteAlpha: 0.065, accentRgb: [175, 184, 196] },
  clouds: { tintRgb: [132, 148, 168], tintAlpha: 0.035, vignetteAlpha: 0.05, accentRgb: [162, 176, 196] },
  clear: { tintRgb: [238, 192, 108], tintAlpha: 0.055, vignetteAlpha: 0.045, accentRgb: [250, 210, 132] },
}

export function createMoodState(type: WeatherType, isDark: boolean): MoodCrossfadeState {
  const map = isDark ? MOOD_PALETTES_DARK : MOOD_PALETTES_LIGHT
  // Guard against stale cached/persisted values (e.g. 'auto') that fall outside the WeatherType union
  const palette = map[type] ?? map.clear
  return {
    currentRgb: [...palette.tintRgb],
    currentAlpha: palette.tintAlpha,
    vignetteAlpha: palette.vignetteAlpha,
    accentRgb: [...palette.accentRgb],
  }
}

export function updateMoodState(
  mood: MoodCrossfadeState,
  type: WeatherType,
  isDark: boolean,
  dt: number
): void {
  const map = isDark ? MOOD_PALETTES_DARK : MOOD_PALETTES_LIGHT
  const target = map[type] ?? map.clear
  const rate = 1 - Math.exp(-dt * 2.2)
  for (let i = 0; i < 3; i++) {
    mood.currentRgb[i] += (target.tintRgb[i] - mood.currentRgb[i]) * rate
    mood.accentRgb[i] += (target.accentRgb[i] - mood.accentRgb[i]) * rate
  }
  mood.currentAlpha += (target.tintAlpha - mood.currentAlpha) * rate
  mood.vignetteAlpha += (target.vignetteAlpha - mood.vignetteAlpha) * rate
}

export function applyMoodVignetteAndGrain(
  canvasCtx: CanvasRenderingContext2D,
  mood: MoodCrossfadeState,
  ctx: WeatherEngineContext
): void {
  const { width, height, intensity, isDark, quality, sprites } = ctx
  const [r, g, b] = mood.currentRgb.map(Math.round)

  // Subtle ambient mood wash kept very low so center typography stays razor sharp
  const scaledTint = mood.currentAlpha * (0.45 + intensity * 0.55)
  if (scaledTint > 0.004) {
    canvasCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${scaledTint.toFixed(4)})`
    canvasCtx.fillRect(0, 0, width, height)
  }

  // Gentle peripheral vignette (transparent center <= 46% radius)
  const vigAlpha = mood.vignetteAlpha * (0.65 + intensity * 0.35)
  if (vigAlpha > 0.005) {
    const cx = width * 0.5
    const cy = height * 0.46
    const outerR = Math.hypot(cx, cy) * 1.04
    const innerR = Math.min(width, height) * 0.38
    const vig = canvasCtx.createRadialGradient(cx, cy, innerR, cx, cy, outerR)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    if (isDark) {
      vig.addColorStop(1, `rgba(6, 10, 20, ${vigAlpha.toFixed(3)})`)
    } else {
      vig.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${(vigAlpha * 0.85).toFixed(3)})`)
    }
    canvasCtx.fillStyle = vig
    canvasCtx.fillRect(0, 0, width, height)
  }

  // Very light tiled grain overlay (Step 6)
  if (quality.enableGrain && sprites.grainPattern) {
    canvasCtx.save()
    canvasCtx.globalAlpha = isDark ? 0.55 : 0.4
    canvasCtx.fillStyle = sprites.grainPattern
    canvasCtx.fillRect(0, 0, width, height)
    canvasCtx.restore()
  }
}

// ── Half-Resolution Soft Light Beams (Step 5) ─────────────────────────────────
export function ensureBeamCanvas(ctx: WeatherEngineContext): void {
  const targetW = Math.max(120, Math.round(ctx.width * ctx.quality.beamScale))
  const targetH = Math.max(80, Math.round(ctx.height * ctx.quality.beamScale))
  if (!ctx.beamCanvas && typeof document !== 'undefined') {
    ctx.beamCanvas = document.createElement('canvas')
    ctx.beamCtx = ctx.beamCanvas.getContext('2d')
  }
  if (ctx.beamCanvas && (ctx.beamCanvas.width !== targetW || ctx.beamCanvas.height !== targetH)) {
    ctx.beamCanvas.width = targetW
    ctx.beamCanvas.height = targetH
  }
}

export function drawHalfResLightBeams(
  mainCtx: CanvasRenderingContext2D,
  mode: 'clear' | 'mist' | 'fog',
  ctx: WeatherEngineContext
): void {
  if (!ctx.quality.enableBeams) return
  ensureBeamCanvas(ctx)
  const bCanvas = ctx.beamCanvas
  const bCtx = ctx.beamCtx
  if (!bCanvas || !bCtx) return

  const bw = bCanvas.width
  const bh = bCanvas.height
  const scaleX = bw / Math.max(1, ctx.width)
  const scaleY = bh / Math.max(1, ctx.height)

  bCtx.clearRect(0, 0, bw, bh)

  if (mode === 'clear') {
    // Diagonal sun shafts anchored upper-right, faint & modulated by slow noise
    const originX = bw * (0.78 + ctx.parallax.pointerX * 0.03)
    const originY = -bh * 0.14
    const count = ctx.quality.beamSamples
    for (let i = 0; i < count; i++) {
      const noiseVal = valueNoise2D(i * 1.43 + ctx.time * 0.07, ctx.time * 0.05)
      const angle = 0.92 + i * 0.14 + (noiseVal - 0.5) * 0.08
      const len = Math.max(bw, bh) * 1.35
      const endX = originX + Math.cos(angle) * len
      const endY = originY + Math.sin(angle) * len
      const spread = bw * (0.065 + noiseVal * 0.055)
      const alpha = (ctx.isDark ? 0.045 : 0.055) * (0.55 + noiseVal * 0.65) * (0.5 + ctx.intensity * 0.5)

      const grad = bCtx.createLinearGradient(originX, originY, endX, endY)
      const rgb = ctx.isDark ? '252, 222, 164' : '255, 228, 168'
      grad.addColorStop(0, `rgba(${rgb}, ${alpha.toFixed(4)})`)
      grad.addColorStop(0.55, `rgba(${rgb}, ${(alpha * 0.42).toFixed(4)})`)
      grad.addColorStop(1, `rgba(${rgb}, 0)`)

      bCtx.beginPath()
      bCtx.moveTo(originX, originY)
      bCtx.lineTo(endX - spread, endY)
      bCtx.lineTo(endX + spread, endY)
      bCtx.closePath()
      bCtx.fillStyle = grad
      bCtx.fill()
    }
  } else {
    // Hazy lamp cones near outer edges for mist & fog (away from hero heading/buttons)
    const lampAnchors = [
      { xRatio: 0.1, yRatio: 0.16, spread: 0.13 },
      { xRatio: 0.9, yRatio: 0.18, spread: 0.14 },
    ]
    const rgb = mode === 'fog' ? (ctx.isDark ? '205, 218, 236' : '228, 234, 244') : ctx.isDark ? '186, 206, 232' : '216, 228, 242'
    lampAnchors.forEach((anchor, idx) => {
      const n = valueNoise2D(idx * 2.7 + ctx.time * 0.08, ctx.time * 0.06)
      const lx = anchor.xRatio * bw + ctx.parallax.pointerX * 8 * scaleX
      const ly = anchor.yRatio * bh + ctx.parallax.pointerY * 5 * scaleY
      const coneH = bh * (0.48 + n * 0.1)
      const coneW = bw * (anchor.spread + n * 0.04)
      const alpha = (ctx.isDark ? 0.065 : 0.05) * (0.65 + n * 0.45) * (0.5 + ctx.intensity * 0.5)

      const grad = bCtx.createLinearGradient(lx, ly, lx, ly + coneH)
      grad.addColorStop(0, `rgba(${rgb}, ${(alpha * 1.15).toFixed(4)})`)
      grad.addColorStop(0.5, `rgba(${rgb}, ${(alpha * 0.45).toFixed(4)})`)
      grad.addColorStop(1, `rgba(${rgb}, 0)`)

      bCtx.beginPath()
      bCtx.moveTo(lx - coneW * 0.12, ly)
      bCtx.lineTo(lx + coneW * 0.12, ly)
      bCtx.lineTo(lx + coneW, ly + coneH)
      bCtx.lineTo(lx - coneW, ly + coneH)
      bCtx.closePath()
      bCtx.fillStyle = grad
      bCtx.fill()

      // Register bright lamp head for dark-mode bloom & drop proximity
      ctx.lightSources.push({
        x: anchor.xRatio * ctx.width + ctx.parallax.pointerX * 8,
        y: anchor.yRatio * ctx.height + ctx.parallax.pointerY * 5,
        radius: 54 + n * 16,
        intensity: 0.45 + n * 0.2,
        color: ctx.isDark ? '205, 224, 248' : '225, 236, 250',
        kind: 'lamp',
      })
    })
  }

  mainCtx.save()
  mainCtx.imageSmoothingEnabled = true
  mainCtx.globalCompositeOperation = ctx.isDark ? 'screen' : 'source-over'
  mainCtx.drawImage(bCanvas, 0, 0, ctx.width, ctx.height)
  mainCtx.restore()
}

// ── Wet Surface Band & Noise-Shaped Puddles (Step 3 + Step 7 Ripples) ────────
export function createPuddles(count: number, seed: number): PuddleDef[] {
  const rng = createSeededRng(seed ^ 0x71b3)
  const anchors = [0.14, 0.37, 0.64, 0.86]
  const puddles: PuddleDef[] = []
  for (let i = 0; i < Math.min(count, anchors.length); i++) {
    const steps = 18
    const radii: number[] = []
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2
      const n = valueNoise2D(Math.cos(ang) * 1.4 + i * 3.1, Math.sin(ang) * 1.4 + 2.3)
      radii.push(0.68 + n * 0.56)
    }
    puddles.push({
      cxRatio: anchors[i] + (rng() - 0.5) * 0.07,
      cyRatio: 0.938 + (i % 2 === 0 ? 0.014 : -0.01),
      rxRatio: 0.075 + rng() * 0.035,
      ryRatio: 0.016 + rng() * 0.008,
      radii,
    })
  }
  return puddles
}

function ensurePuddleCache(
  canvasCtx: CanvasRenderingContext2D,
  puddle: PuddleDef,
  width: number,
  height: number
): { cx: number; cy: number; rx: number; ry: number } {
  if (puddle.cachedWidth === width && puddle.cachedHeight === height && puddle.cachedPoints) {
    return {
      cx: puddle.cachedCx!,
      cy: puddle.cachedCy!,
      rx: puddle.cachedRx!,
      ry: puddle.cachedRy!,
    }
  }

  const cx = puddle.cxRatio * width
  const cy = puddle.cyRatio * height
  const rx = puddle.rxRatio * width
  const ry = puddle.ryRatio * height
  const len = puddle.radii.length
  const pts = new Float32Array(len * 4) // [x0, y0, mx, my] per vertex

  for (let i = 0; i < len; i++) {
    const nextIdx = (i + 1) % len
    const a0 = (i / len) * Math.PI * 2
    const a1 = (nextIdx / len) * Math.PI * 2
    const x0 = cx + Math.cos(a0) * rx * puddle.radii[i]
    const y0 = cy + Math.sin(a0) * ry * puddle.radii[i]
    const x1 = cx + Math.cos(a1) * rx * puddle.radii[nextIdx]
    const y1 = cy + Math.sin(a1) * ry * puddle.radii[nextIdx]
    pts[i * 4] = x0
    pts[i * 4 + 1] = y0
    pts[i * 4 + 2] = (x0 + x1) * 0.5
    pts[i * 4 + 3] = (y0 + y1) * 0.5
  }

  let path: Path2D | null = null
  if (typeof Path2D !== 'undefined') {
    path = new Path2D()
    path.moveTo(pts[(len - 1) * 4 + 2], pts[(len - 1) * 4 + 3])
    for (let i = 0; i < len; i++) {
      path.quadraticCurveTo(pts[i * 4], pts[i * 4 + 1], pts[i * 4 + 2], pts[i * 4 + 3])
    }
    path.closePath()
  } else {
    // Fallback check uses canvasCtx path ops below when Path2D is unavailable
    void canvasCtx
  }

  puddle.cachedWidth = width
  puddle.cachedHeight = height
  puddle.cachedCx = cx
  puddle.cachedCy = cy
  puddle.cachedRx = rx
  puddle.cachedRy = ry
  puddle.cachedStartMx = pts[(len - 1) * 4 + 2]
  puddle.cachedStartMy = pts[(len - 1) * 4 + 3]
  puddle.cachedPoints = pts
  puddle.cachedPath = path

  return { cx, cy, rx, ry }
}

function replayPuddlePath(
  canvasCtx: CanvasRenderingContext2D,
  puddle: PuddleDef
): void {
  const pts = puddle.cachedPoints!
  const len = puddle.radii.length
  canvasCtx.beginPath()
  canvasCtx.moveTo(puddle.cachedStartMx!, puddle.cachedStartMy!)
  for (let i = 0; i < len; i++) {
    canvasCtx.quadraticCurveTo(pts[i * 4], pts[i * 4 + 1], pts[i * 4 + 2], pts[i * 4 + 3])
  }
  canvasCtx.closePath()
}

export function drawWetSurfaceBand(
  canvasCtx: CanvasRenderingContext2D,
  puddles: PuddleDef[],
  ripples: PuddleRipple[],
  ctx: WeatherEngineContext
): void {
  if (!ctx.quality.enableWetSurface) return
  const { width, height, isDark, intensity, dropReflections, lightningGlow, lightningBranches } = ctx
  const bandTop = height * 0.895
  const bandHeight = height - bandTop

  canvasCtx.save()
  // Wet sheen gradient band along bottom edge (never captures/reflects page DOM content)
  const bandGrad = canvasCtx.createLinearGradient(0, bandTop, 0, height)
  if (isDark) {
    bandGrad.addColorStop(0, 'rgba(18, 30, 52, 0)')
    bandGrad.addColorStop(0.45, `rgba(26, 46, 78, ${(0.16 * intensity).toFixed(3)})`)
    bandGrad.addColorStop(1, `rgba(34, 60, 102, ${(0.28 * intensity).toFixed(3)})`)
  } else {
    bandGrad.addColorStop(0, 'rgba(148, 178, 212, 0)')
    bandGrad.addColorStop(0.45, `rgba(130, 162, 202, ${(0.12 * intensity).toFixed(3)})`)
    bandGrad.addColorStop(1, `rgba(112, 148, 192, ${(0.2 * intensity).toFixed(3)})`)
  }
  canvasCtx.fillStyle = bandGrad
  canvasCtx.fillRect(0, bandTop, width, bandHeight)

  // Blurred, vertically stretched reflections of raindrops & lightning inside wet band
  const reflectColor = isDark ? '186, 216, 255' : '96, 142, 204'
  const stride = ctx.quality.level === 'high' ? 2 : 3
  for (let i = 0; i < dropReflections.length; i += stride) {
    const d = dropReflections[i]
    const distAbove = Math.max(0, bandTop - d.y)
    if (distAbove > bandHeight * 1.4) continue
    const ry = bandTop + distAbove * 0.65
    const stretch = d.length * 1.55
    const alpha = d.alpha * (0.14 + (d.bright ?? 0) * 0.22) * (1 - distAbove / (bandHeight * 1.5))
    if (alpha <= 0.01) continue
    canvasCtx.fillStyle = `rgba(${reflectColor}, ${alpha.toFixed(3)})`
    canvasCtx.fillRect(d.x - d.width * 1.1, ry, d.width * 2.2, stretch)
  }

  if (lightningGlow > 0.02 && lightningBranches.length > 0) {
    canvasCtx.strokeStyle = `rgba(${isDark ? '210, 230, 255' : '42, 86, 174'}, ${(lightningGlow * (isDark ? 0.28 : 0.36)).toFixed(3)})`
    for (let i = 0; i < lightningBranches.length; i++) {
      const seg = lightningBranches[i]
      // Stretched inverted reflection on wet band
      const y1 = bandTop + Math.max(0, (height - seg.y1) * 0.08)
      const y2 = bandTop + Math.max(0, (height - seg.y2) * 0.08)
      canvasCtx.lineWidth = Math.max(1.5, seg.width * 2.4)
      canvasCtx.beginPath()
      canvasCtx.moveTo(seg.x1, y1)
      canvasCtx.lineTo(seg.x2, y2)
      canvasCtx.stroke()
    }
  }

  // Sharp clipped puddles + reflections + expanding ripples (cached geometry per resize)
  const clipMethod = canvasCtx.clip as unknown as (path?: Path2D) => void
  const fillMethod = canvasCtx.fill as unknown as (path?: Path2D) => void
  const strokeMethod = canvasCtx.stroke as unknown as (path?: Path2D) => void

  for (let p = 0; p < puddles.length; p++) {
    const puddle = puddles[p]
    canvasCtx.save()
    const { cx, cy, rx, ry } = ensurePuddleCache(canvasCtx, puddle, width, height)
    const path = puddle.cachedPath

    canvasCtx.fillStyle = isDark ? 'rgba(20, 38, 66, 0.34)' : 'rgba(116, 152, 196, 0.22)'
    canvasCtx.strokeStyle = isDark
      ? `rgba(170, 206, 252, ${(0.14 + lightningGlow * 0.25).toFixed(3)})`
      : `rgba(90, 134, 190, ${(0.18 + lightningGlow * 0.2).toFixed(3)})`
    canvasCtx.lineWidth = 1

    if (path) {
      fillMethod.call(canvasCtx, path)
      strokeMethod.call(canvasCtx, path)
      clipMethod.call(canvasCtx, path)
    } else {
      replayPuddlePath(canvasCtx, puddle)
      canvasCtx.fill()
      canvasCtx.stroke()
      canvasCtx.clip()
    }

    // Sharper drop reflections inside puddle
    for (let i = 0; i < dropReflections.length; i += 2) {
      const d = dropReflections[i]
      if (Math.abs(d.x - cx) > rx * 1.15) continue
      const alpha = Math.min(0.45, d.alpha * 0.42 + lightningGlow * 0.12)
      canvasCtx.fillStyle = `rgba(${isDark ? '220, 238, 255' : '255, 255, 255'}, ${alpha.toFixed(3)})`
      canvasCtx.fillRect(d.x - 0.6, cy - ry * 0.65, 1.2, ry * 1.3)
    }

    // Sharper lightning mirror glint in puddle
    if (lightningGlow > 0.03) {
      canvasCtx.fillStyle = isDark
        ? `rgba(224, 240, 255, ${(lightningGlow * 0.36).toFixed(3)})`
        : `rgba(54, 104, 198, ${(lightningGlow * 0.32).toFixed(3)})`
      canvasCtx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2)
    }

    // Expanding harmonic ripple rings (Step 7)
    if (ctx.quality.enableRipples) {
      for (let r = 0; r < ripples.length; r++) {
        const rp = ripples[r]
        if (Math.abs(rp.x - cx) > rx * 1.1 || Math.abs(rp.y - cy) > ry * 1.5) continue
        canvasCtx.strokeStyle = isDark
          ? `rgba(204, 230, 255, ${rp.alpha.toFixed(3)})`
          : `rgba(255, 255, 255, ${(rp.alpha * 0.95).toFixed(3)})`
        canvasCtx.lineWidth = 1
        canvasCtx.beginPath()
        canvasCtx.ellipse(rp.x, rp.y, rp.radius, rp.radius * 0.34, 0, 0, Math.PI * 2)
        canvasCtx.stroke()

        // Secondary trailing harmonic wave inside puddle
        if (rp.radius > 5) {
          const innerR = rp.radius * 0.56
          canvasCtx.strokeStyle = isDark
            ? `rgba(180, 216, 252, ${(rp.alpha * 0.55).toFixed(3)})`
            : `rgba(220, 236, 255, ${(rp.alpha * 0.6).toFixed(3)})`
          canvasCtx.beginPath()
          canvasCtx.ellipse(rp.x, rp.y, innerR, innerR * 0.34, 0, 0, Math.PI * 2)
          canvasCtx.stroke()
        }
      }
    }

    canvasCtx.restore()
  }

  canvasCtx.restore()
}

// ── Dark Theme Selective Offscreen Bloom (Step 4) ─────────────────────────────
export function ensureBloomCanvas(ctx: WeatherEngineContext): void {
  const targetW = Math.max(96, Math.round(ctx.width * ctx.quality.bloomScale))
  const targetH = Math.max(64, Math.round(ctx.height * ctx.quality.bloomScale))
  if (!ctx.bloomCanvas && typeof document !== 'undefined') {
    ctx.bloomCanvas = document.createElement('canvas')
    ctx.bloomCtx = ctx.bloomCanvas.getContext('2d')
  }
  if (ctx.bloomCanvas && (ctx.bloomCanvas.width !== targetW || ctx.bloomCanvas.height !== targetH)) {
    ctx.bloomCanvas.width = targetW
    ctx.bloomCanvas.height = targetH
  }
}

export function renderDarkThemeBloom(
  mainCtx: CanvasRenderingContext2D,
  ctx: WeatherEngineContext
): void {
  if (!ctx.isDark || !ctx.quality.enableBloom) return
  const hasBolt = ctx.lightningGlow > 0.02 && ctx.lightningBranches.length > 0
  if (!hasBolt && ctx.lightSources.length === 0) return

  ensureBloomCanvas(ctx)
  const bCanvas = ctx.bloomCanvas
  const bCtx = ctx.bloomCtx
  if (!bCanvas || !bCtx) return

  const bw = bCanvas.width
  const bh = bCanvas.height
  const sx = bw / Math.max(1, ctx.width)
  const sy = bh / Math.max(1, ctx.height)

  bCtx.clearRect(0, 0, bw, bh)
  bCtx.save()
  bCtx.globalCompositeOperation = 'lighter'

  const glowSprite = ctx.sprites.softGlowDark
  const sources: LightSource[] = ctx.lightSources
  for (let i = 0; i < sources.length; i++) {
    const src = sources[i]
    const x = src.x * sx
    const y = src.y * sy
    const r = src.radius * sx * 1.4
    bCtx.globalAlpha = Math.min(0.85, src.intensity * 0.65)
    if (glowSprite) {
      bCtx.drawImage(glowSprite, x - r, y - r, r * 2, r * 2)
    } else {
      bCtx.fillStyle = `rgba(${src.color}, ${Math.min(0.7, src.intensity).toFixed(3)})`
      bCtx.beginPath()
      bCtx.arc(x, y, r * 0.45, 0, Math.PI * 2)
      bCtx.fill()
    }
  }

  if (hasBolt) {
    bCtx.globalAlpha = Math.min(0.95, ctx.lightningGlow)
    bCtx.strokeStyle = 'rgba(206, 228, 255, 0.85)'
    bCtx.lineCap = 'round'
    for (let i = 0; i < ctx.lightningBranches.length; i++) {
      const seg = ctx.lightningBranches[i]
      bCtx.lineWidth = Math.max(1.4, seg.width * sx * 3.2)
      bCtx.beginPath()
      bCtx.moveTo(seg.x1 * sx, seg.y1 * sy)
      bCtx.lineTo(seg.x2 * sx, seg.y2 * sy)
      bCtx.stroke()
    }
  }

  bCtx.restore()

  // Upscale smoothly with subtle additive screen/lighter blend — applies only to bright parts
  mainCtx.save()
  mainCtx.imageSmoothingEnabled = true
  mainCtx.globalCompositeOperation = 'lighter'
  mainCtx.globalAlpha = 0.55
  mainCtx.drawImage(bCanvas, 0, 0, ctx.width, ctx.height)
  mainCtx.restore()
}
