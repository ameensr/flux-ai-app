import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { renderToString } from 'react-dom/server'

let mockIsDark = false

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({
    theme: mockIsDark ? 'dark' : 'light',
    isDark: mockIsDark,
    toggleTheme: () => { },
    setTheme: () => { },
    themeInfo: { id: mockIsDark ? 'dark' : 'light', name: mockIsDark ? 'Dark' : 'Light' },
  }),
}))

import { AuthPage } from '../AuthPage'
import { DEFAULT_MESSAGES_CONFIG, INTERACTIVE_RESPONSES, pickMessage, shouldShowMessage } from '@/components/LazyPanda/pandaMessages'

describe('Redesigned AuthPage', () => {
  it('picks a Lazy Panda interactive question by default on login', () => {
    expect(DEFAULT_MESSAGES_CONFIG.frequency).toBe('every_login')
    expect(shouldShowMessage(DEFAULT_MESSAGES_CONFIG.frequency)).toBe(true)
    const msg = pickMessage(DEFAULT_MESSAGES_CONFIG)
    expect(msg).not.toBeNull()
    expect(INTERACTIVE_RESPONSES[msg!.category]?.options.length).toBeGreaterThan(0)
  })
  it('renders login form, centralized /LOGO/logo.svg, and Lazy Panda in both Light and Dark themes', () => {
    for (const isDark of [false, true]) {
      mockIsDark = isDark
      const html = renderToString(
        <MemoryRouter initialEntries={['/login']}>
          <AuthPage />
        </MemoryRouter>
      )
      expect(html).toContain('Welcome back')
      expect(html).toContain('Please enter your details.')
      expect(html).toContain('src="/LOGO/logo.svg"')
      expect(html).toContain('placeholder="Email"')
      expect(html).toContain('placeholder="Password"')
      expect(html).toContain('Remember for 30 days')
      expect(html).toContain('Forgot password?')
      expect(html).toContain('Sign In')
      expect(html).toContain('Lazy Panda')
      expect(html).toContain('Daily Thought')
      expect(html).toContain('viewBox="0 0 160 160"')
    }
  })

  it('renders signup mode cleanly with Create Account action', () => {
    mockIsDark = false
    const html = renderToString(
      <MemoryRouter initialEntries={['/signup']}>
        <AuthPage />
      </MemoryRouter>
    )
    expect(html).toContain('Create account')
    expect(html).toContain('Create Account')
    expect(html).toContain('src="/LOGO/logo.svg"')
    expect(html).toContain('viewBox="0 0 160 160"')
  })
})
