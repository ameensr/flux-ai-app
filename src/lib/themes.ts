// src/lib/themes.ts
// Qaly AI Engine — Creative Cinematic Fintech two-mode design system: dark & light.
// /report-preview has its own isolated Soft Modern Fintech theme system — untouched.

export type ThemeId = 'dark' | 'light'

export interface ThemeTokens {
  '--bg': string
  '--surface': string
  '--surface-secondary': string
  '--surface-elevated': string
  '--text-primary': string
  '--text-secondary': string
  '--text-muted': string
  '--accent': string
  '--accent-fg': string
  '--accent-hover': string
  '--accent-navy': string
  '--accent-blue': string
  '--border': string
  '--divider': string
  '--card-bg': string
  '--sidebar-bg': string
  '--nav-bg': string
  '--input-bg': string
  '--modal-bg': string
  '--overlay': string
  '--hover': string
  '--chart-grid': string
  '--chart-text': string
  '--chart-tooltip-bg': string
  '--shadow': string
  '--shadow-sm': string
  '--radius': string
  '--glass-border': string
  '--glass-highlight': string
  '--glass-glow': string
  '--chart-colors': string
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  dark: {
    '--bg': '#090F18',
    '--surface': '#101A28',
    '--surface-secondary': '#152234',
    '--surface-elevated': '#19293F',
    '--text-primary': '#F1F5F9',
    '--text-secondary': '#9CB0C9',
    '--text-muted': '#6E819B',
    '--accent': '#7898BA',
    '--accent-fg': '#09111C',
    '--accent-hover': '#90AFCE',
    '--accent-navy': '#142B4A',
    '--accent-blue': '#7898BA',
    '--border': 'rgba(120, 152, 186, 0.14)',
    '--divider': 'rgba(120, 152, 186, 0.09)',
    '--card-bg': 'rgba(16, 26, 40, 0.78)',
    '--sidebar-bg': 'rgba(11, 18, 29, 0.86)',
    '--nav-bg': 'rgba(9, 15, 24, 0.84)',
    '--input-bg': 'rgba(255, 255, 255, 0.05)',
    '--modal-bg': '#101A28',
    '--overlay': 'rgba(4, 9, 17, 0.72)',
    '--hover': 'rgba(120, 152, 186, 0.1)',
    '--chart-grid': 'rgba(120, 152, 186, 0.1)',
    '--chart-text': '#6E819B',
    '--chart-tooltip-bg': '#152234',
    '--shadow': '0 24px 54px -12px rgba(0, 0, 0, 0.65), 0 0 24px rgba(120, 152, 186, 0.08)',
    '--shadow-sm': '0 6px 20px -4px rgba(0, 0, 0, 0.45), 0 1px 3px rgba(0, 0, 0, 0.3)',
    '--radius': '22px',
    '--glass-border': 'rgba(120, 152, 186, 0.16)',
    '--glass-highlight': 'rgba(255, 255, 255, 0.1)',
    '--glass-glow': 'rgba(120, 152, 186, 0.16)',
    '--chart-colors': '["#7898BA","#9EB8D4","#4EAD87","#DFAA52","#DC7373"]',
  },
  light: {
    '--bg': '#F2F5F8',
    '--surface': '#FFFFFF',
    '--surface-secondary': '#EAF0F6',
    '--surface-elevated': '#FFFFFF',
    '--text-primary': '#111827',
    '--text-secondary': '#5E6B7D',
    '--text-muted': '#7B8492',
    '--accent': '#142B4A',
    '--accent-fg': '#FFFFFF',
    '--accent-hover': '#0E1F36',
    '--accent-navy': '#142B4A',
    '--accent-blue': '#7898BA',
    '--border': '#E5EAF0',
    '--divider': '#EDF1F6',
    '--card-bg': 'rgba(255, 255, 255, 0.88)',
    '--sidebar-bg': 'rgba(255, 255, 255, 0.82)',
    '--nav-bg': 'rgba(242, 245, 248, 0.86)',
    '--input-bg': '#F7F9FC',
    '--modal-bg': '#FFFFFF',
    '--overlay': 'rgba(17, 24, 39, 0.36)',
    '--hover': 'rgba(20, 43, 74, 0.05)',
    '--chart-grid': 'rgba(20, 43, 74, 0.07)',
    '--chart-text': '#7B8492',
    '--chart-tooltip-bg': '#FFFFFF',
    '--shadow': '0 18px 44px -12px rgba(20, 43, 74, 0.09), 0 4px 12px rgba(20, 43, 74, 0.04)',
    '--shadow-sm': '0 4px 20px -2px rgba(20, 43, 74, 0.05), 0 1px 3px rgba(20, 43, 74, 0.03)',
    '--radius': '22px',
    '--glass-border': 'rgba(229, 234, 240, 0.92)',
    '--glass-highlight': 'rgba(255, 255, 255, 0.95)',
    '--glass-glow': 'rgba(120, 152, 186, 0.14)',
    '--chart-colors': '["#142B4A","#7898BA","#2F7A5D","#C68A32","#B84A4A"]',
  },
}

export const THEME_LABELS: Record<ThemeId, string> = {
  dark: 'Dark',
  light: 'Light',
}

export const STORAGE_KEY = 'qaly-theme'

export function applyTheme(id: ThemeId): void {
  const tokens = THEMES[id]
  const root = document.documentElement
  for (const [key, value] of Object.entries(tokens)) {
    root.style.setProperty(key, value)
  }
  root.classList.remove('theme-dark', 'theme-light', 'dark', 'light')
  root.classList.add(`theme-${id}`, id === 'light' ? 'light' : 'dark')
}

export function getChartColors(id: ThemeId): string[] {
  try { return JSON.parse(THEMES[id]['--chart-colors']) }
  catch { return ['#142B4A', '#7898BA', '#2F7A5D', '#C68A32', '#B84A4A'] }
}
