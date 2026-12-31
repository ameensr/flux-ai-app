// src/components/landing/WeatherEffect.tsx
// Modular live weather canvas overlay for the landing page (capped at 30 FPS, paused off-screen,
// disabled on reduced motion, theme-aware, quality-scalable).

import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useAppConfigStore } from '@/store/useAppConfigStore'
import {
  applyMoodVignetteAndGrain,
  createMoodState,
  createParallaxState,
  createSpriteCache,
  createWindState,
  ensureSpriteCache,
  fetchLiveWeather,
  fetchWeatherWithPreciseLocation,
  renderDarkThemeBloom,
  resolvePreciseBrowserGeo,
  resolveQualityPreset,
  resolveVisitorGeo,
  updateMoodState,
  updateParallaxState,
  updateWindState,
  WEATHER_BASE_SEED,
  WEATHER_MODULES,
  type MoodCrossfadeState,
  type WeatherEngineContext,
  type WeatherType,
} from './weather'

export type { WeatherType }

/** All valid runtime weather types. Used to sanitize stale cached/persisted values. */
const VALID_WEATHER_TYPES = new Set<string>([
  'clear', 'clouds', 'rain', 'drizzle', 'snow', 'thunderstorm', 'mist', 'fog',
])

function sanitizeWeatherType(type: string): WeatherType {
  return VALID_WEATHER_TYPES.has(type) ? (type as WeatherType) : 'clear'
}

interface WeatherData {
  type: WeatherType
  intensity: number // 0-1
  windFactor?: number
  location?: string
  temperatureC?: number
  isPreciseGeo?: boolean
}

const LIVE_WEATHER_REFRESH_MS = 15 * 60 * 1000

