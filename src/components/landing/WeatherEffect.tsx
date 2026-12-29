// src/components/landing/WeatherEffect.tsx
// Live weather effects overlay for the landing page

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useAppConfigStore } from '@/store/useAppConfigStore'

export type WeatherType = 'clear' | 'clouds' | 'rain' | 'drizzle' | 'snow' | 'thunderstorm' | 'mist' | 'fog'

interface WeatherData {
  type: WeatherType
  intensity: number // 0-1
  location?: string
}

interface Particle {
  x: number
  y: number
  speed: number
  size: number
  opacity: number
  angle?: number
  wobble?: number
  wobbleSpeed?: number
}

// Fetch weather based on IP geolocation (no permission needed)
async function fetchWeatherByIP(): Promise<WeatherData> {
  try {
    // Get approximate location from IP
    const geoRes = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(5000) })
    if (!geoRes.ok) throw new Error('Geo lookup failed')
    const geoData = await geoRes.json()
    const { latitude, longitude, city } = geoData

    // Fetch weather from Open-Meteo (free, no API key needed)
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=weather_code,precipitation,snowfall,cloud_cover`,
      { signal: AbortSignal.timeout(5000) }
    )
    if (!weatherRes.ok) throw new Error('Weather fetch failed')
    const weatherData = await weatherRes.json()

    const current = weatherData.current
    const weatherCode = current.weather_code
    const precipitation = current.precipitation || 0
    const snowfall = current.snowfall || 0
    const cloudCover = current.cloud_cover || 0

    // Map WMO weather codes to our types
    // https://open-meteo.com/en/docs#weathervariables
    let type: WeatherType = 'clear'
    let intensity = 0.5

    if (weatherCode >= 95) {
      type = 'thunderstorm'
      intensity = 0.8
    } else if (weatherCode >= 71 && weatherCode <= 77) {
      type = 'snow'
      intensity = weatherCode >= 75 ? 0.9 : weatherCode >= 73 ? 0.6 : 0.3
    } else if (weatherCode >= 61 && weatherCode <= 67) {
      type = 'rain'
      intensity = weatherCode >= 65 ? 0.9 : weatherCode >= 63 ? 0.6 : 0.3
    } else if (weatherCode >= 51 && weatherCode <= 57) {
      type = 'drizzle'
      intensity = 0.4
    } else if (weatherCode >= 45 && weatherCode <= 48) {
      type = 'fog'
      intensity = 0.6
    } else if (weatherCode >= 1 && weatherCode <= 3) {
      type = cloudCover > 70 ? 'clouds' : cloudCover > 30 ? 'clouds' : 'clear'
      intensity = cloudCover / 100
    } else if (snowfall > 0) {
      type = 'snow'
      intensity = Math.min(snowfall / 5, 1)
    } else if (precipitation > 0) {
      type = 'rain'
      intensity = Math.min(precipitation / 10, 1)
    } else if (cloudCover > 50) {
      type = 'clouds'
      intensity = cloudCover / 100
    }

    return { type, intensity, location: city }
  } catch (err) {
    console.warn('[WeatherEffect] Failed to fetch weather:', err)
    // Return a pleasant default
    return { type: 'clear', intensity: 0.3 }
  }
}

export const WeatherEffect: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { theme } = useTheme()
  const prefersReduced = usePrefersReducedMotion()
  const { config } = useAppConfigStore()
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [isVisible, setIsVisible] = useState(true)
  const particlesRef = useRef<Particle[]>([])
  const lightningRef = useRef({ active: false, opacity: 0, nextFlash: 0 })

  // Don't render if disabled in config or reduced motion
  const isEnabled = config.weatherEnabled && !prefersReduced

  // Fetch weather on mount or use forced mode
  useEffect(() => {
    if (!isEnabled) return
    let cancelled = false

    if (config.weatherMode === 'auto') {
      // Auto mode: fetch real weather from API
      fetchWeatherByIP().then((data) => {
        if (!cancelled) setWeather(data)
      })
    } else if (!config.weatherShowBadge) {
      // Forced mode without badge needs no IP lookup
      setWeather({
        type: config.weatherMode as WeatherType,
        intensity: config.weatherIntensity,
      })
    } else {
      // Forced mode with location badge: apply forced weather immediately and enrich location in background
      setWeather({
        type: config.weatherMode as WeatherType,
        intensity: config.weatherIntensity,
      })
      fetchWeatherByIP().then(data => {
        if (!cancelled && data.location) {
          setWeather({
            type: config.weatherMode as WeatherType,
            intensity: config.weatherIntensity,
            location: data.location,
          })
        }
      }).catch(() => {})
    }

    return () => {
      cancelled = true
    }
  }, [isEnabled, config.weatherMode, config.weatherIntensity, config.weatherShowBadge])

  // Visibility observer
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

  // Initialize particles based on weather type
  const initParticles = useCallback((w: number, h: number, type: WeatherType, intensity: number) => {
    const particles: Particle[] = []
    
    if (type === 'rain' || type === 'drizzle') {
      const count = Math.floor((type === 'rain' ? 150 : 80) * intensity)
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w * 1.2 - w * 0.1,
          y: Math.random() * h,
          speed: type === 'rain' ? 12 + Math.random() * 8 : 6 + Math.random() * 4,
          size: type === 'rain' ? 1.5 + Math.random() * 1 : 1 + Math.random() * 0.5,
          opacity: 0.3 + Math.random() * 0.4,
          angle: type === 'rain' ? 0.1 + Math.random() * 0.05 : 0.05,
        })
      }
    } else if (type === 'snow') {
      const count = Math.floor(100 * intensity)
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          speed: 1 + Math.random() * 2,
          size: 2 + Math.random() * 4,
          opacity: 0.4 + Math.random() * 0.4,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.02 + Math.random() * 0.02,
        })
      }
    } else if (type === 'thunderstorm') {
      // Rain for thunderstorm
      const count = Math.floor(200 * intensity)
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w * 1.2 - w * 0.1,
          y: Math.random() * h,
          speed: 15 + Math.random() * 10,
          size: 1.5 + Math.random() * 1.5,
          opacity: 0.25 + Math.random() * 0.35,
          angle: 0.15 + Math.random() * 0.1,
        })
      }
    } else if (type === 'mist' || type === 'fog') {
      // Floating mist particles
      const count = Math.floor(30 * intensity)
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          speed: 0.3 + Math.random() * 0.5,
          size: 80 + Math.random() * 120,
          opacity: 0.03 + Math.random() * 0.05,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.005 + Math.random() * 0.005,
        })
      }
    }
    
    return particles
  }, [])

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !weather || !isEnabled || !isVisible) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let disposed = false
    let lastFrameTime = 0
    const FRAME_INTERVAL = 1000 / 30 // 30fps cap for smooth low-CPU background weather
    const isDark = theme === 'dark'

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      // Reinitialize particles on resize
      particlesRef.current = initParticles(rect.width, rect.height, weather.type, weather.intensity)
    }

    resize()
    window.addEventListener('resize', resize)

    const drawFrame = (timeMs: number) => {
      if (disposed || !ctx) return
      if (lastFrameTime > 0 && timeMs - lastFrameTime < FRAME_INTERVAL) {
        rafId = requestAnimationFrame(drawFrame)
        return
      }
      lastFrameTime = timeMs

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.width / dpr
      const h = canvas.height / dpr

      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, w, h)

      const particles = particlesRef.current
      const { type, intensity } = weather

      // Draw weather-specific effects
      if (type === 'rain' || type === 'drizzle') {
        ctx.strokeStyle = isDark ? 'rgba(180, 200, 230, 0.4)' : 'rgba(60, 90, 140, 0.55)'
        ctx.lineCap = 'round'

        for (const p of particles) {
          ctx.beginPath()
          ctx.lineWidth = isDark ? p.size : p.size * 1.3
          ctx.globalAlpha = isDark ? p.opacity : p.opacity * 1.4
          const len = p.speed * 1.5
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x + Math.sin(p.angle!) * len, p.y + Math.cos(p.angle!) * len)
          ctx.stroke()

          // Update position
          p.x += Math.sin(p.angle!) * p.speed * 0.5
          p.y += p.speed

          // Reset if off screen
          if (p.y > h + 20) {
            p.y = -20
            p.x = Math.random() * w * 1.2 - w * 0.1
          }
        }
      } else if (type === 'snow') {
        for (const p of particles) {
          // Snowflake with subtle glow
          const snowSize = isDark ? p.size : p.size * 1.4
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, snowSize)
          if (isDark) {
            gradient.addColorStop(0, `rgba(255, 255, 255, ${p.opacity})`)
            gradient.addColorStop(0.5, `rgba(220, 235, 255, ${p.opacity * 0.5})`)
            gradient.addColorStop(1, 'rgba(200, 220, 255, 0)')
          } else {
            // Light mode: use darker blue-gray with shadow effect
            gradient.addColorStop(0, `rgba(120, 150, 190, ${p.opacity * 0.9})`)
            gradient.addColorStop(0.4, `rgba(100, 130, 170, ${p.opacity * 0.6})`)
            gradient.addColorStop(1, 'rgba(80, 110, 150, 0)')
          }

          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.arc(p.x, p.y, isDark ? p.size : p.size * 1.4, 0, Math.PI * 2)
          ctx.fill()

          // Update position with wobble
          p.wobble! += p.wobbleSpeed!
          p.x += Math.sin(p.wobble!) * 0.8
          p.y += p.speed

          // Reset if off screen
          if (p.y > h + p.size) {
            p.y = -p.size * 2
            p.x = Math.random() * w
          }
        }
      } else if (type === 'thunderstorm') {
        // Rain
        ctx.strokeStyle = isDark ? 'rgba(160, 180, 220, 0.35)' : 'rgba(50, 80, 130, 0.5)'
        ctx.lineCap = 'round'

        for (const p of particles) {
          ctx.beginPath()
          ctx.lineWidth = isDark ? p.size : p.size * 1.3
          ctx.globalAlpha = isDark ? p.opacity : p.opacity * 1.3
          const len = p.speed * 1.8
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x + Math.sin(p.angle!) * len, p.y + Math.cos(p.angle!) * len)
          ctx.stroke()

          p.x += Math.sin(p.angle!) * p.speed * 0.6
          p.y += p.speed

          if (p.y > h + 20) {
            p.y = -20
            p.x = Math.random() * w * 1.2 - w * 0.1
          }
        }

        // Lightning effect
        const lightning = lightningRef.current
        if (timeMs > lightning.nextFlash) {
          lightning.active = true
          lightning.opacity = 0.7 + Math.random() * 0.3
          lightning.nextFlash = timeMs + 3000 + Math.random() * 8000
        }

        if (lightning.active) {
          ctx.globalAlpha = lightning.opacity
          ctx.fillStyle = isDark ? 'rgba(200, 220, 255, 0.15)' : 'rgba(255, 230, 150, 0.4)'
          ctx.fillRect(0, 0, w, h)
          
          lightning.opacity -= 0.15
          if (lightning.opacity <= 0) {
            lightning.active = false
          }
        }
      } else if (type === 'mist' || type === 'fog') {
        for (const p of particles) {
          const mistSize = isDark ? p.size : p.size * 1.3
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, mistSize)
          if (isDark) {
            gradient.addColorStop(0, `rgba(150, 170, 200, ${p.opacity})`)
            gradient.addColorStop(0.5, `rgba(130, 150, 180, ${p.opacity * 0.5})`)
            gradient.addColorStop(1, 'rgba(100, 130, 160, 0)')
          } else {
            // Light mode: darker, more visible mist
            gradient.addColorStop(0, `rgba(100, 120, 160, ${p.opacity * 2.5})`)
            gradient.addColorStop(0.5, `rgba(120, 140, 180, ${p.opacity * 1.5})`)
            gradient.addColorStop(1, 'rgba(140, 160, 190, 0)')
          }

          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.arc(p.x, p.y, isDark ? p.size : p.size * 1.3, 0, Math.PI * 2)
          ctx.fill()

          // Slow drift
          p.wobble! += p.wobbleSpeed!
          p.x += Math.sin(p.wobble!) * 0.3 + p.speed * 0.2
          p.y += Math.cos(p.wobble! * 0.5) * 0.2

          // Wrap around
          if (p.x > w + p.size) p.x = -p.size
          if (p.x < -p.size) p.x = w + p.size
        }
      } else if (type === 'clouds') {
        // Subtle moving cloud shadows
        const cloudOpacity = intensity * (isDark ? 0.08 : 0.15)
        const cloudOffset = (timeMs * 0.01) % w

        for (let i = 0; i < 3; i++) {
          const cx = ((cloudOffset + i * w / 3) % (w * 1.5)) - w * 0.25
          const cy = h * (0.2 + i * 0.15)
          const cw = isDark ? 200 + i * 50 : 250 + i * 60
          const ch = isDark ? 60 + i * 20 : 80 + i * 25

          const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, cw)
          gradient.addColorStop(0, isDark ? `rgba(80, 100, 140, ${cloudOpacity})` : `rgba(80, 100, 140, ${cloudOpacity})`)
          gradient.addColorStop(1, 'rgba(100, 120, 150, 0)')

          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (type === 'clear') {
        // Subtle sun rays / light beams for clear weather
        const rayOpacity = intensity * (isDark ? 0.03 : 0.12)
        const rayAngle = (timeMs * 0.0001) % (Math.PI * 2)

        ctx.save()
        ctx.translate(w * 0.7, -h * 0.1)
        ctx.rotate(rayAngle)

        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2
          const gradient = ctx.createLinearGradient(0, 0, Math.cos(angle) * w, Math.sin(angle) * w)
          gradient.addColorStop(0, isDark ? `rgba(255, 220, 150, ${rayOpacity})` : `rgba(255, 200, 80, ${rayOpacity})`)
          gradient.addColorStop(0.5, isDark ? 'rgba(255, 230, 180, 0)' : 'rgba(255, 180, 60, 0)')

          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(angle - 0.1) * w * 0.8, Math.sin(angle - 0.1) * w * 0.8)
          ctx.lineTo(Math.cos(angle + 0.1) * w * 0.8, Math.sin(angle + 0.1) * w * 0.8)
          ctx.closePath()
          ctx.fill()
        }

        ctx.restore()
      }

      ctx.globalAlpha = 1
      ctx.restore()

      rafId = requestAnimationFrame(drawFrame)
    }

    rafId = requestAnimationFrame(drawFrame)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [weather, theme, isVisible, isEnabled, initParticles])

  // Don't render if disabled
  if (!isEnabled) return null

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden ${className}`} aria-hidden="true">
      <canvas ref={canvasRef} className="w-full h-full" />
      {/* Weather indicator badge */}
      {weather && weather.location && config.weatherShowBadge && (
        <div 
          className="absolute bottom-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-medium backdrop-blur-sm"
          style={{
            background: theme === 'dark' ? 'rgba(20, 30, 50, 0.6)' : 'rgba(255, 255, 255, 0.7)',
            border: theme === 'dark' ? '1px solid rgba(100, 130, 170, 0.3)' : '1px solid rgba(200, 210, 230, 0.5)',
            color: theme === 'dark' ? 'rgba(180, 200, 230, 0.9)' : 'rgba(60, 80, 120, 0.9)',
          }}
        >
          <WeatherIcon type={weather.type} />
          <span>{weather.location}</span>
        </div>
      )}
    </div>
  )
}

// Simple weather icon component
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
    default: // clear
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" strokeLinecap="round" />
        </svg>
      )
  }
}

export default WeatherEffect
