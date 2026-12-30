// src/components/landing/weather/liveWeatherService.ts
// Resilient multi-provider geolocation + live weather pipeline:
// 1. Silent browser Geolocation + BigDataCloud reverse-geocode when permission is already granted
//    (or explicitly requested by clicking the location badge)
// 2. Cascaded HTTPS CORS IP geolocation prioritizing ipapi.co -> ipinfo.io -> geojs.io -> ipwho.is
// 3. Browser IANA timezone regional coordinate fallback
// 4. Redundant Open-Meteo -> wttr.in live weather + session/memory caching

import type { WeatherType } from './types'
import { mapWmoToWeather } from './wmoMapper'

export interface LiveWeatherResult {
  type: WeatherType
  intensity: number
  windFactor: number
  location?: string
  temperatureC?: number
  isPreciseGeo?: boolean
  source: string
  fetchedAt: number
}

export interface GeoCoords {
  latitude: number
  longitude: number
  city?: string
  geoSource: string
  isPrecise?: boolean
}

const GEO_CACHE_KEY = 'qub_weather_geo_v2'
const WEATHER_CACHE_KEY = 'qub_weather_live_v2'
const PRECISE_OPT_IN_KEY = 'qub_weather_precise_optin_v1'
const GEO_TTL_MS = 30 * 60 * 1000 // 30 minutes
const WEATHER_TTL_MS = 10 * 60 * 1000 // 10 minutes
const REQUEST_TIMEOUT_MS = 4500

let inFlightWeatherPromise: Promise<LiveWeatherResult> | null = null

const TIMEZONE_COORDS: Record<string, { lat: number; lon: number; city: string }> = {
  'Asia/Kolkata': { lat: 12.97, lon: 77.59, city: 'India' },
  'Asia/Calcutta': { lat: 22.57, lon: 88.36, city: 'Kolkata' },
  'Asia/Dubai': { lat: 25.2, lon: 55.27, city: 'Dubai' },
  'Asia/Singapore': { lat: 1.35, lon: 103.82, city: 'Singapore' },
  'Asia/Tokyo': { lat: 35.68, lon: 139.76, city: 'Tokyo' },
  'Europe/London': { lat: 51.51, lon: -0.13, city: 'London' },
  'Europe/Berlin': { lat: 52.52, lon: 13.4, city: 'Berlin' },
  'Europe/Paris': { lat: 48.86, lon: 2.35, city: 'Paris' },
  'America/New_York': { lat: 40.71, lon: -74.01, city: 'New York' },
  'America/Chicago': { lat: 41.88, lon: -87.63, city: 'Chicago' },
  'America/Denver': { lat: 39.74, lon: -104.99, city: 'Denver' },
  'America/Los_Angeles': { lat: 34.05, lon: -118.24, city: 'Los Angeles' },
  'America/Toronto': { lat: 43.65, lon: -79.38, city: 'Toronto' },
  'Australia/Sydney': { lat: -33.87, lon: 151.21, city: 'Sydney' },
}

function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms)
  }
  return undefined
}

const memoryCache = new Map<string, { savedAt: number; value: unknown }>()

function readCache<T>(key: string, ttlMs: number): T | null {
  const mem = memoryCache.get(key)
  if (mem && Date.now() - mem.savedAt <= ttlMs) {
    return mem.value as T
  }
  try {
    if (typeof sessionStorage === 'undefined') return null
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { savedAt: number; value: T }
    if (!parsed || typeof parsed.savedAt !== 'number' || Date.now() - parsed.savedAt > ttlMs) {
      return null
    }
    memoryCache.set(key, parsed)
    return parsed.value
  } catch {
    return null
  }
}

function writeCache<T>(key: string, value: T): void {
  const entry = { savedAt: Date.now(), value }
  memoryCache.set(key, entry)
  try {
    if (typeof sessionStorage === 'undefined') return
    sessionStorage.setItem(key, JSON.stringify(entry))
  } catch {
    // Ignore storage quota or private-mode exceptions
  }
}