export const WeatherEffect: React.FC<{
  className?: string
  badgeClassName?: string
}> = ({ className = '', badgeClassName = 'bottom-4 left-4' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { theme } = useTheme()
  const prefersReduced = usePrefersReducedMotion()
  const { config, fetchConfig } = useAppConfigStore()
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [isVisible, setIsVisible] = useState(true)
  const [isLocating, setIsLocating] = useState(false)

  useEffect(() => {
    void fetchConfig()
  }, [fetchConfig])

  const moodRef = useRef<MoodCrossfadeState | null>(null)
  const windRef = useRef(createWindState())
  const parallaxRef = useRef(createParallaxState())
  const spritesRef = useRef(createSpriteCache())

  // Don't render if disabled in config or reduced motion
  const isEnabled = config.weatherEnabled && !prefersReduced

  // Fetch live weather on mount (with periodic background refresh) or apply forced mode
  useEffect(() => {
    if (!isEnabled) return
    let cancelled = false
    let refreshTimer: ReturnType<typeof setInterval> | null = null

    const loadAuto = async (bypassCache = false) => {
      const data = await fetchLiveWeather({ bypassCache })
      if (!cancelled) {
        setWeather({
          type: data.type,
          intensity: data.intensity,
          windFactor: data.windFactor,
          location: data.location,
          temperatureC: data.temperatureC,
          isPreciseGeo: data.isPreciseGeo,
        })
      }
    }

    if (config.weatherMode === 'auto') {
      void loadAuto(false)
      refreshTimer = setInterval(() => {
        void loadAuto(true)
      }, LIVE_WEATHER_REFRESH_MS)
    } else if (!config.weatherShowBadge) {
      setWeather({
        type: sanitizeWeatherType(config.weatherMode),
        intensity: config.weatherIntensity,
      })
    } else {
      setWeather({
        type: sanitizeWeatherType(config.weatherMode),
        intensity: config.weatherIntensity,
      })
      resolveVisitorGeo()
        .then((geo) => {
          if (!cancelled && geo?.city) {
            setWeather({
              type: sanitizeWeatherType(config.weatherMode),
              intensity: config.weatherIntensity,
              location: geo.city,
            })
          }
        })
        .catch(() => {})
    }

    return () => {
      cancelled = true
      if (refreshTimer) clearInterval(refreshTimer)
    }
  }, [isEnabled, config.weatherMode, config.weatherIntensity, config.weatherShowBadge])

  // Pause animation when canvas leaves viewport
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

  // Parallax listeners: pointer + scroll on desktop, scroll-only on touch devices
  useEffect(() => {
    if (!isEnabled) return
    const pState = parallaxRef.current

    const handlePointerMove = (e: PointerEvent) => {
      if (pState.isTouch || e.pointerType === 'touch') return
      const w = Math.max(1, window.innerWidth)
      const h = Math.max(1, window.innerHeight)
      pState.targetPointerX = (e.clientX / w - 0.5) * 2
      pState.targetPointerY = (e.clientY / h - 0.5) * 2
    }

    if (!pState.isTouch) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
    }

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
    }
  }, [isEnabled])

  // Main animation loop capped at 30 FPS
  useEffect(() => {
    if (!isEnabled || !isVisible || !weather) return
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const isDark = theme === 'dark'
    const qualitySetting = config.weatherQuality ?? 'auto'
    let adaptiveStepDown = 0
    let slowFrames = 0
    let renderCostEma = 4

    const quality = resolveQualityPreset(qualitySetting, adaptiveStepDown)
    if (!moodRef.current) {
      moodRef.current = createMoodState(weather.type, isDark)
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = canvas.getBoundingClientRect()
    const initW = Math.max(1, rect.width || window.innerWidth || 1280)
    const initH = Math.max(1, rect.height || window.innerHeight || 720)

    const engineCtx: WeatherEngineContext = {
      width: initW,
      height: initH,
      dpr,
      isDark,
      intensity: weather.intensity,
      time: 0,
      dt: 1 / 30,
      quality,
      wind: windRef.current,
      parallax: parallaxRef.current,
      lightSources: [],
      dropReflections: [],
      lightningGlow: 0,
      lightningBranches: [],
      bloomCanvas: null,
      bloomCtx: null,
      beamCanvas: null,
      beamCtx: null,
      sprites: spritesRef.current,
      seedBase: WEATHER_BASE_SEED,
      timings: {
        updateMs: 0,
        drawParticlesMs: 0,
        beamsMs: 0,
        wetSurfaceMs: 0,
        bloomMs: 0,
        moodPostMs: 0,
        totalMs: 0,
      },
    }

    const resize = () => {
      const box = canvas.getBoundingClientRect()
      const w = Math.max(1, box.width || window.innerWidth || 1280)
      const h = Math.max(1, box.height || window.innerHeight || 720)
      const curDpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * curDpr)
      canvas.height = Math.round(h * curDpr)
      engineCtx.width = w
      engineCtx.height = h
      engineCtx.dpr = curDpr
    }
    resize()
    window.addEventListener('resize', resize, { passive: true })

    ensureSpriteCache(engineCtx.sprites, ctx, isDark)

    const effectModule = WEATHER_MODULES[weather.type] || WEATHER_MODULES.clear
    const effectState = effectModule.init(engineCtx)

    let rafId = 0
    let disposed = false
    let lastTime = 0
    const FRAME_MS = 1000 / 30 // 30 FPS cap

    const drawFrame = (now: number) => {
      if (disposed) return
      if (now - lastTime < FRAME_MS) {
        rafId = requestAnimationFrame(drawFrame)
        return
      }

      const rawDt = lastTime === 0 ? 1 / 30 : (now - lastTime) / 1000
      const dt = Math.min(0.08, Math.max(0.008, rawDt))
      lastTime = now

      const frameStart = performance.now()
      engineCtx.dt = dt
      engineCtx.time += dt
      engineCtx.lightSources.length = 0
      engineCtx.lightningGlow = 0
      engineCtx.lightningBranches = []

      // Update shared atmospheric systems (gusting wind modulated by live surface wind, parallax, mood cross-fade)
      updateWindState(engineCtx.wind, dt, engineCtx.intensity, weather.windFactor ?? 1)
      updateParallaxState(
        engineCtx.parallax,
        dt,
        typeof window !== 'undefined' ? window.scrollY : 0
      )
      if (moodRef.current) {
        updateMoodState(moodRef.current, weather.type, isDark, dt)
      }

      effectModule.update(effectState, engineCtx)

      ctx.save()
      ctx.setTransform(engineCtx.dpr, 0, 0, engineCtx.dpr, 0, 0)
      ctx.clearRect(0, 0, engineCtx.width, engineCtx.height)

      effectModule.draw(ctx, effectState, engineCtx)

      // Dark-mode selective bloom on bright elements (Step 4)
      renderDarkThemeBloom(ctx, engineCtx)

      // Color mood tint, gentle vignette, and light tiled grain (Step 6)
      if (moodRef.current) {
        applyMoodVignetteAndGrain(ctx, moodRef.current, engineCtx)
      }

      ctx.restore()

      // Dynamic auto-quality downshift if frame budget exceeds ~15ms on Auto
      const frameRenderMs = performance.now() - frameStart
      renderCostEma = renderCostEma * 0.85 + frameRenderMs * 0.15
      if (qualitySetting === 'auto' && adaptiveStepDown < 2) {
        if (renderCostEma > 15.5) {
          slowFrames += 1
          if (slowFrames >= 20) {
            adaptiveStepDown += 1
            slowFrames = 0
            engineCtx.quality = resolveQualityPreset('auto', adaptiveStepDown)
          }
        } else {
          slowFrames = Math.max(0, slowFrames - 1)
        }
      }

      rafId = requestAnimationFrame(drawFrame)
    }

    rafId = requestAnimationFrame(drawFrame)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [weather, theme, isVisible, isEnabled, config.weatherQuality])

  if (!isEnabled) return null

  const handleUsePreciseLocation = async () => {
    if (isLocating) return
    setIsLocating(true)
    try {
      if (config.weatherMode === 'auto') {
        const precise = await fetchWeatherWithPreciseLocation()
        if (precise) {
          setWeather({
            type: precise.type,
            intensity: precise.intensity,
            windFactor: precise.windFactor,
            location: precise.location,
            temperatureC: precise.temperatureC,
            isPreciseGeo: true,
          })
        }
      } else {
        const geo = await resolvePreciseBrowserGeo()
        if (geo?.city) {
          setWeather((prev) =>
            prev
              ? { ...prev, location: geo.city, isPreciseGeo: true }
              : {
                  type: config.weatherMode as WeatherType,
                  intensity: config.weatherIntensity,
                  location: geo.city,
                  isPreciseGeo: true,
                }
          )
        }
      }
    } finally {
      setIsLocating(false)
    }
  }

  return (
    <>
      <div className={`absolute inset-0 pointer-events-none overflow-hidden ${className}`}>
        <canvas ref={canvasRef} className="w-full h-full" aria-hidden="true" />
      </div>
      {weather && config.weatherShowBadge && (
        <button
          type="button"
          onClick={() => void handleUsePreciseLocation()}
          disabled={isLocating}
          title={
            weather.isPreciseGeo
              ? 'Using device location (click to refresh)'
              : 'Approximate IP location — click to use exact device location'
          }
          className={`pointer-events-auto absolute z-30 ${badgeClassName} flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-medium backdrop-blur-md shadow-sm transition-opacity hover:opacity-100 opacity-95 cursor-pointer`}
          style={{
            background: theme === 'dark' ? 'rgba(16, 26, 44, 0.78)' : 'rgba(255, 255, 255, 0.86)',
            border:
              theme === 'dark'
                ? '1px solid rgba(120, 152, 186, 0.35)'
                : '1px solid rgba(186, 202, 224, 0.75)',
            color: theme === 'dark' ? 'rgba(210, 226, 246, 0.96)' : 'rgba(30, 56, 94, 0.95)',
          }}
        >
          <WeatherIcon type={weather.type} />
          <span>
            {isLocating ? 'Locating…' : weather.location || 'Local Weather'}
            {!isLocating && typeof weather.temperatureC === 'number'
              ? ` · ${weather.temperatureC}°C`
              : ''}
          </span>
        </button>
      )}
    </>
  )
}

const WeatherIcon: React.FC<{ type: WeatherType }> = ({ type }) => {
  const size = 14

  switch (type) {
    case 'rain':
    case 'drizzle':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M16 13v8M8 13v8M12 15v8" strokeLinecap="round" />
          <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" />
        </svg>
      )
    case 'snow':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07l14.14-14.14" strokeLinecap="round" />
        </svg>
      )
    case 'thunderstorm':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9" />
          <path d="M13 11l-4 6h6l-4 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'clouds':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
        </svg>
      )
    case 'mist':
    case 'fog':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 5h14M5 9h14M5 13h14M5 17h14" strokeLinecap="round" />
        </svg>
      )
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" strokeLinecap="round" />
        </svg>
      )
  }
}

export default WeatherEffect
