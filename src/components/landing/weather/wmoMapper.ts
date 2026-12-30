// src/components/landing/weather/wmoMapper.ts
// Maps Open-Meteo WMO weather interpretation codes + meteorological telemetry to WeatherType, intensity, and wind hints.

import type { WeatherType } from './types'

export interface WmoInput {
  weatherCode: number
  cloudCover?: number
  precipitation?: number
  rain?: number
  showers?: number
  snowfall?: number
  visibilityMeters?: number
  relativeHumidity?: number
  windSpeedKmh?: number
  windGustsKmh?: number
}

export interface MappedWeather {
  type: WeatherType
  intensity: number
  windFactor: number
}

function computeWindFactor(windSpeedKmh?: number, windGustsKmh?: number): number {
  const speed = Math.max(0, windSpeedKmh ?? 12)
  const gusts = Math.max(speed, windGustsKmh ?? speed)
  // Normalize typical 0–65 km/h surface winds cleanly into ~0.4–2.0 wind multiplier
  const effective = speed * 0.65 + gusts * 0.35
  return Math.max(0.35, Math.min(2.1, 0.35 + (effective / 38)))
}

/**
 * Maps Open-Meteo WMO weather code and live atmospheric telemetry into an internal
 * WeatherType, normalized intensity [0.1, 1], and real windFactor.
 *
 * Includes rain showers (80–82) -> 'rain', snow showers (85–86) -> 'snow',
 * and humidity/visibility-based mist detection.
 */
export function mapWmoToWeather(input: WmoInput): MappedWeather {
  const {
    weatherCode,
    cloudCover = 0,
    precipitation = 0,
    rain = 0,
    showers = 0,
    snowfall = 0,
    visibilityMeters,
    relativeHumidity,
    windSpeedKmh,
    windGustsKmh,
  } = input

  const windFactor = computeWindFactor(windSpeedKmh, windGustsKmh)
  const totalLiquid = Math.max(precipitation, rain + showers)

  // 95–99: Thunderstorm with slight/moderate rain or hail
  if (weatherCode >= 95) {
    return {
      type: 'thunderstorm',
      intensity: weatherCode >= 96 ? 0.92 : 0.82,
      windFactor,
    }
  }

  // 85–86: Slight or heavy snow showers -> snow
  if (weatherCode >= 85 && weatherCode <= 86) {
    return {
      type: 'snow',
      intensity: weatherCode === 86 ? 0.88 : 0.55,
      windFactor,
    }
  }

  // 80–82: Slight, moderate, or violent rain showers -> rain
  if (weatherCode >= 80 && weatherCode <= 82) {
    return {
      type: 'rain',
      intensity: weatherCode === 82 ? 0.95 : weatherCode === 81 ? 0.72 : 0.48,
      windFactor,
    }
  }

  // 71–77: Snow fall & snow grains
  if (weatherCode >= 71 && weatherCode <= 77) {
    return {
      type: 'snow',
      intensity: weatherCode >= 75 ? 0.9 : weatherCode >= 73 ? 0.6 : 0.35,
      windFactor,
    }
  }

  // 61–67: Rain & freezing rain
  if (weatherCode >= 61 && weatherCode <= 67) {
    return {
      type: 'rain',
      intensity: weatherCode >= 65 ? 0.9 : weatherCode >= 63 ? 0.62 : 0.38,
      windFactor,
    }
  }

  // 51–57: Drizzle & freezing drizzle
  if (weatherCode >= 51 && weatherCode <= 57) {
    return {
      type: 'drizzle',
      intensity: weatherCode >= 55 ? 0.58 : 0.42,
      windFactor,
    }
  }

  // 45–48: Fog and depositing rime fog (distinguish lighter mist vs dense fog by visibility)
  if (weatherCode >= 45 && weatherCode <= 48) {
    if (visibilityMeters !== undefined && visibilityMeters >= 1500) {
      return {
        type: 'mist',
        intensity: Math.max(0.45, Math.min(0.8, 1 - visibilityMeters / 6000)),
        windFactor,
      }
    }
    return {
      type: 'fog',
      intensity: weatherCode === 48 ? 0.74 : 0.62,
      windFactor,
    }
  }

  // Active precipitation or snowfall even when WMO code lags behind
  if (snowfall > 0) {
    return { type: 'snow', intensity: Math.min(1, snowfall * 0.5 + 0.32), windFactor }
  }
  if (totalLiquid > 0) {
    return {
      type: totalLiquid > 2 ? 'rain' : 'drizzle',
      intensity: Math.min(1, totalLiquid * 0.3 + 0.32),
      windFactor,
    }
  }

  // Reduced visibility or near-saturated air without fog WMO code -> atmospheric mist
  if (visibilityMeters !== undefined && visibilityMeters > 0 && visibilityMeters < 4500) {
    return {
      type: visibilityMeters < 1100 ? 'fog' : 'mist',
      intensity: Math.max(0.4, Math.min(0.82, 1 - visibilityMeters / 5200)),
      windFactor,
    }
  }
  if (relativeHumidity !== undefined && relativeHumidity >= 94 && cloudCover >= 45) {
    return {
      type: 'mist',
      intensity: Math.max(0.42, Math.min(0.75, (relativeHumidity - 88) / 15)),
      windFactor,
    }
  }

  // 1–3: Mainly clear, partly cloudy, overcast
  if (weatherCode >= 1 && weatherCode <= 3) {
    return {
      type: cloudCover > 30 ? 'clouds' : 'clear',
      intensity: Math.max(0.28, cloudCover / 100),
      windFactor,
    }
  }

  if (cloudCover > 50) {
    return { type: 'clouds', intensity: Math.max(0.35, cloudCover / 100), windFactor }
  }

  return { type: 'clear', intensity: 0.45, windFactor }
}