export function clearLiveWeatherCache(): void {
  inFlightWeatherPromise = null
  memoryCache.clear()
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(GEO_CACHE_KEY)
      sessionStorage.removeItem(WEATHER_CACHE_KEY)
      sessionStorage.removeItem('qub_weather_geo_v1')
      sessionStorage.removeItem('qub_weather_live_v1')
    }
  } catch {
    // Ignore
  }
}

export function resolveTimezoneFallbackGeo(): GeoCoords | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!tz) return null
    const exact = TIMEZONE_COORDS[tz]
    if (exact) {
      return { latitude: exact.lat, longitude: exact.lon, city: exact.city, geoSource: 'timezone' }
    }
    const region = tz.split('/')[0]
    if (region === 'Asia') return { latitude: 19.08, longitude: 72.88, geoSource: 'timezone' }
    if (region === 'Europe') return { latitude: 50.11, longitude: 8.68, geoSource: 'timezone' }
    if (region === 'America') return { latitude: 39.83, longitude: -98.58, geoSource: 'timezone' }
    if (region === 'Australia') return { latitude: -33.87, longitude: 151.21, geoSource: 'timezone' }
    return null
  } catch {
    return null
  }
}

async function reverseGeocodeCity(lat: number, lon: number): Promise<string | undefined> {
  try {
    const url =
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}&localityLanguage=en`
    const res = await fetch(url, { signal: timeoutSignal(REQUEST_TIMEOUT_MS) })
    if (!res.ok) return undefined
    const d = await res.json()
    return d?.city || d?.locality || d?.principalSubdivision || undefined
  } catch {
    return undefined
  }
}

async function hasGrantedGeolocationPermission(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return false
    const status = await navigator.permissions.query({ name: 'geolocation' })
    return status.state === 'granted'
  } catch {
    return false
  }
}

async function getBrowserCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return null
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        })
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 10 * 60 * 1000 }
    )
  })
}

export async function resolvePreciseBrowserGeo(): Promise<GeoCoords | null> {
  const coords = await getBrowserCoordinates()
  if (!coords) return null
  const city = await reverseGeocodeCity(coords.latitude, coords.longitude)
  const resolved: GeoCoords = {
    latitude: coords.latitude,
    longitude: coords.longitude,
    city: city || 'Local Area',
    geoSource: 'browser-gps',
    isPrecise: true,
  }
  writeCache(GEO_CACHE_KEY, resolved)
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PRECISE_OPT_IN_KEY, '1')
    }
  } catch {
    // Ignore
  }
  return resolved
}

async function tryGeoProvider(
  url: string,
  parse: (data: any) => GeoCoords | null
): Promise<GeoCoords | null> {
  try {
    const res = await fetch(url, { signal: timeoutSignal(REQUEST_TIMEOUT_MS) })
    if (!res.ok) return null
    const data = await res.json()
    return parse(data)
  } catch {
    return null
  }
}

export async function resolveVisitorGeo(bypassCache = false): Promise<GeoCoords | null> {
  if (!bypassCache) {
    const cached = readCache<GeoCoords>(GEO_CACHE_KEY, GEO_TTL_MS)
    if (cached) return cached
  }

  // Use accurate browser GPS silently if permission is already granted
  const granted = await hasGrantedGeolocationPermission()
  const optedIn =
    typeof localStorage !== 'undefined' && localStorage.getItem(PRECISE_OPT_IN_KEY) === '1'
  if (granted || optedIn) {
    const precise = await resolvePreciseBrowserGeo()
    if (precise) return precise
  }

  // Primary IP geolocation cascade (ipapi.co first, then ipinfo.io, geojs.io, ipwho.is)
  const providers: Array<() => Promise<GeoCoords | null>> = [
    () =>
      tryGeoProvider('https://ipapi.co/json/', (d) =>
        d && !d.error && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))
          ? {
              latitude: Number(d.latitude),
              longitude: Number(d.longitude),
              city: d.city || d.region || undefined,
              geoSource: 'ipapi.co',
            }
          : null
      ),
    () =>
      tryGeoProvider('https://ipinfo.io/json', (d) => {
        if (!d || d.bogon || typeof d.loc !== 'string') return null
        const [latStr, lonStr] = d.loc.split(',')
        const lat = Number(latStr)
        const lon = Number(lonStr)
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
        return {
          latitude: lat,
          longitude: lon,
          city: d.city || d.region || undefined,
          geoSource: 'ipinfo.io',
        }
      }),
    () =>
      tryGeoProvider('https://get.geojs.io/v1/ip/geo.json', (d) =>
        d && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))
          ? {
              latitude: Number(d.latitude),
              longitude: Number(d.longitude),
              city: d.city || d.region || undefined,
              geoSource: 'geojs.io',
            }
          : null
      ),
    () =>
      tryGeoProvider('https://ipwho.is/', (d) =>
        d && d.success !== false && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))
          ? {
              latitude: Number(d.latitude),
              longitude: Number(d.longitude),
              city: d.city || d.region || undefined,
              geoSource: 'ipwho.is',
            }
          : null
      ),
  ]

  for (const run of providers) {
    const coords = await run()
    if (coords) {
      writeCache(GEO_CACHE_KEY, coords)
      return coords
    }
  }

  const tzFallback = resolveTimezoneFallbackGeo()
  if (tzFallback) {
    writeCache(GEO_CACHE_KEY, tzFallback)
  }
  return tzFallback
}

async function fetchOpenMeteo(geo: GeoCoords): Promise<LiveWeatherResult | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(geo.latitude)}` +
      `&longitude=${encodeURIComponent(geo.longitude)}` +
      `&current=weather_code,temperature_2m,relative_humidity_2m,precipitation,rain,showers,snowfall,cloud_cover,wind_speed_10m,wind_gusts_10m,visibility`
    const res = await fetch(url, { signal: timeoutSignal(REQUEST_TIMEOUT_MS) })
    if (!res.ok) return null
    const json = await res.json()
    const current = json?.current
    if (!current || typeof current.weather_code !== 'number') return null

    const mapped = mapWmoToWeather({
      weatherCode: current.weather_code,
      cloudCover: current.cloud_cover ?? 0,
      precipitation: current.precipitation ?? 0,
      rain: current.rain ?? 0,
      showers: current.showers ?? 0,
      snowfall: current.snowfall ?? 0,
      visibilityMeters: typeof current.visibility === 'number' ? current.visibility : undefined,
      relativeHumidity:
        typeof current.relative_humidity_2m === 'number' ? current.relative_humidity_2m : undefined,
      windSpeedKmh: typeof current.wind_speed_10m === 'number' ? current.wind_speed_10m : undefined,
      windGustsKmh: typeof current.wind_gusts_10m === 'number' ? current.wind_gusts_10m : undefined,
    })

    return {
      type: mapped.type,
      intensity: mapped.intensity,
      windFactor: mapped.windFactor,
      location: geo.city,
      temperatureC:
        typeof current.temperature_2m === 'number' ? Math.round(current.temperature_2m) : undefined,
      isPreciseGeo: geo.isPrecise,
      source: `open-meteo(${geo.geoSource})`,
      fetchedAt: Date.now(),
    }
  } catch {
    return null
  }
}

