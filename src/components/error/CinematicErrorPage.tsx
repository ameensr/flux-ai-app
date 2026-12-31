import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogIn } from 'lucide-react'
import { motion } from 'framer-motion'
import { Logo } from '@/components/ui/Logo'
import { useTheme } from '@/context/ThemeContext'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { ROUTES } from '@/lib/routes'

export interface ErrorAction {
  label: string
  to?: string
  onClick?: () => void
  variant?: 'primary' | 'secondary'
  icon?: 'home' | 'signin' | 'back'
}

export interface CinematicErrorPageProps {
  code: '404' | '401'
  title: string
  description: string
  accentTone?: 'blue' | 'indigo'
  primaryAction: ErrorAction
  secondaryAction?: ErrorAction
}

interface DeckPanelSpec {
  id: number
  /** Normalized horizontal slot [-1, 1] */
  xNorm: number
  /** Horizontal offset percent from deck center */
  xPct: number
  /** Vertical S-wave offset in px */
  baseYPx: number
  /** Base z-tilt angle */
  baseRotateZ: number
  /** Subtle base y-axis angle */
  baseRotateY: number
  baseScale: number
  baseZIndex: number
  baseOpacity: number
}

const DESKTOP_PANELS: readonly DeckPanelSpec[] = [
  { id: 0, xNorm: -1.0, xPct: -41, baseYPx: 4, baseRotateZ: -20, baseRotateY: 12, baseScale: 0.9, baseZIndex: 2, baseOpacity: 0.72 },
  { id: 1, xNorm: -0.86, xPct: -35.2, baseYPx: 10, baseRotateZ: -17.5, baseRotateY: 10, baseScale: 0.92, baseZIndex: 3, baseOpacity: 0.8 },
  { id: 2, xNorm: -0.71, xPct: -29.4, baseYPx: 16, baseRotateZ: -15, baseRotateY: 8, baseScale: 0.94, baseZIndex: 4, baseOpacity: 0.88 },
  { id: 3, xNorm: -0.57, xPct: -23.6, baseYPx: 21, baseRotateZ: -12.5, baseRotateY: 6.5, baseScale: 0.96, baseZIndex: 5, baseOpacity: 0.93 },
  { id: 4, xNorm: -0.43, xPct: -17.8, baseYPx: 25, baseRotateZ: -10, baseRotateY: 5, baseScale: 0.98, baseZIndex: 6, baseOpacity: 0.96 },
  { id: 5, xNorm: -0.29, xPct: -12.0, baseYPx: 27, baseRotateZ: -7.5, baseRotateY: 3, baseScale: 0.99, baseZIndex: 7, baseOpacity: 0.98 },
  { id: 6, xNorm: -0.14, xPct: -6.2, baseYPx: 26, baseRotateZ: -4.5, baseRotateY: 1.5, baseScale: 1.0, baseZIndex: 8, baseOpacity: 1.0 },
  { id: 7, xNorm: 0.0, xPct: 0.0, baseYPx: 21, baseRotateZ: 1.5, baseRotateY: 0, baseScale: 1.0, baseZIndex: 9, baseOpacity: 1.0 },
  { id: 8, xNorm: 0.14, xPct: 6.2, baseYPx: 18, baseRotateZ: 5.5, baseRotateY: -1.5, baseScale: 1.0, baseZIndex: 8, baseOpacity: 1.0 },
  { id: 9, xNorm: 0.29, xPct: 12.2, baseYPx: 20, baseRotateZ: 8.5, baseRotateY: -3, baseScale: 0.99, baseZIndex: 7, baseOpacity: 0.98 },
  { id: 10, xNorm: 0.43, xPct: 18.2, baseYPx: 22, baseRotateZ: 11.5, baseRotateY: -5, baseScale: 0.98, baseZIndex: 6, baseOpacity: 0.95 },
  { id: 11, xNorm: 0.57, xPct: 24.2, baseYPx: 24, baseRotateZ: 14, baseRotateY: -6.5, baseScale: 0.96, baseZIndex: 5, baseOpacity: 0.9 },
  { id: 12, xNorm: 0.71, xPct: 30.0, baseYPx: 24, baseRotateZ: 16.5, baseRotateY: -8, baseScale: 0.94, baseZIndex: 4, baseOpacity: 0.84 },
  { id: 13, xNorm: 0.86, xPct: 35.8, baseYPx: 22, baseRotateZ: 19, baseRotateY: -10, baseScale: 0.92, baseZIndex: 3, baseOpacity: 0.76 },
  { id: 14, xNorm: 1.0, xPct: 41.4, baseYPx: 18, baseRotateZ: 21, baseRotateY: -12, baseScale: 0.9, baseZIndex: 2, baseOpacity: 0.64 },
]

