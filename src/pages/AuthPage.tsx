import React, { Suspense, lazy, useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/lib/routes'
import { Logo } from '@/components/ui/Logo'
import { FitToBox } from '@/components/ui/FitToBox'
import {
  Mail,
  MailOpen,
  Eye,
  EyeOff,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/hooks/use-toast'
import { BRAND } from '@/lib/brand'
import { LazyPanda, type PandaEvent } from '@/components/LazyPanda'
import { PandaSpeechBubble } from '@/components/LazyPanda/PandaSpeechBubble'
import { EventGreetingBubble } from '@/components/LazyPanda/EventGreetingBubble'
import { DailyQuote, TodaysHighlights } from '@/components/LazyPanda/AssistantPanel'
import { usePandaConfigStore } from '@/components/LazyPanda/pandaConfig'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

const WeatherEffect = lazy(() => import('@/components/landing/WeatherEffect'))

// ── Stagger entrance variants ─────────────────────────────────────────────────

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.14 },
  },
}

const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
  },
}

// ── Error mapper ──────────────────────────────────────────────────────────────

const mapAuthError = (message: string): { field: 'email' | 'password' | 'general'; text: string } => {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials') || m.includes('invalid credentials') || m.includes('invalid_credentials'))
    return { field: 'general', text: 'Incorrect email or password.' }
  if (m.includes('email not confirmed') || m.includes('email_not_confirmed') || m.includes('email not verified'))
    return { field: 'email', text: 'Please verify your email before signing in.' }
  if (m.includes('user not found') || m.includes('no user found'))
    return { field: 'email', text: 'No account found with this email.' }
  if (m.includes('password') && m.includes('weak'))
    return { field: 'password', text: 'Password is too weak. Use at least 8 characters.' }
  if (m.includes('already registered') || m.includes('already exists') || m.includes('email_exists'))
    return { field: 'email', text: 'An account with this email already exists.' }
  if (m.includes('too many requests') || m.includes('rate limit'))
    return { field: 'general', text: 'Too many attempts. Please wait a moment and try again.' }
  if (m.includes('network') || m.includes('fetch'))
    return { field: 'general', text: 'Network error. Check your connection and try again.' }
  if (m.includes('email_address_invalid') || m.includes('invalid email address') || m.includes('email address is invalid') || m.includes('domain not allowed'))
    return { field: 'email', text: 'Only @duvips.com email addresses are allowed.' }

  return { field: 'general', text: message || 'Something went wrong. Please try again.' }
}

// ── Sculptural Navy Wave Backdrop (matching reference split artwork) ───────────

const WAVE_AMBIENT_MOTES = [
  { left: '14%', top: '76%', size: 4, delay: 0, duration: 9 },
  { left: '26%', top: '62%', size: 3, delay: 1.4, duration: 11 },
  { left: '38%', top: '82%', size: 5, delay: 0.7, duration: 10 },
  { left: '66%', top: '74%', size: 3.5, delay: 2.1, duration: 12 },
  { left: '78%', top: '64%', size: 4.5, delay: 0.4, duration: 9.5 },
  { left: '84%', top: '40%', size: 3, delay: 1.8, duration: 10.5 },
  { left: '18%', top: '34%', size: 3.5, delay: 2.7, duration: 11.5 },
  { left: '72%', top: '24%', size: 4, delay: 1.1, duration: 10 },
]

