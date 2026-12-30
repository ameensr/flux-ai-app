// src/components/landing/weather/index.ts
// Unified registry for all modular weather effects + helpers.

import { clearModule } from './clear'
import { cloudsModule } from './clouds'
import { drizzleModule } from './drizzle'
import { fogModule } from './fog'
import { mistModule } from './mist'
import { rainModule } from './rain'
import { snowModule } from './snow'
import { thunderstormModule } from './thunderstorm'
import type { WeatherEffectModule, WeatherType } from './types'

export const WEATHER_MODULES: Record<WeatherType, WeatherEffectModule<any>> = {
  clear: clearModule,
  clouds: cloudsModule,
  rain: rainModule,
  drizzle: drizzleModule,
  snow: snowModule,
  thunderstorm: thunderstormModule,
  mist: mistModule,
  fog: fogModule,
}

export * from './types'
export * from './wmoMapper'
export * from './liveWeatherService'
export * from './seedAndNoise'
export * from './atmosphere'