function normalizeWttrCode(codeStr: string): number {
  const code = Number(codeStr)
  if (code === 200 || code === 386 || code === 389 || code === 392 || code === 395) return 95
  if (code === 368 || code === 371) return 85
  if (code === 353 || code === 356 || code === 359) return 80
  if (code === 227 || code === 230 || code === 323 || code === 326 || code === 329 || code === 332 || code === 335 || code === 338) return 73
  if (code === 293 || code === 296 || code === 299 || code === 302 || code === 305 || code === 308) return 63
  if (code === 263 || code === 266 || code === 281 || code === 284) return 53
  if (code === 143 || code === 248 || code === 260) return 45
  if (code === 116 || code === 119 || code === 122) return 2
  return 0
}

async function fetchWttrFallback(geo: GeoCoords): Promise<LiveWeatherResult | null> {
  try {
    const url = `https://wttr.in/${geo.latitude.toFixed(2)},${geo.longitude.toFixed(2)}?format=j1`
    const res = await fetch(url, { signal: timeoutSignal(REQUEST_TIMEOUT_MS) })
    if (!res.ok) return null
    const json = await res.json()
    const cond = json?.current_condition?.[0]
    if (!cond) return null

    const mapped = mapWmoToWeather({
      weatherCode: normalizeWttrCode(cond.weatherCode),
      cloudCover: Number(cond.cloudcover ?? 0),
      precipitation: Number(cond.precipMM ?? 0),
      visibilityMeters: Number.isFinite(Number(cond.visibility))
        ? Number(cond.visibility) * 1000
        : undefined,
      relativeHumidity: Number.isFinite(Number(cond.humidity)) ? Number(cond.humidity) : undefined,
      windSpeedKmh: Number.isFinite(Number(cond.windspeedKmph))
        ? Number(cond.windspeedKmph)
        : undefined,
    })

    const areaName = json?.nearest_area?.[0]?.areaName?.[0]?.value
    const temp = Number(cond.temp_C)

    return {
      type: mapped.type,
      intensity: mapped.intensity,
      windFactor: mapped.windFactor,
      location: geo.city || areaName || undefined,
      temperatureC: Number.isFinite(temp) ? Math.round(temp) : undefined,
      isPreciseGeo: geo.isPrecise,
      source: `wttr.in(${geo.geoSource})`,
      fetchedAt: Date.now(),
    }
  } catch {
    return null
  }
}