function CinematicNavyWavePanel({
  isSignUp,
  onPandaReady,
}: {
  isSignUp: boolean
  onPandaReady: (send: (event: PandaEvent) => void) => void
}) {
  const reduced = usePrefersReducedMotion()
  const { isDark } = useTheme()
  const globalConfig = usePandaConfigStore(s => s.config)
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setIsDesktop(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Zero-rerender spring motion values so continuous wave breathing & mouse parallax stay silky-smooth
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const smoothX = useSpring(pointerX, { stiffness: 45, damping: 24, mass: 0.9 })
  const smoothY = useSpring(pointerY, { stiffness: 45, damping: 24, mass: 0.9 })

  const spotX = useTransform(smoothX, v => v * 48)
  const spotY = useTransform(smoothY, v => v * 48)
  const waveAX = useTransform(smoothX, v => v * -12)
  const waveAY = useTransform(smoothY, v => v * -9)
  const waveBX = useTransform(smoothX, v => v * 16)
  const waveBY = useTransform(smoothY, v => v * 11)
  const waveCX = useTransform(smoothX, v => v * 9)
  const waveCY = useTransform(smoothY, v => v * -11)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2))
    pointerX.set(nx)
    pointerY.set(ny)
  }

  const handleMouseLeave = () => {
    pointerX.set(0)
    pointerY.set(0)
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="hidden lg:flex relative flex-col justify-between rounded-[28px] overflow-hidden p-7 select-none min-h-[560px]"
      style={{
        background: isDark
          ? 'linear-gradient(155deg, #0B1626 0%, #142B4A 48%, #070E18 100%)'
          : 'linear-gradient(155deg, #10243E 0%, #1D3E68 46%, #0D1C30 100%)',
        boxShadow: isDark
          ? 'inset 0 1px 0 rgba(166,195,224,0.16), 0 14px 36px rgba(0,0,0,0.45)'
          : 'inset 0 1px 0 rgba(255,255,255,0.20), 0 14px 34px rgba(20,43,74,0.22)',
      }}
    >
      {/* Interactive pointer spotlight glow */}
      {!reduced && (
        <motion.div
          aria-hidden="true"
          style={{
            x: spotX,
            y: spotY,
            willChange: 'transform',
            background: 'radial-gradient(circle, rgba(166,202,238,0.38) 0%, rgba(120,152,186,0.08) 60%, transparent 80%)',
          }}
          className="pointer-events-none absolute -top-20 -right-16 w-80 h-80 rounded-full blur-3xl opacity-45"
        />
      )}

      {/* Living Sculpted fluid wave layers */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 720"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="authWaveA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#89AED4" stopOpacity="0.92" />
            <stop offset="48%" stopColor="#466E98" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#122744" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="authWaveB" x1="0.2" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor="#6D93BA" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#274B74" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#0B1626" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="authWaveC" x1="0" y1="0.2" x2="1" y2="1">
            <stop offset="0%" stopColor="#A6C4E0" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#3B628C" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#091322" stopOpacity="0.96" />
          </linearGradient>
          <radialGradient id="authWaveGlow" cx="62%" cy="22%" r="55%">
            <stop offset="0%" stopColor="#B8D4F0" stopOpacity="0.50" />
            <stop offset="55%" stopColor="#5B84AE" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#091322" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Base luminous radial crest */}
        <rect width="600" height="720" fill="url(#authWaveGlow)" />

        {/* Sweeping upper-left sculptural curve (decoupled parallax outer + uninterrupted breath inner) */}
        <motion.g style={reduced ? undefined : { x: waveAX, y: waveAY, willChange: 'transform' }}>
          <motion.g
            animate={
              reduced
                ? undefined
                : { x: [-8, 10, -8], y: [-6, 8, -6], scale: [1, 1.02, 1] }
            }
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '25% 30%', willChange: 'transform' }}
          >
            <path
              d="M -60 -40 L 350 -40 C 315 175 265 365 -60 525 Z"
              fill="url(#authWaveA)"
            />
          </motion.g>
        </motion.g>

        {/* Lower organic overlapping wave */}
        <motion.g style={reduced ? undefined : { x: waveBX, y: waveBY, willChange: 'transform' }}>
          <motion.g
            animate={
              reduced
                ? undefined
                : { x: [8, -11, 8], y: [7, -9, 7], scale: [1, 1.022, 1] }
            }
            transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '50% 80%', willChange: 'transform' }}
          >
            <path
              d="M -60 430 C 120 335 215 390 325 465 C 445 545 535 450 660 315 L 660 780 L -60 780 Z"
              fill="url(#authWaveB)"
            />
          </motion.g>
        </motion.g>

        {/* Right secondary contour */}
        <motion.g style={reduced ? undefined : { x: waveCX, y: waveCY, willChange: 'transform' }}>
          <motion.g
            animate={
              reduced
                ? undefined
                : { x: [6, -9, 6], y: [-7, 9, -7], scale: [1, 1.018, 1] }
            }
            transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '80% 35%', willChange: 'transform' }}
          >
            <path
              d="M 275 -40 L 660 -40 L 660 415 C 515 495 395 435 340 295 C 295 180 285 75 275 -40 Z"
              fill="url(#authWaveC)"
            />
          </motion.g>
        </motion.g>
      </svg>

      {/* Silky diagonal specular light sweep across the wave showcase */}
      {!reduced && (
        <motion.div
          aria-hidden="true"
          animate={{ x: ['-130%', '220%'] }}
          transition={{ duration: 5.5, repeat: Infinity, repeatDelay: 6, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 opacity-[0.09]"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, #D8E8FA 50%, transparent 100%)',
          }}
        />
      )}

      {/* Ambient drifting luminous motes */}
      {!reduced &&
        WAVE_AMBIENT_MOTES.map((mote, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            animate={{
              y: [0, -48, 0],
              x: [0, i % 2 === 0 ? 10 : -10, 0],
              opacity: [0.12, 0.45, 0.12],
              scale: [0.85, 1.2, 0.85],
            }}
            transition={{
              duration: mote.duration,
              delay: mote.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="pointer-events-none absolute rounded-full bg-[#C7DFF6]"
            style={{
              left: mote.left,
              top: mote.top,
              width: mote.size,
              height: mote.size,
              boxShadow: '0 0 10px rgba(199,223,246,0.55)',
            }}
          />
        ))}

      {/* Subtle ambient glow + counter-rotating orbital constellation rings behind Lazy Panda */}
      <motion.div
        aria-hidden="true"
        animate={reduced ? undefined : { scale: [1, 1.08, 1], opacity: [0.35, 0.56, 0.35] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(166,196,224,0.36) 0%, rgba(20,43,74,0.12) 60%, transparent 80%)',
        }}
      />

      {!reduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] h-[260px] flex items-center justify-center"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 38, repeat: Infinity, ease: 'linear' }}
            className="w-full h-full rounded-full border border-dashed border-white/[0.10] relative"
          >
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#D8EAFA] absolute -top-[3px] left-1/2 -translate-x-1/2"
              style={{ boxShadow: '0 0 10px rgba(216,234,250,0.8)' }}
            />
          </motion.div>
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 54, repeat: Infinity, ease: 'linear' }}
            className="w-[196px] h-[196px] rounded-full border border-white/[0.07] absolute"
          />
        </div>
      )}

      {/* Centerpiece: Interactive Lazy Panda Mascot + Compact Message Bubbles */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto py-2 gap-2.5 max-w-[300px] w-full mx-auto">
        <EventGreetingBubble compact variant="wave" className="w-full" />
        <PandaSpeechBubble compact variant="wave" className="w-full" />

        {globalConfig.enabled && (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
            animate={
              reduced
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: [0, -5, 0] }
            }
            transition={{
              opacity: { delay: 0.25, duration: 0.55 },
              scale: { delay: 0.25, duration: 0.55, ease: [0.22, 1, 0.36, 1] },
              y: { delay: 0.8, duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
            }}
            aria-label="Lazy Panda"
            className="flex items-center justify-center pt-1"
          >
            <LazyPanda isSignUp={isSignUp} onReady={onPandaReady} />
          </motion.div>
        )}

        <TodaysHighlights variant="wave" />
        <DailyQuote variant="wave" />
      </div>
    </div>
  )
}

