export const RECOVERY_STORAGE_KEY = 'qaly-password-recovery-session'

export const CREDENTIAL_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { id: 'number', label: 'One number', test: (p: string) => /\d/.test(p) },
  {
    id: 'special',
    label: 'One special character',
    test: (p: string) => /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\/~`]/.test(p),
  },
]

export function getCredentialStrength(value: string): { score: number; label: string; color: string } {
  const passed = CREDENTIAL_RULES.filter((r) => r.test(value)).length
  if (passed <= 1) return { score: 1, label: 'Weak', color: '#EF4444' }
  if (passed <= 2) return { score: 2, label: 'Weak', color: '#F97316' }
  if (passed <= 3) return { score: 3, label: 'Medium', color: '#EAB308' }
  if (passed <= 4) return { score: 4, label: 'Strong', color: '#22C55E' }
  return { score: 5, label: 'Very Strong', color: '#10B981' }
}

export function validateNewCredential(
  newCredential: string,
  confirmCredential: string,
): { valid: boolean; errors: { new?: string; confirm?: string } } {
  const errors: { new?: string; confirm?: string } = {}
  const allRulesPassed = CREDENTIAL_RULES.every((r) => r.test(newCredential))

  if (!newCredential) {
    errors.new = 'Please enter a new PIN / password.'
  } else if (!allRulesPassed) {
    errors.new = 'Must be at least 8 characters with uppercase, lowercase, number, and symbol.'
  }

  if (!confirmCredential) {
    errors.confirm = 'Please confirm your new PIN / password.'
  } else if (newCredential !== confirmCredential) {
    errors.confirm = 'New PIN / password fields do not match.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function parseRecoveryUrlError(search: string, hash: string): string | null {
  const queryParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const hashClean = hash.startsWith('#') ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(hashClean)

  const errorCode = hashParams.get('error_code') || queryParams.get('error_code') || ''
  const error = hashParams.get('error') || queryParams.get('error') || ''
  const rawDescription =
    hashParams.get('error_description') || queryParams.get('error_description') || ''

  if (!error && !errorCode && !rawDescription) return null

  const normalized = `${error} ${errorCode} ${rawDescription}`.toLowerCase()
  if (normalized.includes('expired') || normalized.includes('otp_expired')) {
    return 'This recovery link has expired. Please request a new reset link.'
  }
  if (normalized.includes('invalid') || normalized.includes('access_denied')) {
    return 'This recovery link is invalid or has already been used. Please request a new reset link.'
  }
  return rawDescription || 'Unable to verify recovery link. Please request a new reset link.'
}

export function hasRecoveryUrlParams(search: string, hash: string): boolean {
  const queryParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const hashClean = hash.startsWith('#') ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(hashClean)
  return hashParams.get('type') === 'recovery' || queryParams.get('type') === 'recovery'
}

export function isJwtRecoveryAmr(session: { access_token?: string } | null | undefined): boolean {
  const token = session?.access_token
  if (!token || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length < 2) return false

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    if (typeof atob !== 'function') return false
    const json = atob(padded)
    const payload = JSON.parse(json) as { amr?: Array<{ method?: string } | string> }
    if (!Array.isArray(payload.amr)) return false
    return payload.amr.some((entry) =>
      typeof entry === 'string' ? entry === 'recovery' : entry?.method === 'recovery',
    )
  } catch {
    return false
  }
}

interface StoredRecoveryMarker {
  userId: string
  expiresAt: number | null
}

export function persistRecoverySessionMarker(userId: string, expiresAt?: number | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return
    const payload: StoredRecoveryMarker = { userId, expiresAt: expiresAt ?? null }
    sessionStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function hasMatchingRecoveryMarker(
  userId: string | undefined,
  expiresAt?: number | null,
): boolean {
  if (!userId) return false
  try {
    if (typeof sessionStorage === 'undefined') return false
    const raw = sessionStorage.getItem(RECOVERY_STORAGE_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as StoredRecoveryMarker
    if (!parsed || parsed.userId !== userId) return false
    if (parsed.expiresAt && expiresAt && parsed.expiresAt !== expiresAt) return false
    if (parsed.expiresAt && Date.now() >= parsed.expiresAt * 1000) return false
    return true
  } catch {
    return false
  }
}

export function clearRecoverySessionMarker(): void {
  try {
    if (typeof sessionStorage === 'undefined') return
    sessionStorage.removeItem(RECOVERY_STORAGE_KEY)
  } catch {
    // Ignore
  }
}

export function validateRecoverySession(
  session: { user?: { id?: string } | null; access_token?: string; expires_at?: number } | null | undefined,
  storeIsRecovery: boolean,
): { valid: boolean; reason?: string } {
  const userId = session?.user?.id
  if (!userId) {
    return { valid: false, reason: 'No active verified recovery session.' }
  }

  if (session?.expires_at && Date.now() >= session.expires_at * 1000) {
    return { valid: false, reason: 'Recovery session has expired. Please request a new reset link.' }
  }

  const verifiedRecovery =
    storeIsRecovery ||
    isJwtRecoveryAmr(session) ||
    hasMatchingRecoveryMarker(userId, session?.expires_at ?? null)

  if (!verifiedRecovery) {
    return {
      valid: false,
      reason: 'A verified email recovery link is required to reset your PIN / password here.',
    }
  }

  return { valid: true }
}
