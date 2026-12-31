import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { motion } from 'framer-motion'
import { Logo } from '@/components/ui/Logo'
import { useAppStore } from '@/store/useAppStore'
import { ROUTES } from '@/lib/routes'

const PANELS = 11
const DEG = 6.5

/** Left + right fan-of-panels depth backdrop */
function FanLayers({ reduced }: { reduced: boolean }) {
  if (reduced) return null
  return (
    <div
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      {/* Left panels — rendered back-to-front so front panel sits on top */}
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
            background: 'rgba(7, 13, 34, 0.70)',
            border: '1px solid rgba(90, 125, 175, 0.12)',
            borderRadius: '0 18px 18px 0',
          }}
        />
      ))}

      {/* Right panels — mirror */}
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
            background: 'rgba(7, 13, 34, 0.70)',
            border: '1px solid rgba(90, 125, 175, 0.12)',
            borderRadius: '18px 0 0 18px',
          }}
        />
      ))}
    </div>
  )
}

/** Paper dart — classic side-view, pointing right */
function PaperAirplane() {
  return (
    <svg
      width="128"
      height="80"
      viewBox="0 0 128 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Main wing body */}
      <path
        d="M6 40 L122 12 L88 40 L122 68 Z"
        stroke="rgba(160,192,242,0.78)"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="rgba(160,192,242,0.055)"
      />
      {/* Under-body fold */}
      <path
        d="M88 40 L92 58 L6 40"
        stroke="rgba(160,192,242,0.38)"
        strokeWidth="1"
        strokeLinejoin="round"
        fill="rgba(160,192,242,0.025)"
      />
      {/* Spine */}
      <line x1="6" y1="40" x2="88" y2="40" stroke="rgba(160,192,242,0.28)" strokeWidth="0.75" />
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
    const id = 'qaly-404-inter-font'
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
        background: 'radial-gradient(ellipse at 50% 0%, #121d3c 0%, #060c1a 40%, #030810 100%)',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        position: 'relative',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        color: '#fff',
      }}
    >
      {/* Top spotlight cone */}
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
            'radial-gradient(ellipse at 50% 0%, rgba(140,170,235,0.22) 0%, rgba(100,140,215,0.07) 42%, transparent 72%)',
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
          background: 'linear-gradient(to bottom, transparent 0%, rgba(2,4,12,0.55) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {/* Fan depth layers */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
        <FanLayers reduced={reduced} />
      </div>

      {/* Nav — logo top-left */}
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

      {/* Main content — number + airplane + caption */}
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
        {/* 404 */}
        <motion.div
          initial={{ opacity: 0, y: -28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          aria-label="404 — Page not found"
          style={{
            fontSize: 'clamp(96px, 21vw, 280px)',
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-0.03em',
            color: 'rgba(148, 175, 222, 0.72)',
            textShadow:
              '0 0 60px rgba(100,142,215,0.38), 0 0 130px rgba(80,120,205,0.16)',
            userSelect: 'none',
            marginBottom: 'clamp(16px, 3vh, 32px)',
          }}
        >
          404
        </motion.div>

        {/* Paper airplane */}
        <motion.div
          initial={{ opacity: 0, x: -36, rotate: -10 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          style={{ marginBottom: 'clamp(16px, 2.5vh, 26px)' }}
        >
          <motion.div
            animate={reduced ? {} : { y: [0, -9, 0], rotate: [0, 2.5, 0] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <PaperAirplane />
          </motion.div>
        </motion.div>

        {/* Caption */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.65 }}
          style={{
            color: 'rgba(185, 212, 248, 0.88)',
            fontSize: 'clamp(14px, 2vw, 18px)',
            fontWeight: 400,
            letterSpacing: '0.03em',
            margin: 0,
          }}
        >
          Oops! It&apos;s lost&hellip;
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
              background: 'rgba(100,140,210,0.12)',
              border: '1px solid rgba(120,160,230,0.28)',
              color: 'rgba(190,215,255,0.9)',
              fontSize: '14px',
              fontWeight: 600,
              letterSpacing: '0.03em',
              textDecoration: 'none',
              backdropFilter: 'blur(8px)',
              transition: 'background 0.2s, border-color 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(100,140,210,0.22)'
              e.currentTarget.style.borderColor = 'rgba(120,160,230,0.5)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(100,140,210,0.12)'
              e.currentTarget.style.borderColor = 'rgba(120,160,230,0.28)'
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