// ── Main AuthPage component ───────────────────────────────────────────────────

export const AuthPage = () => {
  const { toast } = useToast()
  const { isDark } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const isLogin = location.pathname !== ROUTES.signup
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [fieldError, setFieldError] = useState<{ email?: string; password?: string; general?: string }>({})
  const [focusedField, setFocusedField] = useState<string | null>(null)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)

  const globalConfig = usePandaConfigStore(s => s.config)
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setIsDesktop(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Lazy Panda event refs (desktop wave showcase & mobile compact pill)
  const desktopPandaRef = useRef<((event: PandaEvent) => void) | null>(null)
  const mobilePandaRef = useRef<((event: PandaEvent) => void) | null>(null)
  const registerDesktopPanda = useCallback((send: (event: PandaEvent) => void) => {
    desktopPandaRef.current = send
  }, [])
  const registerMobilePanda = useCallback((send: (event: PandaEvent) => void) => {
    mobilePandaRef.current = send
  }, [])
  const pandaSend = (event: PandaEvent) => {
    desktopPandaRef.current?.(event)
    mobilePandaRef.current?.(event)
  }

  const [signupSuccessEmail, setSignupSuccessEmail] = useState<string | null>(null)
  const year = useMemo(() => new Date().getFullYear(), [])

  // Keep /login inside the viewport — FitToBox scales smoothly on small screens
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlHeight: html.style.height,
      bodyHeight: body.style.height,
    }
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    html.style.height = '100%'
    body.style.height = '100%'
    return () => {
      html.style.overflow = prev.htmlOverflow
      body.style.overflow = prev.bodyOverflow
      html.style.height = prev.htmlHeight
      body.style.height = prev.bodyHeight
    }
  }, [])

  const clearErrors = () => setFieldError({})

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    clearErrors()

    if (!email.trim()) return setFieldError({ email: 'Please enter your email address.' })
    if (!password) return setFieldError({ password: 'Please enter your password.' })
    if (!isLogin && password.length < 8) return setFieldError({ password: 'Password must be at least 8 characters.' })

    setIsLoading(true)
    pandaSend({ type: 'LOGIN_START' })
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error

        // Account status check is performed once in App.tsx handleSession via get_my_profile
        pandaSend({ type: 'LOGIN_SUCCESS' })
        toast({ variant: 'success', title: 'Welcome back', description: 'Authenticated successfully.' })
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (data.user && data.session) {
          await supabase.from('profiles').upsert({ id: data.user.id, email }, { onConflict: 'id' })
          pandaSend({ type: 'LOGIN_SUCCESS' })
          toast({ variant: 'success', title: 'Account created', description: 'Welcome! You are now logged in.' })
        } else {
          pandaSend({ type: 'LOGIN_SUCCESS' })
          setSignupSuccessEmail(email)
          toast({ title: 'Verify your email', description: 'Check your inbox to confirm your account.' })
        }
      }
    } catch (error: unknown) {
      console.error('[AuthPage] Authentication failed:', error)
      pandaSend({ type: 'LOGIN_ERROR' })
      const mapped = mapAuthError(error instanceof Error ? error.message : String(error) ?? '')
      setFieldError({ [mapped.field]: mapped.text })
    } finally {
      setIsLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    clearErrors()
    if (!email.trim()) {
      setFieldError({ email: 'Please enter your email address first to reset password.' })
      return
    }

    setIsLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}${ROUTES.resetPassword}`,
      })
      if (error) throw error
      toast({ title: 'Reset email sent', description: 'Check your email inbox for a password / PIN reset link.' })
    } catch (error: unknown) {
      toast({ variant: 'destructive', title: 'Error', description: error instanceof Error ? error.message : String(error) })
    } finally {
      setIsLoading(false)
    }
  }

  const outerBgStyle: React.CSSProperties = {
    background: isDark
      ? 'radial-gradient(ellipse 95% 80% at 50% 15%, #0F1C2E 0%, #090F18 58%, #050910 100%)'
      : 'radial-gradient(ellipse 95% 80% at 50% 15%, #F8FAFC 0%, #EAEFF5 60%, #DFE7F0 100%)',
  }

  const shellSurfaceStyle: React.CSSProperties = {
    background: isDark ? '#101A28' : '#FFFFFF',
    border: isDark ? '1px solid rgba(120,152,186,0.18)' : '1px solid #E5EAF0',
    boxShadow: isDark
      ? '0 32px 84px -18px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.06)'
      : '0 26px 70px -16px rgba(20,43,74,0.14), 0 6px 20px -4px rgba(20,43,74,0.05)',
  }

  // ── Signup Verification View ────────────────────────────────────────────────
  if (signupSuccessEmail) {
    return (
      <div className="h-dvh max-h-dvh relative overflow-hidden" style={outerBgStyle}>
        <Suspense fallback={null}>
          <WeatherEffect className="z-[5]" />
        </Suspense>
        <div className="relative z-10 h-full">
          <FitToBox className="px-4">
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="w-[min(460px,92vw)] rounded-[32px] p-8 sm:p-10 text-center space-y-6"
              style={shellSurfaceStyle}
            >
              <div className="flex justify-center">
                <Logo size="medium" animate={false} />
              </div>
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
                style={{
                  background: isDark ? 'rgba(120,152,186,0.16)' : '#EAF0F6',
                  color: isDark ? '#9EB8D4' : '#142B4A',
                }}
              >
                <MailOpen className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-text-primary tracking-tight">Confirm Your Email</h2>
                <p className="text-sm text-text-secondary">
                  Check your inbox for a verification email
                </p>
              </div>
              <p className="text-xs text-text-muted leading-relaxed">
                We have sent a verification link to <strong className="text-text-primary">{signupSuccessEmail}</strong>.
                Please click the link in the email to activate your account and start using {BRAND.name}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSignupSuccessEmail(null)
                  navigate(ROUTES.login, { replace: true })
                }}
                className="w-full h-11 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] font-semibold text-sm transition-all hover:opacity-95 active:scale-[0.99] cursor-pointer"
              >
                Back to Sign In
              </button>
            </motion.div>
          </FitToBox>
        </div>
      </div>
    )
  }

  // ── Main Split-Card Login / Signup View ─────────────────────────────────────
  return (
    <div className="h-dvh max-h-dvh relative overflow-hidden" style={outerBgStyle}>
      <Suspense fallback={null}>
        <WeatherEffect className="z-[5]" />
      </Suspense>
      <div className="relative z-10 h-full">
        <FitToBox className="px-3 sm:px-6 py-4">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="w-[min(980px,95vw)] rounded-[36px] p-3 sm:p-4 overflow-hidden"
            style={shellSurfaceStyle}
          >
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.04fr] items-stretch gap-2 sm:gap-4">

              {/* ── LEFT COLUMN: Clean Focused Login / Signup Form ── */}
              <div className="px-4 py-5 sm:px-9 sm:py-7 flex flex-col justify-between">
                <motion.div
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                  className="flex flex-col h-full justify-between"
                >
                  {/* Top Utility Strip: Compact Mode Pill Switch + Close 'X' */}
                  <motion.div variants={staggerItem} className="flex items-center justify-between gap-3 mb-4">
                    <div
                      className="inline-flex items-center p-1 rounded-full border"
                      style={{
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F2F5F8',
                        borderColor: isDark ? 'rgba(120,152,186,0.16)' : '#E5EAF0',
                      }}
                      role="tablist"
                      aria-label="Authentication mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isLogin}
                        onClick={() => {
                          if (!isLogin) {
                            navigate(ROUTES.login, { replace: true })
                            clearErrors()
                          }
                        }}
                        className={cn(
                          'px-3.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer',
                          isLogin
                            ? 'bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-sm'
                            : 'text-text-muted hover:text-text-primary'
                        )}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={!isLogin}
                        onClick={() => {
                          if (isLogin) {
                            navigate(ROUTES.signup, { replace: true })
                            clearErrors()
                          }
                        }}
                        className={cn(
                          'px-3.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer',
                          !isLogin
                            ? 'bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-sm'
                            : 'text-text-muted hover:text-text-primary'
                        )}
                      >
                        Join
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(ROUTES.landing)}
                      aria-label="Return to landing page"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/10 transition-all active:scale-90 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </motion.div>

                  {/* Centered Form Content */}
                  <div className="w-full max-w-[340px] mx-auto my-auto py-2">
                    {/* Mobile Compact Lazy Panda Presentation (visible only when < lg to avoid dual mascot mounts) */}
                    {!isDesktop && globalConfig.enabled && (
                      <motion.div
                        variants={staggerItem}
                        className="lg:hidden flex items-center justify-center mb-3"
                      >
                        <div
                          className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl border"
                          style={{
                            background: isDark
                              ? 'linear-gradient(135deg, rgba(20,43,74,0.45) 0%, rgba(16,26,40,0.85) 100%)'
                              : 'linear-gradient(135deg, #EAF0F6 0%, #F7F9FC 100%)',
                            borderColor: isDark ? 'rgba(120,152,186,0.22)' : '#DCE5F0',
                          }}
                        >
                          <div className="w-14 h-12 flex items-center justify-center overflow-hidden">
                            <div className="scale-[0.42] origin-center">
                              <LazyPanda isSignUp={!isLogin} onReady={registerMobilePanda} />
                            </div>
                          </div>
                          <div className="text-left pr-1">
                            <span className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: isDark ? '#9EB8D4' : '#142B4A' }}>
                              Lazy Panda
                            </span>
                            <span className="block text-[11px] text-text-muted leading-tight">
                              {isLogin ? 'Ready to sign you in' : 'Join the workspace'}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Logo & Welcome Heading (matching reference centered header) */}
                    <motion.div variants={staggerItem} className="text-center mb-6">
                      <div className="flex justify-center mb-4">
                        <Logo size="medium" animate={false} />
                      </div>
                      <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-text-primary leading-tight">
                        {isLogin ? 'Welcome back' : 'Create account'}
                      </h1>
                      <p className="text-xs sm:text-sm text-text-secondary mt-1.5">
                        {isLogin ? 'Please enter your details.' : 'Enter your work details to get started.'}
                      </p>
                    </motion.div>

                    {/* Form */}
                    <form onSubmit={handleAuth} className="space-y-3.5">
                      {/* General error banner */}
                      <AnimatePresence>
                        {fieldError.general && (
                          <motion.div
                            initial={{ opacity: 0, y: -8, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.96 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-500 dark:text-red-400 text-xs font-medium"
                          >
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>{fieldError.general}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Email Pill Input */}
                      <motion.div variants={staggerItem} className="space-y-1">
                        <div className="relative">
                          <input
                            ref={emailInputRef}
                            type="email"
                            placeholder="Email"
                            value={email}
                            tabIndex={1}
                            autoComplete="email"
                            aria-label="Email address"
                            onFocus={() => {
                              setFocusedField('email')
                              pandaSend({ type: 'EMAIL_FOCUS' })
                            }}
                            onBlur={() => {
                              setFocusedField(null)
                              pandaSend({ type: 'EMAIL_BLUR' })
                            }}
                            onChange={(e) => {
                              setEmail(e.target.value)
                              pandaSend({ type: 'EMAIL_TYPING' })
                              if (fieldError.email) clearErrors()
                            }}
                            className={cn(
                              'w-full h-[46px] pl-5 pr-11 rounded-full text-sm text-text-primary placeholder:text-text-muted/75 focus:outline-none transition-all duration-200 border',
                              isDark ? 'bg-white/[0.04]' : 'bg-[#F7F9FC]',
                              fieldError.email
                                ? 'border-red-500/65 shadow-[0_0_0_3px_rgba(239,68,68,0.14)]'
                                : focusedField === 'email'
                                  ? 'border-[#142B4A] dark:border-[#7898BA] bg-white dark:bg-white/[0.07] shadow-[0_0_0_3px_rgba(120,152,186,0.18)]'
                                  : 'border-[#E5EAF0] dark:border-white/[0.12] hover:border-[#C9D5E3] dark:hover:border-white/25'
                            )}
                          />
                          <Mail
                            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors"
                            style={{ color: focusedField === 'email' ? (isDark ? '#9EB8D4' : '#142B4A') : 'var(--text-muted)' }}
                          />
                        </div>
                        <AnimatePresence>
                          {fieldError.email && (
                            <motion.p
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              className="text-[11px] text-red-500 dark:text-red-400 pl-4 font-medium"
                            >
                              {fieldError.email}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </motion.div>

                      {/* Password Pill Input */}
                      <motion.div variants={staggerItem} className="space-y-1">
                        <div className="relative">
                          <input
                            ref={passwordInputRef}
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Password"
                            value={password}
                            tabIndex={2}
                            autoComplete={isLogin ? 'current-password' : 'new-password'}
                            aria-label="Password"
                            onFocus={() => {
                              setFocusedField('password')
                              pandaSend({ type: 'PASSWORD_FOCUS' })
                            }}
                            onBlur={() => {
                              setFocusedField(null)
                              pandaSend({ type: 'PASSWORD_BLUR' })
                            }}
                            onChange={(e) => {
                              setPassword(e.target.value)
                              if (fieldError.password) clearErrors()
                            }}
                            className={cn(
                              'w-full h-[46px] pl-5 pr-11 rounded-full text-sm text-text-primary placeholder:text-text-muted/75 focus:outline-none transition-all duration-200 border',
                              isDark ? 'bg-white/[0.04]' : 'bg-[#F7F9FC]',
                              fieldError.password
                                ? 'border-red-500/65 shadow-[0_0_0_3px_rgba(239,68,68,0.14)]'
                                : focusedField === 'password'
                                  ? 'border-[#142B4A] dark:border-[#7898BA] bg-white dark:bg-white/[0.07] shadow-[0_0_0_3px_rgba(120,152,186,0.18)]'
                                  : 'border-[#E5EAF0] dark:border-white/[0.12] hover:border-[#C9D5E3] dark:hover:border-white/25'
                            )}
                          />
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => {
                              const next = !showPassword
                              setShowPassword(next)
                              pandaSend({ type: 'PASSWORD_SHOW_TOGGLE', visible: next })
                            }}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-text-muted hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <AnimatePresence>
                          {fieldError.password && (
                            <motion.p
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              className="text-[11px] text-red-500 dark:text-red-400 pl-4 font-medium"
                            >
                              {fieldError.password}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </motion.div>

                      {/* Remember Me & Forgot Password */}
                      {isLogin && (
                        <motion.div variants={staggerItem} className="flex items-center justify-between px-2 pt-0.5">
                          <label className="flex items-center gap-2 cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={e => setRememberMe(e.target.checked)}
                              tabIndex={3}
                              className="w-3.5 h-3.5 rounded border-border accent-[#142B4A] dark:accent-[#7898BA] cursor-pointer"
                            />
                            <span className="text-xs text-text-secondary group-hover:text-text-primary transition-colors">
                              Remember for 30 days
                            </span>
                          </label>
                          <button
                            onClick={handleForgotPassword}
                            type="button"
                            tabIndex={4}
                            className="text-xs text-text-muted hover:text-text-primary font-medium transition-colors cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        </motion.div>
                      )}

                      {/* Full-Pill Primary Sign In CTA */}
                      <motion.div variants={staggerItem} className="pt-2">
                        <button
                          type="submit"
                          tabIndex={5}
                          disabled={isLoading}
                          className="w-full h-[46px] rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] font-semibold text-sm shadow-[0_10px_24px_-6px_rgba(20,43,74,0.38)] hover:bg-[#0E1F36] dark:hover:bg-[#90AFCE] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                        >
                          {isLoading ? (
                            <span className="inline-flex items-center gap-2">
                              <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                              <span>Authenticating...</span>
                            </span>
                          ) : (
                            <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                          )}
                        </button>
                      </motion.div>
                    </form>

                    {/* Divider "or" + Circular Auth Pills matching reference */}
                    <motion.div variants={staggerItem} className="mt-5">
                      <div className="relative flex items-center justify-center my-4">
                        <div className="w-full h-px bg-[#E5EAF0] dark:bg-white/10" />
                        <span
                          className="px-3 text-[11px] font-medium text-text-muted relative"
                          style={{ backgroundColor: isDark ? '#101A28' : '#FFFFFF' }}
                        >
                          or
                        </span>
                      </div>

                      <div className="flex items-center justify-center gap-3">
                        {/* Apple */}
                        <button
                          type="button"
                          onClick={() => toast({ title: 'Apple Sign In', description: 'Apple authentication will connect with your Apple ID.' })}
                          className="w-10 h-10 rounded-full border border-[#E5EAF0] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-[#F2F5F8] dark:hover:bg-white/[0.1] flex items-center justify-center transition-all hover:-translate-y-0.5 active:scale-95 text-text-primary cursor-pointer shadow-xs"
                          aria-label="Sign in with Apple"
                        >
                          <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.47c.61-.75 1.04-1.8 1.01-2.87-.96.04-2.11.64-2.77 1.42-.58.68-1.09 1.74-1.04 2.81 1.08.08 2.19-.57 2.8-1.36z" />
                          </svg>
                        </button>

                        {/* Google */}
                        <button
                          type="button"
                          onClick={() => toast({ title: 'Google Sign In', description: 'Google authentication will connect with your workspace account.' })}
                          className="w-10 h-10 rounded-full border border-[#E5EAF0] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-[#F2F5F8] dark:hover:bg-white/[0.1] flex items-center justify-center transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer shadow-xs"
                          aria-label="Sign in with Google"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
                            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z" />
                            <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                          </svg>
                        </button>

                        {/* X */}
                        <button
                          type="button"
                          onClick={() => toast({ title: 'X Sign In', description: 'X authentication will connect with your X account.' })}
                          className="w-10 h-10 rounded-full border border-[#E5EAF0] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-[#F2F5F8] dark:hover:bg-white/[0.1] flex items-center justify-center transition-all hover:-translate-y-0.5 active:scale-95 text-text-primary cursor-pointer shadow-xs"
                          aria-label="Sign in with X"
                        >
                          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                          </svg>
                        </button>

                        {/* Discord */}
                        <button
                          type="button"
                          onClick={() => toast({ title: 'Discord Sign In', description: 'Discord authentication will connect with your Discord account.' })}
                          className="w-10 h-10 rounded-full border border-[#E5EAF0] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-[#5865F2]/10 flex items-center justify-center transition-all hover:-translate-y-0.5 active:scale-95 text-[#5865F2] dark:text-[#7983F5] cursor-pointer shadow-xs"
                          aria-label="Sign in with Discord"
                        >
                          <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                            <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                          </svg>
                        </button>
                      </div>
                    </motion.div>
                  </div>

                  {/* Mobile footer copyright */}
                  <p className="lg:hidden text-center text-[10px] text-text-muted mt-4 opacity-70">
                    &copy; {year} {BRAND.fullName}
                  </p>
                </motion.div>
              </div>

              {/* ── RIGHT COLUMN: Rounded Sculptural Wave Panel + Interactive Lazy Panda ── */}
              {isDesktop && (
                <CinematicNavyWavePanel
                  isSignUp={!isLogin}
                  onPandaReady={registerDesktopPanda}
                />
              )}

            </div>
          </motion.div>
        </FitToBox>
      </div>
    </div>
  )
}
