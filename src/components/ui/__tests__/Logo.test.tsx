import { describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToString } from 'react-dom/server'

let mockIsDark = true

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({
    theme: mockIsDark ? 'dark' : 'light',
    isDark: mockIsDark,
    setTheme: () => {},
    toggleTheme: () => {},
  }),
}))

import { Logo, LOGO_SRC, QalyIcon } from '../Logo'
import { QubeFullPageLoader, QubePageLoader, QubeSpinner } from '../QubeLoader'

describe('Centralized Logo component', () => {
  it('ships single-source SVG at public/LOGO/logo.svg', () => {
    const svgPath = resolve(process.cwd(), 'public/LOGO/logo.svg')
    expect(existsSync(svgPath)).toBe(true)
    const svg = readFileSync(svgPath, 'utf8')
    expect(svg).toContain('<svg')
    expect(LOGO_SRC).toBe('/LOGO/logo.svg')
  })

  it('renders /LOGO/logo.svg across small, medium, large, and legacy size aliases without color-distorting CSS filters', () => {
    for (const size of ['small', 'medium', 'large', 'sm', 'md', 'lg', 'xl'] as const) {
      const html = renderToString(<Logo size={size} animate={false} />)
      expect(html).toContain('src="/LOGO/logo.svg"')
      expect(html).toContain('object-contain')
      expect(html).toContain('bg-transparent')
      expect(html).not.toContain('invert')
      expect(html).not.toContain('filter:')
    }
  })

  it('supports collapsed sidebar and subtitle layouts plus QalyIcon wrapper', () => {
    const collapsedHtml = renderToString(<Logo size="small" collapsed animate={false} subtitle="Enterprise Platform" />)
    expect(collapsedHtml).toContain('src="/LOGO/logo.svg"')
    expect(collapsedHtml).not.toContain('>Enterprise Platform<')

    const expandedHtml = renderToString(<Logo size="medium" animate={false} subtitle="Enterprise Platform" />)
    expect(expandedHtml).toContain('src="/LOGO/logo.svg"')
    expect(expandedHtml).toContain('>Enterprise Platform<')

    const iconHtml = renderToString(<QalyIcon size={28} />)
    expect(iconHtml).toContain('src="/LOGO/logo.svg"')
  })

  it('renders a transparent luminous tint in dark mode without an opaque backing box unless surface is explicitly light', () => {
    mockIsDark = true
    const darkModeHtml = renderToString(
      <>
        <Logo size="medium" animate={false} />
        <QalyIcon size={28} />
      </>
    )
    expect(darkModeHtml).toContain('data-logo-tint="dark"')
    expect(darkModeHtml).not.toContain('data-logo-plate="dark"')
    expect(darkModeHtml).toContain('mask-image:url(/LOGO/logo.svg)')
    expect(darkModeHtml).toContain('bg-transparent')
    expect(darkModeHtml).not.toContain('invert')
    expect(darkModeHtml).not.toContain('filter:')

    const darkOnBrightSurfaceHtml = renderToString(
      <>
        <Logo size="medium" animate={false} dark />
        <QalyIcon size={28} dark />
      </>
    )
    expect(darkOnBrightSurfaceHtml).not.toContain('data-logo-tint="dark"')

    mockIsDark = false
    const lightModeHtml = renderToString(
      <>
        <Logo size="medium" animate={false} />
        <QalyIcon size={28} />
      </>
    )
    expect(lightModeHtml).not.toContain('data-logo-tint="dark"')
  })

  it('does not render Logo inside page, fullscreen, or micro loaders while loading', () => {
    const pageHtml = renderToString(<QubePageLoader text="Loading..." />)
    expect(pageHtml).not.toContain('src="/LOGO/logo.svg"')

    const fullHtml = renderToString(<QubeFullPageLoader text="Booting..." />)
    expect(fullHtml).not.toContain('src="/LOGO/logo.svg"')

    const microHtml = renderToString(<QubeSpinner />)
    expect(microHtml).not.toContain('src="/LOGO/logo.svg"')
  })
})
