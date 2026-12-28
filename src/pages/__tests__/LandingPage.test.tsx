import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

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

import { LandingPage } from '../LandingPage'
import { DottedHorizonGlobe } from '@/components/landing/DottedHorizonGlobe'

describe('LandingPage minimal 1-page design', () => {
  it('renders the centered editorial hero, dual CTAs, logo, and DottedHorizonGlobe in Light and Dark themes', () => {
    for (const isDark of [false, true]) {
      mockIsDark = isDark
      const html = renderToString(
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>,
      )

      expect(html).toContain('The intelligence behind')
      expect(html).toContain('QA engineering')
      expect(html).toContain('Get Started')
      expect(html).toContain('Explore workspace')
      expect(html).toContain('Qub.ai')
      expect(html).toContain('/LOGO/logo.svg')
      expect(html).toContain('<canvas')
      expect(html).not.toContain('text-white')
    }
  })

  it('renders DottedHorizonGlobe cleanly without crashing when canvas context is unavailable', () => {
    mockIsDark = false
    const html = renderToString(<DottedHorizonGlobe className="h-[240px]" />)
    expect(html).toContain('<canvas')
  })
})
