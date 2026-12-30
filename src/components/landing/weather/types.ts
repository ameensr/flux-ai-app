// src/components/landing/weather/types.ts
// Shared types and module contracts for the modular WeatherEffect engine.

export type WeatherType =
  | 'clear'
  | 'clouds'
  | 'rain'
  | 'drizzle'
  | 'snow'
  | 'thunderstorm'
  | 'mist'
  | 'fog'

export type DepthLayer = 'far' | 'middle' | 'near'

export type QualityLevel = 'low' | 'medium' | 'high'
export type WeatherQuality = 'auto' | QualityLevel

export interface QualityPreset {
  level: QualityLevel
  particleMultiplier: number
  enableBloom: boolean
  bloomScale: number
  enableBeams: boolean
  beamScale: number
  beamSamples: number
  enableWetSurface: boolean
  puddleCount: number
  enableRipples: boolean
  enableGrain: boolean
  enableEdgeDetails: boolean
  blurMultiplier: number
}

export interface WindState {
  /** Base horizontal drift speed multiplier (-1..1+ range) */
  current: number
  /** Secondary slow gust delta */
  gust: number
  /** Combined instantaneous wind velocity */
  velocity: number
  /** Internal phase accumulators */
  phaseA: number
  phaseB: number
}

export interface ParallaxState {
  /** Smoothed normalized pointer offset (-1..1), 0 on touch devices */
  pointerX: number
  pointerY: number
  /** Raw target pointer offset */
  targetPointerX: number
  targetPointerY: number
  /** Smoothed vertical scroll offset in px */
  scrollY: number
  /** True on coarse/touch-primary devices */
  isTouch: boolean
}

export interface LightSource {
  x: number
  y: number
  radius: number
  intensity: number
  color: string
  /** Whether this light source should illuminate nearby rain drops and bloom */
  kind: 'lightning' | 'sun' | 'lamp' | 'highlight'
}

export interface DropReflection {
  x: number
  y: number
  length: number
  alpha: number
  width: number
  bright?: number
}

export interface PuddleDef {
  cxRatio: number
  cyRatio: number
  rxRatio: number
  ryRatio: number
  /** Normalized angular radii generated from deterministic noise */
  radii: number[]
  /** Cached pixel-space geometry rebuilt only when canvas dimensions change */
  cachedWidth?: number
  cachedHeight?: number
  cachedCx?: number
  cachedCy?: number
  cachedRx?: number
  cachedRy?: number
  cachedStartMx?: number
  cachedStartMy?: number
  cachedPoints?: Float32Array
  cachedPath?: Path2D | null
}

export interface PuddleRipple {
  x: number
  y: number
  radius: number
  maxRadius: number
  alpha: number
  speed: number
}

export interface WeatherMoodPalette {
  tintRgb: [number, number, number]
  tintAlpha: number
  vignetteAlpha: number
  accentRgb: [number, number, number]
}

export interface MoodCrossfadeState {
  currentRgb: [number, number, number]
  currentAlpha: number
  vignetteAlpha: number
  accentRgb: [number, number, number]
}

export interface SpriteCache {
  taperedDropLight: HTMLCanvasElement | null
  taperedDropDark: HTMLCanvasElement | null
  taperedDropLit: HTMLCanvasElement | null
  taperedDropBokehLight: HTMLCanvasElement | null
  taperedDropBokehDark: HTMLCanvasElement | null
  softGlowLight: HTMLCanvasElement | null
  softGlowDark: HTMLCanvasElement | null
  snowFlakeLight: HTMLCanvasElement | null
  snowFlakeDark: HTMLCanvasElement | null
  snowBokehLight: HTMLCanvasElement | null
  snowBokehDark: HTMLCanvasElement | null
  crystalSnowLight: HTMLCanvasElement | null
  crystalSnowDark: HTMLCanvasElement | null
  cloudPuffLight: HTMLCanvasElement | null
  cloudPuffDark: HTMLCanvasElement | null
  stormCloudDark: HTMLCanvasElement | null
  stormCloudLight: HTMLCanvasElement | null
  sunMoteLight: HTMLCanvasElement | null
  sunMoteDark: HTMLCanvasElement | null
  grainPattern: CanvasPattern | null
  grainTheme: 'light' | 'dark' | null
}

export interface WeatherStageTimings {
  updateMs: number
  drawParticlesMs: number
  beamsMs: number
  wetSurfaceMs: number
  bloomMs: number
  moodPostMs: number
  totalMs: number
}

export interface WeatherEngineContext {
  width: number
  height: number
  dpr: number
  isDark: boolean
  intensity: number
  time: number
  dt: number
  quality: QualityPreset
  wind: WindState
  parallax: ParallaxState
  /** Shared light sources populated each frame for bloom & drop illumination */
  lightSources: LightSource[]
  /** Shared drop reflections populated by precipitation effects for wet surface band */
  dropReflections: DropReflection[]
  /** Active lightning flash glow factor (0..1) and branching segments for wet reflection */
  lightningGlow: number
  lightningBranches: Array<{ x1: number; y1: number; x2: number; y2: number; width: number }>
  /** Offscreen buffers (reused across frames, zero per-frame allocations) */
  bloomCanvas: HTMLCanvasElement | null
  bloomCtx: CanvasRenderingContext2D | null
  beamCanvas: HTMLCanvasElement | null
  beamCtx: CanvasRenderingContext2D | null
  sprites: SpriteCache
  /** Deterministic PRNG helper bound to effect seed */
  seedBase: number
  /** Pre-computed stage timings (when profiling enabled) */
  timings: WeatherStageTimings
}

export interface WeatherEffectModule<TState = unknown> {
  id: WeatherType
  init: (ctx: WeatherEngineContext) => TState
  update: (state: TState, ctx: WeatherEngineContext) => void
  draw: (
    canvasCtx: CanvasRenderingContext2D,
    state: TState,
    ctx: WeatherEngineContext
  ) => void
}