const MOBILE_PANELS: readonly DeckPanelSpec[] = [
  DESKTOP_PANELS[1],
  DESKTOP_PANELS[3],
  DESKTOP_PANELS[5],
  DESKTOP_PANELS[6],
  DESKTOP_PANELS[7],
  DESKTOP_PANELS[8],
  DESKTOP_PANELS[9],
  DESKTOP_PANELS[11],
  DESKTOP_PANELS[13],
]

export const CinematicErrorPage: React.FC<CinematicErrorPageProps> = ({
  code,
  title,
  description,
  accentTone = 'blue',
  primaryAction,
  secondaryAction,
}) => {
  const { isDark } = useTheme()
  const reduced = usePrefersReducedMotion()
  const navigate = useNavigate()

  const stageRef = useRef<HTMLDivElement | null>(null)
  const deckRef = useRef<HTMLDivElement | null>(null)
  const panelElsRef = useRef<(HTMLDivElement | null)[]>([])
  const panelGlossElsRef = useRef<(HTMLDivElement | null)[]>([])
  const pulledCardRef = useRef<HTMLDivElement | null>(null)

  const [activeCardId, setActiveCardId] = useState<number | null>(null)
  const activeCardIdRef = useRef<number | null>(null)
  activeCardIdRef.current = activeCardId

  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = () => setIsCompactViewport(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const panels = useMemo(
    () => (isCompactViewport ? MOBILE_PANELS : DESKTOP_PANELS),
    [isCompactViewport]
  )

  const interactionRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    targetActive: 0,
    currentActive: 0,
  })

  // 60 FPS GPU-accelerated wave folding + flipped-card forward pop (no Framer transform conflict)
  useEffect(() => {
    if (reduced || typeof window === 'undefined') return

    let rafId = 0
    let disposed = false
    let lastTime = performance.now()
    let elapsed = 0

    const panelTiltY = new Float32Array(DESKTOP_PANELS.length)
    const panelTiltZ = new Float32Array(DESKTOP_PANELS.length)
    const panelShiftY = new Float32Array(DESKTOP_PANELS.length)
    const panelShiftX = new Float32Array(DESKTOP_PANELS.length)
    const panelScale = new Float32Array(DESKTOP_PANELS.length)

    for (let i = 0; i < panels.length; i++) {
      panelTiltY[i] = panels[i].baseRotateY
      panelTiltZ[i] = panels[i].baseRotateZ
      panelShiftY[i] = panels[i].baseYPx
      panelShiftX[i] = 0
      panelScale[i] = panels[i].baseScale
    }

    const tick = (now: number) => {
      if (disposed) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        rafId = requestAnimationFrame(tick)
        return
      }

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000))
      lastTime = now
      elapsed += dt

      const st = interactionRef.current
      const pointerBlend = 1 - Math.exp(-dt * 9)
      st.currentX += (st.targetX - st.currentX) * pointerBlend
      st.currentY += (st.targetY - st.currentY) * pointerBlend
      st.currentActive += (st.targetActive - st.currentActive) * (1 - Math.exp(-dt * 5.5))

      const curFlippedId = activeCardIdRef.current
      const flippedSpec =
        curFlippedId !== null ? panels.find((p) => p.id === curFlippedId) : undefined

      const idleWaveX = Math.sin(elapsed * 0.55) * 0.42
      const focusX = flippedSpec
        ? flippedSpec.xNorm
        : st.currentActive > 0.02
          ? st.currentX * st.currentActive + idleWaveX * (1 - st.currentActive)
          : idleWaveX

      const waveStrength = flippedSpec ? 1 : st.currentActive

      for (let i = 0; i < panels.length; i++) {
        const spec = panels[i]
        const el = panelElsRef.current[i]
        if (!el) continue

        const isSelected = spec.id === curFlippedId
        const dx = spec.xNorm - focusX
        const proximity = Math.exp(-(dx * dx) / 0.14)
        const foldWave = Math.tanh(dx * 3.2)
        const idleBreath = Math.sin(elapsed * 1.15 + spec.id * 0.4) * 2.2

        let targetRY: number
        let targetRZ: number
        let targetDX: number
        let targetDY: number
        let targetScale: number
        let targetZ = 0

        if (isSelected) {
          // Selected card straightens smoothly, moves slightly forward, and pops forward above neighbors
          targetRY = 0
          targetRZ = spec.baseRotateZ * 0.2
          targetDX = 0
          targetDY = spec.baseYPx - 16
          targetScale = Math.min(1.18, spec.baseScale + 0.14)
          targetZ = 34
          el.style.zIndex = '60'
        } else {
          const foldMag = waveStrength * 16 + (1 - waveStrength) * 5.5
          const partSpread = flippedSpec ? 28 : st.currentActive * 18
          targetRY =
            spec.baseRotateY +
            foldWave * proximity * foldMag -
            st.currentX * st.currentActive * 3.5
          targetRZ =
            spec.baseRotateZ +
            foldWave * proximity * (waveStrength * 7 + 1.5)
          targetDX = foldWave * proximity * partSpread
          targetDY =
            spec.baseYPx +
            idleBreath +
            proximity * (waveStrength * 10) -
            st.currentY * st.currentActive * 4 * proximity
          targetScale = spec.baseScale + proximity * st.currentActive * 0.025
          // Keep returning card above peers until it settles near base scale to prevent abrupt z-pop
          el.style.zIndex =
            panelScale[i] > spec.baseScale + 0.045 ? '55' : String(spec.baseZIndex)
        }

        const springRate = 1 - Math.exp(-dt * (isSelected ? 12 : 9.5 - Math.min(3, Math.abs(dx) * 2)))
        panelTiltY[i] += (targetRY - panelTiltY[i]) * springRate
        panelTiltZ[i] += (targetRZ - panelTiltZ[i]) * springRate
        panelShiftX[i] += (targetDX - panelShiftX[i]) * springRate
        panelShiftY[i] += (targetDY - panelShiftY[i]) * springRate
        panelScale[i] += (targetScale - panelScale[i]) * springRate

        el.style.transform = `perspective(1200px) translate3d(${panelShiftX[i].toFixed(2)}px, ${panelShiftY[i].toFixed(2)}px, ${targetZ}px) rotateY(${panelTiltY[i].toFixed(2)}deg) rotateZ(${panelTiltZ[i].toFixed(2)}deg) scale(${panelScale[i].toFixed(4)})`

        const gloss = panelGlossElsRef.current[i]
        if (gloss) {
          gloss.style.opacity = isSelected
            ? '0.32'
            : (0.08 + proximity * (0.26 * waveStrength + 0.08)).toFixed(3)
        }
      }

      if (pulledCardRef.current) {
        const floatY = Math.sin(elapsed * 1.1) * 4.5
        const floatR = Math.sin(elapsed * 0.85) * 1.4
        const tugX = -16 + st.currentX * st.currentActive * 12
        const tugY = 44 + floatY + st.currentY * st.currentActive * 9
        const tugRot = 24 + floatR + st.currentX * st.currentActive * 3.5
        pulledCardRef.current.style.transform = `translate3d(${tugX.toFixed(2)}px, ${tugY.toFixed(2)}px, 0px) rotate(${tugRot.toFixed(2)}deg)`
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
    }
  }, [panels, reduced])

  const updatePointerTarget = (clientX: number, clientY: number) => {
    const el = deckRef.current ?? stageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const nx = ((clientX - rect.left) / rect.width - 0.5) * 2
    const ny = ((clientY - rect.top) / rect.height - 0.5) * 2
    interactionRef.current.targetX = Math.max(-1.05, Math.min(1.05, nx))
    interactionRef.current.targetY = Math.max(-1, Math.min(1, ny))
    interactionRef.current.targetActive = 1
  }

  const resetPointerTarget = () => {
    interactionRef.current.targetX = 0
    interactionRef.current.targetY = 0
    interactionRef.current.targetActive = 0
    setActiveCardId(null)
  }

  const isIndigo = accentTone === 'indigo'

  const panelSurfaceStyle = useMemo<React.CSSProperties>(
    () =>
      isDark
        ? {
            background: isIndigo
              ? 'linear-gradient(165deg, #373E73 0%, #212652 54%, #101334 100%)'
              : 'linear-gradient(165deg, #313E72 0%, #1D2650 54%, #0E1532 100%)',
            border: '1px solid rgba(154, 174, 240, 0.16)',
            boxShadow:
              'inset 0 1px 0 rgba(208, 220, 255, 0.18), 0 16px 34px rgba(2, 5, 16, 0.58)',
          }
        : {
            background: isIndigo
              ? 'linear-gradient(165deg, #EEF1FA 0%, #D9E0F2 56%, #C3CDE6 100%)'
              : 'linear-gradient(165deg, #F1F5FC 0%, #DCE5F4 56%, #C5D4EB 100%)',
            border: '1px solid rgba(102, 128, 174, 0.22)',
            boxShadow:
              'inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 14px 28px rgba(20, 43, 74, 0.12)',
          },
    [isDark, isIndigo]
  )

  const backSurfaceStyle = useMemo<React.CSSProperties>(
    () =>
      isDark
        ? {
            background:
              'linear-gradient(165deg, rgba(235, 242, 255, 0.96) 0%, rgba(208, 220, 244, 0.94) 58%, rgba(178, 196, 230, 0.96) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.72)',
            boxShadow:
              '0 0 34px rgba(146, 174, 255, 0.42), 0 20px 44px rgba(2, 5, 16, 0.7)',
          }
        : {
            background:
              'linear-gradient(165deg, #FFFFFF 0%, #F2F6FC 58%, #E2EAF6 100%)',
            border: '1px solid rgba(20, 43, 74, 0.22)',
            boxShadow:
              '0 0 26px rgba(96, 134, 190, 0.25), 0 18px 38px rgba(20, 43, 74, 0.2)',
          },
    [isDark]
  )

  const renderAction = (action: ErrorAction, isPrimary: boolean) => {
    const className = isPrimary
      ? 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-all duration-200 border hover:-translate-y-0.5 cursor-pointer'
      : 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium tracking-wide transition-all duration-200 border hover:-translate-y-0.5 cursor-pointer'

    const style: React.CSSProperties = isPrimary
      ? isDark
        ? {
            background: isIndigo ? 'rgba(116, 112, 216, 0.18)' : 'rgba(84, 108, 186, 0.18)',
            borderColor: isIndigo ? 'rgba(148, 142, 242, 0.36)' : 'rgba(136, 160, 234, 0.34)',
            color: '#EFF4FF',
          }
        : {
            background: '#142B4A',
            borderColor: '#142B4A',
            color: '#FFFFFF',
          }
      : isDark
        ? {
            background: 'rgba(255, 255, 255, 0.04)',
            borderColor: 'rgba(136, 156, 224, 0.2)',
            color: 'rgba(208, 220, 244, 0.88)',
          }
        : {
            background: 'rgba(255, 255, 255, 0.85)',
            borderColor: 'rgba(148, 172, 206, 0.45)',
            color: '#142B4A',
          }

    const IconComp = action.icon === 'signin' ? LogIn : ArrowLeft

    if (action.to) {
      return (
        <Link to={action.to} className={className} style={style}>
          <IconComp className="w-4 h-4" />
          <span>{action.label}</span>
        </Link>
      )
    }

    return (
      <button
        type="button"
        onClick={() => {
          if (action.onClick) {
            action.onClick()
          } else if (typeof window !== 'undefined' && window.history.length > 1) {
            navigate(-1)
          } else {
            navigate(ROUTES.landing)
          }
        }}
        className={className}
        style={style}
      >
        <IconComp className="w-4 h-4" />
        <span>{action.label}</span>
      </button>
    )
  }

  return (
    <div
      ref={stageRef}
      onClick={() => setActiveCardId(null)}
      onPointerMove={(e) => {
        if (!reduced && e.pointerType !== 'touch') {
          updatePointerTarget(e.clientX, e.clientY)
        }
      }}
      onPointerLeave={resetPointerTarget}
      onTouchMove={(e) => {
        if (!reduced && e.touches[0]) {
          updatePointerTarget(e.touches[0].clientX, e.touches[0].clientY)
        }
      }}
      onTouchEnd={() => {
        interactionRef.current.targetX = 0
        interactionRef.current.targetY = 0
        interactionRef.current.targetActive = 0
      }}
      className="relative w-full h-dvh min-h-[600px] overflow-hidden select-none flex flex-col justify-between"
      style={{
        background: isDark
          ? isIndigo
            ? 'radial-gradient(ellipse 72% 58% at 50% 8%, #171B40 0%, #090C20 46%, #03040B 100%)'
            : 'radial-gradient(ellipse 72% 58% at 50% 8%, #161F42 0%, #090E22 46%, #03050C 100%)'
          : 'radial-gradient(ellipse 72% 58% at 50% 8%, #FFFFFF 0%, #EDF2FA 48%, #DDE6F4 100%)',
        color: isDark ? '#F1F5F9' : '#0F172A',
      }}
    >
      {/* Overhead atmospheric spotlight cone */}
      <motion.div
        aria-hidden="true"
        initial={reduced ? undefined : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7 }}
        className="pointer-events-none absolute inset-x-0 top-0 h-[68%]"
        style={{
          background: isDark
            ? isIndigo
              ? 'radial-gradient(ellipse 56% 64% at 50% 0%, rgba(146, 138, 236, 0.22) 0%, rgba(86, 82, 182, 0.08) 46%, transparent 78%)'
              : 'radial-gradient(ellipse 56% 64% at 50% 0%, rgba(128, 152, 232, 0.24) 0%, rgba(74, 96, 172, 0.08) 46%, transparent 78%)'
            : 'radial-gradient(ellipse 56% 64% at 50% 0%, rgba(120, 152, 186, 0.22) 0%, rgba(120, 152, 186, 0.06) 46%, transparent 78%)',
        }}
      />

      {/* Top Navigation Brand */}
      <header className="relative z-40 w-full max-w-[1380px] mx-auto px-6 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between shrink-0">
        <Logo size="medium" animate={false} mono={isDark} dark={!isDark} />
      </header>

      {/* Main 3D Error Stage */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-4 pb-6">
        <div
          ref={deckRef}
          className="relative w-full max-w-[820px] h-[300px] sm:h-[370px] flex items-center justify-center"
        >
          {/* 1. Oversized Metallic Top-Lit Error Code Behind Deck */}
          <motion.div
            initial={reduced ? undefined : { opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            aria-label={`${code} — ${title}`}
            className="pointer-events-none absolute top-[4%] sm:top-[1%] inset-x-0 flex justify-center z-10"
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 30%, rgba(0,0,0,0.48) 64%, rgba(0,0,0,0.03) 90%)',
              maskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 30%, rgba(0,0,0,0.48) 64%, rgba(0,0,0,0.03) 90%)',
            }}
          >
            <span
              className="font-black leading-none tracking-[-0.04em] bg-clip-text text-transparent"
              style={{
                fontSize: 'clamp(120px, 23vw, 240px)',
                backgroundImage: isDark
                  ? isIndigo
                    ? 'linear-gradient(180deg, rgba(236,232,255,0.92) 0%, rgba(168,162,226,0.62) 48%, rgba(76,72,146,0.2) 100%)'
                    : 'linear-gradient(180deg, rgba(232,238,255,0.92) 0%, rgba(164,178,224,0.62) 48%, rgba(72,88,144,0.22) 100%)'
                  : 'linear-gradient(180deg, rgba(20,43,74,0.92) 0%, rgba(76,108,150,0.58) 50%, rgba(140,164,198,0.16) 100%)',
                filter: isDark
                  ? 'drop-shadow(0 0 42px rgba(130, 154, 238, 0.24))'
                  : 'drop-shadow(0 6px 24px rgba(20, 43, 74, 0.12))',
              }}
            >
              {code}
            </span>
          </motion.div>

          {/* 2. Isolated Curved 3D Deck with Per-Card Interactive 180-deg QUB Logo Flip */}
          <motion.div
            initial={reduced ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.12 }}
            className="pointer-events-none relative w-full h-full flex items-center justify-center z-20"
            style={{ isolation: 'isolate' }}
          >
            {panels.map((panel, idx) => {
              const isFlipped = activeCardId === panel.id
              return (
                <div
                  key={panel.id}
                  ref={(el) => {
                    panelElsRef.current[idx] = el
                  }}
                  onMouseEnter={(e) => {
                    if (e.nativeEvent instanceof MouseEvent || !('pointerType' in e.nativeEvent)) {
                      setActiveCardId(panel.id)
                      interactionRef.current.targetX = panel.xNorm
                    }
                  }}
                  onMouseLeave={() => {
                    setActiveCardId((prev) => (prev === panel.id ? null : prev))
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setActiveCardId((prev) => (prev === panel.id ? null : panel.id))
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Reveal QUB card ${idx + 1}`}
                  aria-pressed={isFlipped}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setActiveCardId((prev) => (prev === panel.id ? null : panel.id))
                    }
                  }}
                  className="pointer-events-auto absolute cursor-pointer focus:outline-none"
                  style={{
                    left: `calc(50% + ${panel.xPct}%)`,
                    width: 'clamp(74px, 12vw, 118px)',
                    height: 'clamp(108px, 17.5vw, 170px)',
                    marginLeft: 'calc(clamp(74px, 12vw, 118px) * -0.5)',
                    zIndex: isFlipped ? 60 : panel.baseZIndex,
                    opacity: isFlipped ? 1 : panel.baseOpacity,
                    transformOrigin: 'center center',
                    transform: `perspective(1200px) translate3d(0px, ${panel.baseYPx}px, 0px) rotateY(${panel.baseRotateY}deg) rotateZ(${panel.baseRotateZ}deg) scale(${panel.baseScale})`,
                    willChange: 'transform',
                  }}
                >
                  {/* 3D Flipper Container (never receives mouse events directly -> zero 90-deg leave flicker) */}
                  <div
                    className="pointer-events-none relative w-full h-full"
                    style={{
                      transformStyle: 'preserve-3d',
                      WebkitTransformStyle: 'preserve-3d' as React.CSSProperties['transformStyle'],
                      transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                      transition: reduced
                        ? 'opacity 150ms ease-out'
                        : 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {/* Front Surface */}
                    <div
                      className="absolute inset-0 rounded-[14px] overflow-hidden"
                      style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(0deg)',
                        ...panelSurfaceStyle,
                      }}
                    >
                      <div
                        ref={(el) => {
                          panelGlossElsRef.current[idx] = el
                        }}
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          opacity: 0.1,
                          background: isDark
                            ? 'linear-gradient(125deg, rgba(220,232,255,0.42) 0%, rgba(160,184,244,0.08) 45%, transparent 72%)'
                            : 'linear-gradient(125deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.14) 48%, transparent 76%)',
                        }}
                      />
                    </div>

                    {/* Reverse Surface — QUB Logo Reveal (pre-rotated 180deg so flipped view is sharp & unmirrored) */}
                    <div
                      className="absolute inset-0 rounded-[14px] overflow-hidden flex items-center justify-center p-2.5"
                      style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                        ...backSurfaceStyle,
                      }}
                    >
                      {/* Soft ambient illumination behind logo without altering logo colors */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.68) 0%, rgba(166,195,232,0.22) 55%, transparent 82%)',
                        }}
                      />
                      <Logo
                        size="small"
                        animate={false}
                        dark
                        className="relative z-10 w-full justify-center [&>img]:!h-auto [&>img]:max-h-[22px] [&>img]:!max-w-[92%]"
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </motion.div>

          {/* 3. Foreground Pulled Crystal Glass Panel (aligned cleanly with center deck card & caption axis) */}
          <motion.div
            aria-hidden="true"
            initial={reduced ? undefined : { opacity: 0 }}
            animate={{ opacity: activeCardId !== null ? 0.22 : 1 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center z-30"
          >
            <div
              ref={pulledCardRef}
              className="relative"
              style={{
                width: 'clamp(74px, 12vw, 118px)',
                height: 'clamp(108px, 17.5vw, 170px)',
                transform: 'translate3d(-16px, 44px, 0px) rotate(24deg)',
                willChange: 'transform',
              }}
            >
              <svg
                viewBox="0 0 118 170"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-full overflow-visible"
              >
                <defs>
                  <linearGradient id={`pulledGlassFill-${code}`} x1="0" y1="0" x2="118" y2="170" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isDark ? '#FFFFFF' : '#1E3A5F'} stopOpacity={isDark ? '0.02' : '0.04'} />
                    <stop offset="62%" stopColor={isDark ? '#B4C6FF' : '#4A6FA5'} stopOpacity="0.03" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity={isDark ? '0.11' : '0.26'} />
                  </linearGradient>
                  <radialGradient id={`pulledEdgeHighlight-${code}`} cx="114" cy="166" r="150" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isDark ? '#FFFFFF' : '#0F172A'} stopOpacity="0.98" />
                    <stop offset="22%" stopColor={isDark ? '#DCE6FF' : '#1E3A5F'} stopOpacity="0.72" />
                    <stop offset="56%" stopColor={isDark ? '#8EA4E8' : '#6482AD'} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={isDark ? '#6478B8' : '#94A3B8'} stopOpacity="0.08" />
                  </radialGradient>
                </defs>
                <rect
                  x="1"
                  y="1"
                  width="116"
                  height="168"
                  rx="14"
                  fill={`url(#pulledGlassFill-${code})`}
                  stroke={`url(#pulledEdgeHighlight-${code})`}
                  strokeWidth="1.25"
                />
              </svg>

              <div
                className="absolute right-[-14px] bottom-[-14px] w-10 h-10 rounded-full blur-md"
                style={{
                  background: isDark
                    ? 'radial-gradient(circle, rgba(226,236,255,0.75) 0%, rgba(140,168,242,0.18) 55%, transparent 75%)'
                    : 'radial-gradient(circle, rgba(20,43,74,0.3) 0%, rgba(100,136,184,0.1) 55%, transparent 75%)',
                }}
              />
            </div>
          </motion.div>
        </div>

        {/* 4. Error Message & Description */}
        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 sm:mt-12 text-center max-w-md mx-auto space-y-2 relative z-40"
        >
          <h1
            className="text-base sm:text-lg font-semibold tracking-tight"
            style={{ color: isDark ? '#EFF4FF' : '#0F172A' }}
          >
            {title}
          </h1>
          <p
            className="text-xs sm:text-sm leading-relaxed"
            style={{ color: isDark ? 'rgba(186, 202, 232, 0.78)' : '#475569' }}
          >
            {description}
          </p>
        </motion.div>
      </main>

      {/* 5. Navigation Actions */}
      <footer className="relative z-40 pb-7 sm:pb-10 px-6 flex flex-wrap items-center justify-center gap-3 shrink-0">
        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.45 }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          {renderAction(primaryAction, true)}
          {secondaryAction && renderAction(secondaryAction, false)}
        </motion.div>
      </footer>
    </div>
  )
}
