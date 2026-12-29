import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'light',
    isDark: false,
    toggleTheme: () => {},
    setTheme: () => {},
    themeInfo: { id: 'light', name: 'Light' },
  }),
}))

vi.mock('@/store/useAppStore', () => ({
  useAppStore: Object.assign(
    () => ({ role: 'super_admin', user: { id: 'u1' } }),
    { getState: () => ({ role: 'super_admin', user: { id: 'u1' } }) },
  ),
}))

vi.mock('@/lib/supabase', () => {
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    is: () => chain,
    in: () => chain,
    order: () => Promise.resolve({ data: [], error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  }
  return {
    supabase: {
      from: () => chain,
      channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
      removeChannel: () => {},
    },
  }
})

vi.mock('@/store/useMaintenanceStore', () => ({
  useMaintenanceStore: () => ({
    config: {
      enabled: false,
      maintenance_type: 'scheduled',
      reason: '',
      start_time: '',
      end_time: '',
      locked_roles: [],
      allowed_roles: ['super_admin'],
      show_countdown: false,
      support_email: 'support@qub.ai',
      custom_message: '',
    },
    loading: false,
    fetchConfig: () => Promise.resolve(),
    updateConfig: () => Promise.resolve(),
  }),
}))

import { EnterpriseAdmin } from '../EnterpriseAdmin'
import { AppConfigSettings } from '../EnterpriseAdmin/AppConfigSettings'

describe('EnterpriseAdmin consolidated App Configuration tabs', () => {
  it('omits standalone Maintenance Mode and Lazy Panda tabs while retaining App Configuration', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/admin/enterprise/audit']}>
        <EnterpriseAdmin />
      </MemoryRouter>,
    )

    expect(html).toContain('App Configuration')
    expect(html).toContain('User Management')
    expect(html).not.toContain('>Maintenance Mode<')
    expect(html).not.toContain('>Lazy Panda<')
  })

  it('retains both Maintenance Mode and Lazy Panda Mascot sections inside AppConfigSettings', () => {
    const html = renderToString(
      <MemoryRouter>
        <AppConfigSettings />
      </MemoryRouter>,
    )

    expect(html).toContain('Maintenance Mode')
    expect(html).toContain('Lazy Panda Mascot')
    expect(html).toContain('Messages &amp; Events')
  })
})
