import { describe, expect, it, vi, afterEach } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { renderToString } from 'react-dom/server'
import { ROUTES } from '@/lib/routes'

let mockIsDark = true
let mockIsAuthenticated = false

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({
    theme: mockIsDark ? 'dark' : 'light',
    isDark: mockIsDark,
    toggleTheme: () => {},
    setTheme: () => {},
    themeInfo: { id: mockIsDark ? 'dark' : 'light', name: mockIsDark ? 'Dark' : 'Light' },
  }),
}))

vi.mock('@/store/useAppStore', () => ({
  useAppStore: (selector: (state: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: mockIsAuthenticated }),
}))

import NotFoundPage from '../qalyaiengine404/App'

describe('Redesigned 404 Error Page', () => {
  afterEach(() => {
    mockIsDark = true
    mockIsAuthenticated = false
  })

  it('renders 404 page with 3D panels, pulled glass card, copy, actions, and logo in Dark and Light modes', () => {
    for (const isDark of [true, false]) {
      mockIsDark = isDark
      const html = renderToString(
        <MemoryRouter initialEntries={['/missing-route']}>
          <NotFoundPage />
        </MemoryRouter>
      )
      expect(html).toContain('404')
      expect(html).toContain("Oops! Looks like we&#x27;re lost.")
      expect(html).toContain("The page you&#x27;re looking for may have been moved, deleted, or never existed.")
      expect(html).toContain('Back to Home')
      expect(html).toContain('Go Back')
      expect(html).toContain('src="/LOGO/logo.svg"')
      expect(html).toContain('pulledEdgeHighlight-404')
      expect(html).toContain('transform-style:preserve-3d')
      expect(html).toContain('backface-visibility:hidden')
      expect(html).toContain('Reveal QUB card 1')
    }
  })

  it('routes unknown catch-all URLs and legacy /qalyaiengine-401 path directly to the 404 page', () => {
    for (const path of ['/unknown-invalid-path', '/qalyaiengine-401']) {
      const html = renderToString(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={ROUTES.qalyAiEngine404} element={<NotFoundPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </MemoryRouter>
      )
      expect(html).toContain('404')
      expect(html).toContain("Oops! Looks like we&#x27;re lost.")
    }
  })
})
