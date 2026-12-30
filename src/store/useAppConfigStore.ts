// src/store/useAppConfigStore.ts
// Global app configuration store for super_admin settings

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'

// Weather mode: 'auto' fetches real weather, others force specific effect
export type WeatherMode = 'auto' | 'clear' | 'clouds' | 'rain' | 'drizzle' | 'snow' | 'thunderstorm' | 'mist' | 'fog'

export const WEATHER_MODES: { value: WeatherMode; label: string; icon: string }[] = [
  { value: 'auto', label: 'Auto (Live)', icon: '🌍' },
  { value: 'clear', label: 'Clear / Sunny', icon: '☀️' },
  { value: 'clouds', label: 'Cloudy', icon: '☁️' },
  { value: 'rain', label: 'Rain', icon: '🌧️' },
  { value: 'drizzle', label: 'Drizzle', icon: '🌦️' },
  { value: 'snow', label: 'Snow', icon: '❄️' },
  { value: 'thunderstorm', label: 'Thunderstorm', icon: '⛈️' },
  { value: 'mist', label: 'Mist', icon: '🌫️' },
  { value: 'fog', label: 'Fog', icon: '🌁' },
]

export type WeatherQuality = 'auto' | 'low' | 'medium' | 'high'

export const WEATHER_QUALITIES: { value: WeatherQuality; label: string; desc: string }[] = [
  { value: 'auto', label: 'Auto', desc: 'Adapts to device' },
  { value: 'low', label: 'Low', desc: 'Minimal layers' },
  { value: 'medium', label: 'Medium', desc: 'Balanced visuals' },
  { value: 'high', label: 'High', desc: 'Full atmosphere' },
]

export interface AppConfig {
  // Weather Effect
  weatherEnabled: boolean
  weatherShowBadge: boolean
  weatherMode: WeatherMode // 'auto' = live weather, others = forced effect
  weatherIntensity: number // 0.1 to 1.0
  weatherQuality: WeatherQuality // 'auto' | 'low' | 'medium' | 'high'
  
  // Maintenance Mode (references useMaintenanceStore but quick toggle here)
  maintenanceQuickEnabled: boolean
  
  // Lazy Panda (references usePandaConfigStore but quick toggle here)
  lazyPandaQuickEnabled: boolean
}

interface AppConfigState {
  config: AppConfig
  loading: boolean
  fetchConfig: () => Promise<void>
  updateConfig: (updates: Partial<AppConfig>) => Promise<void>
  setWeatherEnabled: (enabled: boolean) => void
  setWeatherShowBadge: (show: boolean) => void
}

const DEFAULT_CONFIG: AppConfig = {
  weatherEnabled: true,
  weatherShowBadge: true,
  weatherMode: 'auto',
  weatherIntensity: 0.6,
  weatherQuality: 'auto',
  maintenanceQuickEnabled: false,
  lazyPandaQuickEnabled: true,
}

let inFlightAppConfigFetch: Promise<void> | null = null
let lastAppConfigFetchAt = 0
const APP_CONFIG_TTL_MS = 60_000

export const useAppConfigStore = create<AppConfigState>()(
  persist(
    (set, get) => ({
      config: DEFAULT_CONFIG,
      loading: false,

      fetchConfig: async () => {
        if (inFlightAppConfigFetch) return inFlightAppConfigFetch
        if (lastAppConfigFetchAt > 0 && Date.now() - lastAppConfigFetchAt < APP_CONFIG_TTL_MS) {
          return
        }

        set({ loading: true })
        const request = (async () => {
          try {
            const { data, error } = await supabase
              .from('app_config')
              .select('config_value')
              .eq('config_key', 'global')
              .maybeSingle()

            if (error && error.code !== 'PGRST116') {
              console.warn('[AppConfig] Fetch error:', error)
            }

            lastAppConfigFetchAt = Date.now()
            if (data?.config_value) {
              set({ config: { ...DEFAULT_CONFIG, ...data.config_value } })
            }
          } catch (err) {
            console.warn('[AppConfig] Failed to fetch:', err)
          } finally {
            set({ loading: false })
            inFlightAppConfigFetch = null
          }
        })()

        inFlightAppConfigFetch = request
        return request
      },

      updateConfig: async (updates) => {
        const newConfig = { ...get().config, ...updates }
        set({ config: newConfig })

        try {
          const { error } = await supabase
            .from('app_config')
            .upsert({
              config_key: 'global',
              config_value: newConfig,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'config_key' })

          if (error) {
            console.warn('[AppConfig] Save error:', error)
          }
        } catch (err) {
          console.warn('[AppConfig] Failed to save:', err)
        }
      },

      setWeatherEnabled: (enabled) => {
        void get().updateConfig({ weatherEnabled: enabled })
      },

      setWeatherShowBadge: (show) => {
        void get().updateConfig({ weatherShowBadge: show })
      },
    }),
    {
      name: 'flux-app-config',
      partialize: (state) => ({ config: state.config }),
    }
  )
)
