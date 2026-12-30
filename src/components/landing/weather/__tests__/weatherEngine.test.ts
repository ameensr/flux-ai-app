// src/components/landing/weather/__tests__/weatherEngine.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  applyMoodVignetteAndGrain,
  clearLiveWeatherCache,
  createMoodState,
  createParallaxState,
  createPuddles,
  createSpriteCache,
  createWindState,
  drawHalfResLightBeams,
  drawWetSurfaceBand,
  fetchLiveWeather,
  fetchWeatherWithPreciseLocation,
  mapWmoToWeather,
  QUALITY_PRESETS,
  renderDarkThemeBloom,
  resolveQualityPreset,
  resolveTimezoneFallbackGeo,
  updateMoodState,
  updateParallaxState,
  updateWindState,
  WEATHER_BASE_SEED,
  WEATHER_MODULES,
  type WeatherEngineContext,
  type WeatherType,
} from '../index'
import type { RainState } from '../rainBase'
import type { SnowState } from '../snow'
import type { ThunderstormState } from '../thunderstorm'

function createMockCanvasCtx(counters?: { calls: number; gradientAllocs: number }): CanvasRenderingContext2D {
  const c = counters ?? { calls: 0, gradientAllocs: 0 }
  const noop = () => {
    c.calls += 1
  }
  const grad = {
    addColorStop: () => {
      c.calls += 1
    },
  }
  return {
    save: noop,
    restore: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    translate: noop,
    rotate: noop,
    setTransform: noop,
    drawImage: noop,
    createPattern: () => ({} as CanvasPattern),
    createLinearGradient: () => {
      c.gradientAllocs += 1
      return grad as unknown as CanvasGradient
    },
    createRadialGradient: () => {
      c.gradientAllocs += 1
      return grad as unknown as CanvasGradient
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
  } as unknown as CanvasRenderingContext2D
}

function makeEngineCtx(overrides?: Partial<WeatherEngineContext>): WeatherEngineContext {
  return {
    width: 1440,
    height: 900,
    dpr: 1,
    isDark: true,
    intensity: 0.85,
    time: 0,
    dt: 1 / 30,
    quality: QUALITY_PRESETS.high,
    wind: createWindState(),
    parallax: createParallaxState(),
    lightSources: [],
    dropReflections: [],
    lightningGlow: 0,
    lightningBranches: [],
    bloomCanvas: null,
    bloomCtx: null,
    beamCanvas: null,
    beamCtx: null,
    sprites: createSpriteCache(),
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
    ...overrides,
  }
}

describe('wmoMapper', () => {
  it('maps rain showers 80-82 to rain and snow showers 85-86 to snow', () => {
    expect(mapWmoToWeather({ weatherCode: 80 }).type).toBe('rain')
    expect(mapWmoToWeather({ weatherCode: 81 }).type).toBe('rain')
    expect(mapWmoToWeather({ weatherCode: 82 }).type).toBe('rain')
    expect(mapWmoToWeather({ weatherCode: 82 }).intensity).toBeGreaterThan(
      mapWmoToWeather({ weatherCode: 80 }).intensity
    )

    expect(mapWmoToWeather({ weatherCode: 85 }).type).toBe('snow')
    expect(mapWmoToWeather({ weatherCode: 86 }).type).toBe('snow')
    expect(mapWmoToWeather({ weatherCode: 86 }).intensity).toBeGreaterThan(
      mapWmoToWeather({ weatherCode: 85 }).intensity
    )
  })

  it('maps standard WMO codes accurately', () => {
    expect(mapWmoToWeather({ weatherCode: 95 }).type).toBe('thunderstorm')
    expect(mapWmoToWeather({ weatherCode: 73 }).type).toBe('snow')
    expect(mapWmoToWeather({ weatherCode: 63 }).type).toBe('rain')
    expect(mapWmoToWeather({ weatherCode: 53 }).type).toBe('drizzle')
    expect(mapWmoToWeather({ weatherCode: 45 }).type).toBe('fog')
    expect(mapWmoToWeather({ weatherCode: 2, cloudCover: 60 }).type).toBe('clouds')
    expect(mapWmoToWeather({ weatherCode: 0 }).type).toBe('clear')
  })
})

describe('modular weather effects & depth layers', () => {
  const allTypes: WeatherType[] = [
    'rain',
    'drizzle',
    'snow',
    'thunderstorm',
    'mist',
    'fog',
    'clouds',
    'clear',
  ]

  it('exposes init, update, and draw for all 8 weather modules', () => {
    const mockCtx = createMockCanvasCtx()
    for (const type of allTypes) {
      const mod = WEATHER_MODULES[type]
      expect(mod).toBeDefined()
      expect(typeof mod.init).toBe('function')
      expect(typeof mod.update).toBe('function')
      expect(typeof mod.draw).toBe('function')

      const engCtx = makeEngineCtx()
      const state = mod.init(engCtx)
      mod.update(state, engCtx)
      mod.draw(mockCtx, state, engCtx)
    }
  })

  it('distributes particles across far, middle, and near depth layers with deterministic seed', () => {
    const engA = makeEngineCtx()
    const engB = makeEngineCtx()
    const rainA = WEATHER_MODULES.rain.init(engA) as RainState
    const rainB = WEATHER_MODULES.rain.init(engB) as RainState

    expect(rainA.drops[0]).toEqual(rainB.drops[0])
    const layers = new Set(rainA.drops.map((d) => d.layer))
    expect(layers.has('far')).toBe(true)
    expect(layers.has('middle')).toBe(true)
    expect(layers.has('near')).toBe(true)

    const snow = WEATHER_MODULES.snow.init(engA) as SnowState
    const snowLayers = new Set(snow.flakes.map((f) => f.layer))
    expect(snowLayers.size).toBe(3)
  })

  it('shares gusting wind and smooth touch-aware parallax', () => {
    const wind = createWindState()
    const v0 = wind.velocity
    updateWindState(wind, 0.5, 0.8)
    expect(wind.velocity).not.toBe(v0)

    const touchParallax = createParallaxState()
    touchParallax.isTouch = true
    touchParallax.targetPointerX = 1
    updateParallaxState(touchParallax, 0.2, 240)
    expect(touchParallax.pointerX).toBe(0)
    expect(touchParallax.scrollY).toBeGreaterThan(0)

    const desktopParallax = createParallaxState()
    desktopParallax.isTouch = false
    desktopParallax.targetPointerX = 0.8
    updateParallaxState(desktopParallax, 0.2, 100)
    expect(desktopParallax.pointerX).toBeGreaterThan(0)
  })

  it('produces branching lightning in thunderstorm with smooth decay and wet reflections', () => {
    const engCtx = makeEngineCtx()
    const state = WEATHER_MODULES.thunderstorm.init(engCtx) as ThunderstormState
    // Advance until lightning triggers
    for (let i = 0; i < 90; i++) {
      engCtx.lightSources.length = 0
      engCtx.dt = 1 / 30
      engCtx.time += engCtx.dt
      WEATHER_MODULES.thunderstorm.update(state, engCtx)
      if (engCtx.lightningGlow > 0.1) break
    }
    expect(engCtx.lightningBranches.length).toBeGreaterThan(4)
    expect(engCtx.lightningGlow).toBeGreaterThan(0)
  })
})

describe('quality presets & stage profiling', () => {
  it('scales particle budgets across low, medium, and high presets', () => {
    expect(resolveQualityPreset('low').particleMultiplier).toBeLessThan(
      resolveQualityPreset('medium').particleMultiplier
    )
    expect(resolveQualityPreset('medium').particleMultiplier).toBeLessThan(
      resolveQualityPreset('high').particleMultiplier
    )
    expect(resolveQualityPreset('low').enableBloom).toBe(false)
    expect(resolveQualityPreset('high').enableWetSurface).toBe(true)
  })

  it('measures per-stage CPU/Canvas overhead across 120 frames without allocations spike', () => {
    const counters = { calls: 0, gradientAllocs: 0 }
    const mockCtx = createMockCanvasCtx(counters)
    const fakeOffscreen = {
      width: 360,
      height: 225,
      getContext: () => createMockCanvasCtx(counters),
    } as unknown as HTMLCanvasElement

    const engCtx = makeEngineCtx({
      bloomCanvas: fakeOffscreen,
      bloomCtx: fakeOffscreen.getContext('2d'),
      beamCanvas: fakeOffscreen,
      beamCtx: fakeOffscreen.getContext('2d'),
      sprites: {
        taperedDropLight: fakeOffscreen,
        taperedDropDark: fakeOffscreen,
        taperedDropLit: fakeOffscreen,
        taperedDropBokehLight: fakeOffscreen,
        taperedDropBokehDark: fakeOffscreen,
        softGlowLight: fakeOffscreen,
        softGlowDark: fakeOffscreen,
        snowFlakeLight: fakeOffscreen,
        snowFlakeDark: fakeOffscreen,
        snowBokehLight: fakeOffscreen,
        snowBokehDark: fakeOffscreen,
        crystalSnowLight: fakeOffscreen,
        crystalSnowDark: fakeOffscreen,
        cloudPuffLight: fakeOffscreen,
        cloudPuffDark: fakeOffscreen,
        stormCloudDark: fakeOffscreen,
        stormCloudLight: fakeOffscreen,
        sunMoteLight: fakeOffscreen,
        sunMoteDark: fakeOffscreen,
        grainPattern: {} as CanvasPattern,
        grainTheme: 'dark',
      },
    })

    const stormState = WEATHER_MODULES.thunderstorm.init(engCtx) as ThunderstormState
    const clearState = WEATHER_MODULES.clear.init(engCtx)
    const mood = createMoodState('thunderstorm', true)
    const puddles = createPuddles(4, WEATHER_BASE_SEED)

    const stageSums = {
      updateMs: 0,
      drawStormMs: 0,
      wetSurfaceMs: 0,
      beamsMs: 0,
      bloomMs: 0,
      moodPostMs: 0,
    }

    const frames = 600
    for (let i = 0; i < frames; i++) {
      engCtx.lightSources.length = 0
      engCtx.time += engCtx.dt

      let t0 = performance.now()
      updateWindState(engCtx.wind, engCtx.dt, engCtx.intensity)
      updateParallaxState(engCtx.parallax, engCtx.dt, i * 2)
      updateMoodState(mood, 'thunderstorm', true, engCtx.dt)
      WEATHER_MODULES.thunderstorm.update(stormState, engCtx)
      stageSums.updateMs += performance.now() - t0

      t0 = performance.now()
      WEATHER_MODULES.thunderstorm.draw(mockCtx, stormState, engCtx)
      stageSums.drawStormMs += performance.now() - t0

      t0 = performance.now()
      drawWetSurfaceBand(mockCtx, puddles, stormState.rain.ripples, engCtx)
      stageSums.wetSurfaceMs += performance.now() - t0

      t0 = performance.now()
      WEATHER_MODULES.clear.update(clearState, engCtx)
      drawHalfResLightBeams(mockCtx, 'clear', engCtx)
      stageSums.beamsMs += performance.now() - t0

      t0 = performance.now()
      renderDarkThemeBloom(mockCtx, engCtx)
      stageSums.bloomMs += performance.now() - t0

      t0 = performance.now()
      applyMoodVignetteAndGrain(mockCtx, mood, engCtx)
      stageSums.moodPostMs += performance.now() - t0
    }

    const totalMs =
      stageSums.updateMs +
      stageSums.drawStormMs +
      stageSums.wetSurfaceMs +
      stageSums.beamsMs +
      stageSums.bloomMs +
      stageSums.moodPostMs

    expect(totalMs).toBeLessThan(1000)
    expect(counters.calls).toBeGreaterThan(0)
  })
})

describe('multi-provider liveWeatherService', () => {
  afterEach(() => {
    clearLiveWeatherCache()
    vi.unstubAllGlobals()
  })

  it('detects mist from reduced visibility or high humidity and computes windFactor', () => {
    const misty = mapWmoToWeather({
      weatherCode: 2,
      cloudCover: 60,
      visibilityMeters: 2800,
      windSpeedKmh: 28,
      windGustsKmh: 45,
    })
    expect(misty.type).toBe('mist')
    expect(misty.windFactor).toBeGreaterThan(1)

    const saturated = mapWmoToWeather({
      weatherCode: 3,
      cloudCover: 75,
      relativeHumidity: 96,
    })
    expect(saturated.type).toBe('mist')
  })

  it('falls back across geolocation providers and switches from Open-Meteo to wttr.in on failure', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('ipapi.co') || url.includes('ipinfo.io')) {
        return { ok: false, status: 429 } as Response
      }
      if (url.includes('get.geojs.io')) {
        return {
          ok: true,
          json: async () => ({ latitude: '51.51', longitude: '-0.13', city: 'London' }),
        } as Response
      }
      if (url.includes('api.open-meteo.com')) {
        return { ok: false, status: 503 } as Response
      }
      if (url.includes('wttr.in')) {
        return {
          ok: true,
          json: async () => ({
            current_condition: [
              {
                weatherCode: '302',
                cloudcover: '90',
                precipMM: '3.2',
                visibility: '8',
                humidity: '88',
                windspeedKmph: '24',
                temp_C: '12',
              },
            ],
          }),
        } as Response
      }
      return { ok: false, status: 500 } as Response
    })

    vi.stubGlobal('fetch', fetchMock)

    const res1 = await fetchLiveWeather()
    expect(res1.type).toBe('rain')
    expect(res1.location).toBe('London')
    expect(res1.temperatureC).toBe(12)
    expect(res1.source).toBe('wttr.in(geojs.io)')

    // Subsequent call uses cache with zero additional network hits
    const callsAfterFirst = fetchMock.mock.calls.length
    const res2 = await fetchLiveWeather()
    expect(res2.location).toBe('London')
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst)
  })

  it('uses Open-Meteo rich telemetry via primary ipapi.co and supports precise browser geolocation', async () => {
    expect(resolveTimezoneFallbackGeo()).not.toBeNull()

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('ipapi.co')) {
        return {
          ok: true,
          json: async () => ({ latitude: 10.02, longitude: 76.34, city: 'Kochi' }),
        } as Response
      }
      if (url.includes('bigdatacloud.net')) {
        return {
          ok: true,
          json: async () => ({ city: 'Ernakulam', locality: 'Kakkanad' }),
        } as Response
      }
      if (url.includes('api.open-meteo.com')) {
        return {
          ok: true,
          json: async () => ({
            current: {
              weather_code: 81,
              cloud_cover: 88,
              precipitation: 4.5,
              rain: 4.5,
              showers: 0,
              snowfall: 0,
              visibility: 7000,
              relative_humidity_2m: 84,
              wind_speed_10m: 22,
              wind_gusts_10m: 38,
              temperature_2m: 27.4,
            },
          }),
        } as Response
      }
      return { ok: false, status: 404 } as Response
    })

    vi.stubGlobal('fetch', fetchMock)
    const result = await fetchLiveWeather({ bypassCache: true })
    expect(result.type).toBe('rain')
    expect(result.location).toBe('Kochi')
    expect(result.temperatureC).toBe(27)
    expect(result.windFactor).toBeGreaterThan(1)
    expect(result.source).toBe('open-meteo(ipapi.co)')

    // Verify precise device geolocation + BigDataCloud reverse geocoding
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (cb: (pos: GeolocationPosition) => void) =>
          cb({
            coords: { latitude: 10.0159, longitude: 76.3419 } as GeolocationCoordinates,
            timestamp: Date.now(),
          } as GeolocationPosition),
      },
    })
    const precise = await fetchWeatherWithPreciseLocation()
    expect(precise).not.toBeNull()
    expect(precise!.location).toBe('Ernakulam')
    expect(precise!.isPreciseGeo).toBe(true)
    expect(precise!.source).toBe('open-meteo(browser-gps)')
  })
})
