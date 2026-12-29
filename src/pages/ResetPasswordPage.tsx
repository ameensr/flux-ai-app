import React, { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { FitToBox } from '@/components/ui/FitToBox'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/hooks/use-toast'
import { useAppStore } from '@/store/useAppStore'
import { supabase } from '@/lib/supabase'
import { ROUTES } from '@/lib/routes'
import {
  CREDENTIAL_RULES,
  clearRecoverySessionMarker,
  getCredentialStrength,
  hasRecoveryUrlParams,
  parseRecoveryUrlError,
  validateNewCredential,
  validateRecoverySession,
} from '@/lib/authRecovery'
import { cn } from '@/lib/utils'

export const ResetPasswordPage = () => {
  const { isDark } = useTheme()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const {
    isAuthenticated,
    isPasswordRecovery,
    recoveryError,
    setPasswordRecovery,
    setRecoveryError,
  } = useAppStore()

  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionValid, setSessionValid] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)

  const [newCredential, setNewCredential] = useState('')
  const [confirmCredential, setConfirmCredential] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState<{ new?: string; confirm?: string; general?: string }>({})
  const [submitting, setSubmitting] = useState(false)
  const [completed, setCompleted] = useState(false)

  useEffect(() => {
    let cancelled = false

    const verify = async () => {
      const urlErr = parseRecoveryUrlError(location.search, location.hash)
      if (urlErr) {
        clearRecoverySessionMarker()
        setPasswordRecovery(false)
        setRecoveryError(urlErr)
        if (!cancelled) {
          setLinkError(urlErr)
          setSessionValid(false)
          setCheckingSession(false)
        }
        return
      }

      if (recoveryError) {
        if (!cancelled) {
          setLinkError(recoveryError)
          setSessionValid(false)
          setCheckingSession(false)
        }
        return
      }

      const { data: { session } } = await supabase.auth.getSession()
      if (cancelled) return

      const check = validateRecoverySession(session, isPasswordRecovery)
      if (check.valid) {
        setSessionValid(true)
        setUserEmail(session?.user?.email ?? null)
        setLinkError(null)
        setCheckingSession(false)
        return
      }

      // If URL still contains a fresh recovery fragment/code being processed by Supabase auth client, wait briefly
      if (hasRecoveryUrlParams(location.search, location.hash)) {
        await new Promise((r) => setTimeout(r, 450))
        if (cancelled) return
        const { data: { session: retrySession } } = await supabase.auth.getSession()
        const retryCheck = validateRecoverySession(
          retrySession,
          useAppStore.getState().isPasswordRecovery,
        )
        if (retryCheck.valid) {
          setSessionValid(true)
          setUserEmail(retrySession?.user?.email ?? null)
          setLinkError(null)
          setCheckingSession(false)
          return
        }
      }

      setSessionValid(false)
      setCheckingSession(false)
    }

    void verify()
    return () => {
      cancelled = true
    }
  }, [location.search, location.hash, isPasswordRecovery, recoveryError, setPasswordRecovery, setRecoveryError])

  const strength = useMemo(() => getCredentialStrength(newCredential), [newCredential])
  const allRulesPassed = useMemo(
    () => CREDENTIAL_RULES.every((r) => r.test(newCredential)),
    [newCredential],
  )
  const canSubmit = useMemo(
    () => allRulesPassed && newCredential.length > 0 && newCredential === confirmCredential && !submitting,
    [allRulesPassed, newCredential, confirmCredential, submitting],
  )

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return

    const validation = validateNewCredential(newCredential, confirmCredential)
    if (!validation.valid) {
      setErrors(validation.errors)
      return
    }

    setErrors({})
    setSubmitting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const check = validateRecoverySession(session, useAppStore.getState().isPasswordRecovery)
      if (!check.valid) {
        setSessionValid(false)
        setLinkError(check.reason || 'Recovery session expired. Please request a new reset link.')
        return
      }

      const { error } = await supabase.auth.updateUser({ password: newCredential })
      if (error) {
        const msg = error.message || 'Unable to update PIN / password.'
        if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('expired')) {
          setLinkError('Your recovery session has expired. Please request a new reset link.')
          setSessionValid(false)
        } else {
          setErrors({ general: msg })
        }
        return
      }

      clearRecoverySessionMarker()
      setPasswordRecovery(false)
      setRecoveryError(null)
      setCompleted(true)

      toast({
        variant: 'success',
        title: 'PIN / Password Updated',
        description: 'Your credential has been updated. Please sign in with your new PIN / password.',
      })

      // Close the recovery session cleanly so user authenticates cleanly with their new credential
      await supabase.auth.signOut().catch(() => null)
    } catch {
      setErrors({ general: 'Network error. Please check your connection and try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleBackToLogin = () => {
    clearRecoverySessionMarker()
    setPasswordRecovery(false)
    setRecoveryError(null)
    navigate(ROUTES.login, { replace: true })
  }

  return (
    <div className="min-h-dvh relative overflow-hidden flex items-center justify-center p-4" style={outerBgStyle}>
      <div className="relative z-10 w-full max-w-[460px]">
        <FitToBox className="w-full">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full rounded-[32px] p-7 sm:p-9 space-y-6"
            style={shellSurfaceStyle}
          >
            <div className="flex justify-center">
              <Logo size="medium" animate={false} />
            </div>

            {checkingSession ? (
              <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-accent" />
                <p className="text-sm font-medium text-text-primary">Verifying recovery link...</p>
                <p className="text-xs text-text-muted">Please wait while we validate your session.</p>
              </div>
            ) : completed ? (
              <div className="text-center space-y-5 py-2">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
                  style={{
                    background: isDark ? 'rgba(34, 197, 94, 0.16)' : '#ECFDF5',
                    color: '#10B981',
                  }}
                >
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold text-text-primary tracking-tight">
                    PIN / Password Updated
                  </h1>
                  <p className="text-xs sm:text-sm text-text-secondary">
                    Your new credential is active. Sign in now using your new PIN / password.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="w-full h-11 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] font-semibold text-sm transition-all hover:opacity-95 active:scale-[0.99] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Continue to Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : linkError || !sessionValid ? (
              <div className="text-center space-y-5 py-2">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
                  style={{
                    background: isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
                    color: '#EF4444',
                  }}
                >
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-xl sm:text-2xl font-bold text-text-primary tracking-tight">
                    {linkError ? 'Recovery Link Invalid or Expired' : 'Recovery Verification Required'}
                  </h1>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                    {linkError ||
                      'This screen is only accessible through a valid password/PIN recovery email link.'}
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleBackToLogin}
                    className="w-full h-11 rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] font-semibold text-sm transition-all hover:opacity-95 cursor-pointer"
                  >
                    Request Reset Link on Sign In
                  </button>
                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => navigate(ROUTES.dashboard, { replace: true })}
                      className="w-full h-10 rounded-full border border-border bg-surface-secondary text-text-primary text-xs font-medium hover:bg-hover transition-colors cursor-pointer"
                    >
                      Return to Dashboard
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="text-center space-y-2">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto border"
                    style={{
                      background: isDark ? 'rgba(120,152,186,0.14)' : '#EAF0F6',
                      borderColor: 'var(--border)',
                      color: isDark ? '#9EB8D4' : '#142B4A',
                    }}
                  >
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h1 className="text-2xl font-bold text-text-primary tracking-tight">
                    Reset PIN / Password
                  </h1>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                    {userEmail ? (
                      <>
                        Set a new credential for <strong className="text-text-primary">{userEmail}</strong>. No old PIN required.
                      </>
                    ) : (
                      'Create a new PIN / password for your account.'
                    )}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* New PIN / Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reset-new-credential"
                      className="block text-xs font-medium text-text-secondary pl-1"
                    >
                      New PIN / Password
                    </label>
                    <div className="relative">
                      <input
                        id="reset-new-credential"
                        type={showNew ? 'text' : 'password'}
                        value={newCredential}
                        onChange={(e) => {
                          setNewCredential(e.target.value)
                          if (errors.new || errors.general) setErrors((prev) => ({ ...prev, new: undefined, general: undefined }))
                        }}
                        placeholder="Enter new PIN / password"
                        autoComplete="new-password"
                        className={cn(
                          'w-full h-[46px] pl-4 pr-11 rounded-2xl text-sm text-text-primary placeholder:text-text-muted/75 focus:outline-none transition-all border',
                          isDark ? 'bg-white/[0.04]' : 'bg-[#F7F9FC]',
                          errors.new
                            ? 'border-red-500/65 shadow-[0_0_0_3px_rgba(239,68,68,0.14)]'
                            : 'border-[#E5EAF0] dark:border-white/[0.12] focus:border-[#142B4A] dark:focus:border-[#7898BA]',
                        )}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowNew((v) => !v)}
                        aria-label={showNew ? 'Hide new PIN / password' : 'Show new PIN / password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                      >
                        {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.new && (
                      <p className="text-[11px] text-red-500 dark:text-red-400 pl-1 font-medium">
                        {errors.new}
                      </p>
                    )}
                  </div>

                  {/* Strength & Rules */}
                  <AnimatePresence>
                    {newCredential && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-2.5 overflow-hidden"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-text-muted">Strength</span>
                            <span className="font-medium" style={{ color: strength.color }}>
                              {strength.label}
                            </span>
                          </div>
                          <div className="flex gap-1">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <div
                                key={i}
                                className="h-1.5 flex-1 rounded-full transition-all duration-300"
                                style={{ background: i < strength.score ? strength.color : 'var(--border)' }}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {CREDENTIAL_RULES.map((rule) => {
                            const ok = rule.test(newCredential)
                            return (
                              <div key={rule.id} className="flex items-center gap-1.5 text-[11px]">
                                {ok ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                ) : (
                                  <X className="w-3.5 h-3.5 text-text-muted shrink-0" />
                                )}
                                <span className={ok ? 'text-text-secondary' : 'text-text-muted'}>
                                  {rule.label}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Confirm New PIN / Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reset-confirm-credential"
                      className="block text-xs font-medium text-text-secondary pl-1"
                    >
                      Confirm New PIN / Password
                    </label>
                    <div className="relative">
                      <input
                        id="reset-confirm-credential"
                        type={showConfirm ? 'text' : 'password'}
                        value={confirmCredential}
                        onChange={(e) => {
                          setConfirmCredential(e.target.value)
                          if (errors.confirm || errors.general) setErrors((prev) => ({ ...prev, confirm: undefined, general: undefined }))
                        }}
                        placeholder="Confirm new PIN / password"
                        autoComplete="new-password"
                        className={cn(
                          'w-full h-[46px] pl-4 pr-11 rounded-2xl text-sm text-text-primary placeholder:text-text-muted/75 focus:outline-none transition-all border',
                          isDark ? 'bg-white/[0.04]' : 'bg-[#F7F9FC]',
                          errors.confirm
                            ? 'border-red-500/65 shadow-[0_0_0_3px_rgba(239,68,68,0.14)]'
                            : 'border-[#E5EAF0] dark:border-white/[0.12] focus:border-[#142B4A] dark:focus:border-[#7898BA]',
                        )}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? 'Hide confirm PIN / password' : 'Show confirm PIN / password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                      >
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.confirm && (
                      <p className="text-[11px] text-red-500 dark:text-red-400 pl-1 font-medium">
                        {errors.confirm}
                      </p>
                    )}
                  </div>

                  {errors.general && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-500 dark:text-red-400">
                      {errors.general}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="w-full h-[46px] rounded-full bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] font-semibold text-sm shadow-[0_10px_24px_-6px_rgba(20,43,74,0.38)] hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Update PIN / Password</span>
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </FitToBox>
      </div>
    </div>
  )
}
