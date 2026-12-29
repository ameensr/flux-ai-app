import { describe, it, expect, beforeEach } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import {
  clearRecoverySessionMarker,
  getCredentialStrength,
  hasMatchingRecoveryMarker,
  hasRecoveryUrlParams,
  isJwtRecoveryAmr,
  parseRecoveryUrlError,
  persistRecoverySessionMarker,
  validateNewCredential,
  validateRecoverySession,
} from '../authRecovery'
import { ResetPasswordPage } from '@/pages/ResetPasswordPage'
import { SecuritySettings } from '@/components/SecuritySettings'

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${header}.${body}.sig`
}

describe('authRecovery verification and credential rules', () => {
  beforeEach(() => {
    clearRecoverySessionMarker()
  })

  it('rejects unauthenticated or normal non-recovery sessions', () => {
    expect(validateRecoverySession(null, false).valid).toBe(false)
    expect(validateRecoverySession({ user: null }, true).valid).toBe(false)

    // Normal password login has amr: ['password'], not 'recovery'
    const normalJwt = makeJwt({ sub: 'u1', amr: [{ method: 'password', timestamp: 1700000000 }] })
    const normalSession = {
      user: { id: 'u1' },
      access_token: normalJwt,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    }
    expect(isJwtRecoveryAmr(normalSession)).toBe(false)
    expect(validateRecoverySession(normalSession, false).valid).toBe(false)
  })

  it('accepts genuine Supabase recovery sessions via JWT amr, store flag, or matching marker across refresh', () => {
    const recoveryJwt = makeJwt({ sub: 'u1', amr: [{ method: 'recovery', timestamp: 1700000000 }] })
    const futureExp = Math.floor(Date.now() / 1000) + 3600
    const recoverySession = {
      user: { id: 'u1' },
      access_token: recoveryJwt,
      expires_at: futureExp,
    }

    expect(isJwtRecoveryAmr(recoverySession)).toBe(true)
    expect(validateRecoverySession(recoverySession, false).valid).toBe(true)

    // Even if JWT lacks amr, explicit PASSWORD_RECOVERY store state or matching marker works
    const plainSession = {
      user: { id: 'u2' },
      access_token: makeJwt({ sub: 'u2', amr: [] }),
      expires_at: futureExp,
    }
    expect(validateRecoverySession(plainSession, true).valid).toBe(true)

    // Verify marker persistence works only for the exact user & unexpired session
    const storeMock = new Map<string, string>()
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: {
        getItem: (k: string) => storeMock.get(k) ?? null,
        setItem: (k: string, v: string) => storeMock.set(k, v),
        removeItem: (k: string) => storeMock.delete(k),
      },
      configurable: true,
    })

    persistRecoverySessionMarker('u2', futureExp)
    expect(hasMatchingRecoveryMarker('u2', futureExp)).toBe(true)
    expect(hasMatchingRecoveryMarker('other-user', futureExp)).toBe(false)
    expect(validateRecoverySession(plainSession, false).valid).toBe(true)

    // Expired recovery session is rejected cleanly
    expect(
      validateRecoverySession(
        { user: { id: 'u2' }, access_token: recoveryJwt, expires_at: Math.floor(Date.now() / 1000) - 60 },
        true,
      ).valid,
    ).toBe(false)
  })

  it('parses expired and invalid recovery link URL errors safely without trusting type=recovery alone', () => {
    expect(
      parseRecoveryUrlError('', '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'),
    ).toContain('expired')

    expect(
      parseRecoveryUrlError('?error=access_denied&error_description=Invalid+token', ''),
    ).toContain('invalid')

    expect(parseRecoveryUrlError('', '')).toBeNull()
    expect(hasRecoveryUrlParams('', '#access_token=abc&type=recovery')).toBe(true)
    expect(hasRecoveryUrlParams('?type=signup', '')).toBe(false)
  })

  it('validates new credential strength and confirmation matching without requiring old PIN', () => {
    expect(validateNewCredential('', '').valid).toBe(false)
    expect(validateNewCredential('weak', 'weak').valid).toBe(false)
    expect(validateNewCredential('StrongPin!1', 'StrongPin!2').valid).toBe(false)
    expect(validateNewCredential('StrongPin!1', 'StrongPin!1')).toEqual({ valid: true, errors: {} })
    expect(getCredentialStrength('StrongPin!1').score).toBe(5)
  })
})

describe('ResetPasswordPage and normal SecuritySettings isolation', () => {
  it('renders ResetPasswordPage cleanly without crashing and preserves Current Password in normal SecuritySettings', () => {
    const resetHtml = renderToString(
      <MemoryRouter initialEntries={['/reset-password']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    )
    expect(resetHtml).toContain('Verifying recovery link')
    expect(resetHtml).not.toContain('Current Password')
    expect(resetHtml).not.toContain('Old PIN')

    const settingsHtml = renderToString(<SecuritySettings />)
    expect(settingsHtml).toContain('Current Password')
    expect(settingsHtml).toContain('New Password')
    expect(settingsHtml).toContain('Confirm New Password')
  })
})
