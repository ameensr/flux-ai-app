import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { motion } from 'framer-motion'
import { Logo } from '@/components/ui/Logo'
import { useAppStore } from '@/store/useAppStore'
import { ROUTES } from '@/lib/routes'

const PANELS = 11
const DEG = 6.5

/** Left + right fan-of-panels depth backdrop (shared pattern) */
function FanLayers({ reduced }: { reduced: boolean }) {
  if (reduced) return null
  return (
    <div
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      {Array.from({ length: PANELS }, (_, idx) => PANELS - 1 - idx).map((i) => (
        <motion.div
          key={`l${i}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: Math.max(0.06, 0.60 - i * 0.05) }}
          transition={{ duration: 1.4, delay: i * 0.065, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            top: '-12%',
            left: 0,
            width: '54%',
            height: '124%',
            transformOrigin: 'right center',
            transform: `perspective(1200px) rotateY(${-(i * DEG)}deg)`,
            background: 'rgba(7, 10, 28, 0.72)',
            border: '1px solid rgba(80, 110, 165, 0.12)',
            borderRadius: '0 18px 18px 0',
          }}
        />
      ))}

      {Array.from({ length: PANELS }, (_, idx) => PANELS - 1 - idx).map((i) => (
        <motion.div
          key={`r${i}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: Math.max(0.06, 0.60 - i * 0.05) }}
          transition={{ duration: 1.4, delay: i * 0.065, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            top: '-12%',
            right: 0,
            width: '54%',
            height: '124%',
            transformOrigin: 'left center',
            transform: `perspective(1200px) rotateY(${i * DEG}deg)`,
            background: 'rgba(7, 10, 28, 0.72)',
            border: '1px solid rgba(80, 110, 165, 0.12)',
            borderRadius: '18px 0 0 18px',
          }}
        />
      ))}
    </div>
  )
}

/** Padlock SVG — matches the blue-grey palette */
function LockIcon() {
  return (
    <svg
      width="64"
      height="80"
      viewBox="0 0 64 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Shackle (arch) */}
      <path
        d="M16 36 L16 22 A 16 16 0 0 1 48 22 L48 36"
        stroke="rgba(160,192,242,0.78)"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* Lock body */}
      <rect
        x="4"
        y="34"
        width="56"
        height="42"
        rx="8"
        stroke="rgba(160,192,242,0.78)"
        strokeWidth="2"
        fill="rgba(160,192,242,0.055)"
      />
      {/* Keyhole circle */}
      <circle
        cx="32"
        cy="53"
        r="6"
        stroke="rgba(160,192,242,0.6)"
        strokeWidth="1.5"
        fill="rgba(160,192,242,0.08)"
      />
      {/* Keyhole stem */}
      <line
        x1="32"
        y1="59"
        x2="32"
        y2="68"
        stroke="rgba(160,192,242,0.5)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function App() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated)
  const homeTo = isAuthenticated ? ROUTES.dashboard : ROUTES.landing

  const reduced = useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])

  useEffect(() => {
    const id = 'qaly-401-inter-font'
    if (document.getElementById(id)) return
    const preconnect1 = document.createElement('link')
    preconnect1.rel = 'preconnect'
    preconnect1.href = 'https://fonts.googleapis.com'
    document.head.appendChild(preconnect1)
    const preconnect2 = document.createElement('link')
    preconnect2.rel = 'preconnect'
    preconnect2.href = 'https://fonts.gstatic.com'
    preconnect2.crossOrigin = 'anonymous'
    document.head.appendChild(preconnect2)
    const link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
    document.head.appendChild(link)
  }, [])

  return (
    <div
      style={{
        fontFamily: "'Inter', system-ui, sans-serif",
        background: 'radial-gradient(ellipse at 50% 0%, #0f1830 0%, #060b1a 40%, #020710 100%)',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        position: 'relative',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        color: '#fff',
      }}
    >
      {/* Top spotlight — slightly warmer for 401 (access/warning feel) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '70%',
          height: '65%',
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(160,145,235,0.20) 0%, rgba(110,100,215,0.07) 42%, transparent 72%)',
          pointerEvents: 'none',
          zIndex: 1,
        }}
      />

      {/* Bottom fade */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '28%',
          background: 'linear-gradient(to bottom, transparent 0%, rgba(2,2,12,0.55) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {/* Fan depth layers */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
        <FanLayers reduced={reduced} />
      </div>

      {/* Nav */}
      <nav
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          padding: 'clamp(16px, 3vw, 28px) clamp(20px, 5vw, 48px)',
        }}
      >
        <Logo size="medium" mono animate={false} />
      </nav>

      {/* Main content */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 20,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: '56px',
          paddingBottom: '80px',
          gap: 0,
        }}
      >
        {/* 401 */}
        <motion.div
          initial={{ opacity: 0, y: -28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          aria-label="401 — Unauthorized"
          style={{
            fontSize: 'clamp(96px, 21vw, 280px)',
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-0.03em',
            color: 'rgba(155, 148, 225, 0.70)',
            textShadow:
              '0 0 60px rgba(120,110,220,0.36), 0 0 130px rgba(100,90,210,0.15)',
            userSelect: 'none',
            marginBottom: 'clamp(16px, 3vh, 32px)',
          }}
        >
          401
        </motion.div>

        {/* Lock icon */}
        <motion.div
          initial={{ opacity: 0, scale: 0.72 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          style={{ marginBottom: 'clamp(16px, 2.5vh, 26px)' }}
        >
          <motion.div
            animate={reduced ? {} : { y: [0, -7, 0], rotate: [0, -3, 3, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <LockIcon />
          </motion.div>
        </motion.div>

        {/* Caption */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.65 }}
          style={{
            color: 'rgba(195, 190, 250, 0.85)',
            fontSize: 'clamp(14px, 2vw, 18px)',
            fontWeight: 400,
            letterSpacing: '0.03em',
            margin: 0,
          }}
        >
          No entry &mdash; access denied.
        </motion.p>
      </div>

      {/* Bottom CTA */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          display: 'flex',
          justifyContent: 'center',
          paddingBottom: 'clamp(24px, 5vh, 52px)',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.95 }}
        >
          <Link
            to={homeTo}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 28px',
              borderRadius: '100px',
              background: 'rgba(110,100,210,0.12)',
              border: '1px solid rgba(130,120,230,0.28)',
              color: 'rgba(200,195,255,0.9)',
              fontSize: '14px',
              fontWeight: 600,
              letterSpacing: '0.03em',
              textDecoration: 'none',
              backdropFilter: 'blur(8px)',
              transition: 'background 0.2s, border-color 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(110,100,210,0.22)'
              e.currentTarget.style.borderColor = 'rgba(130,120,230,0.5)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(110,100,210,0.12)'
              e.currentTarget.style.borderColor = 'rgba(130,120,230,0.28)'
            }}
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </motion.div>
      </div>
    </div>
  )
}