async function fetchWeatherForGeo(geo: GeoCoords): Promise<LiveWeatherResult> {
  const openMeteo = await fetchOpenMeteo(geo)
  if (openMeteo) {
    writeCache(WEATHER_CACHE_KEY, openMeteo)
    return openMeteo
  }

  const wttr = await fetchWttrFallback(geo)
  if (wttr) {
    writeCache(WEATHER_CACHE_KEY, wttr)
    return wttr
  }

  return {
    type: 'clear',
    intensity: 0.35,
    windFactor: 0.7,
    location: geo.city,
    isPreciseGeo: geo.isPrecise,
    source: `fallback(${geo.geoSource})`,
    fetchedAt: Date.now(),
  }
}

/**
 * Explicitly upgrades location accuracy using browser Geolocation API (called on user click).
 */
export async function fetchWeatherWithPreciseLocation(): Promise<LiveWeatherResult | null> {
  const geo = await resolvePreciseBrowserGeo()
  if (!geo) return null
  return fetchWeatherForGeo(geo)
}

/**
 * Resolves live visitor weather reliably via silent precise GPS (if already granted)
 * or cascaded geolocation & redundant weather APIs with caching and deduplication.
 */
export async function fetchLiveWeather(options?: { bypassCache?: boolean }): Promise<LiveWeatherResult> {
  const bypassCache = options?.bypassCache ?? false

  if (!bypassCache) {
    const cached = readCache<LiveWeatherResult>(WEATHER_CACHE_KEY, WEATHER_TTL_MS)
    if (cached) return cached
    if (inFlightWeatherPromise) return inFlightWeatherPromise
  }

  const task = (async (): Promise<LiveWeatherResult> => {
    try {
      const geo = await resolveVisitorGeo(bypassCache)
      if (!geo) {
        return {
          type: 'clear',
          intensity: 0.35,
          windFactor: 0.7,
          source: 'fallback',
          fetchedAt: Date.now(),
        }
      }
      return await fetchWeatherForGeo(geo)
    } finally {
      inFlightWeatherPromise = null
    }
  })()

  if (!bypassCache) {
    inFlightWeatherPromise = task
  }
  return task
}
