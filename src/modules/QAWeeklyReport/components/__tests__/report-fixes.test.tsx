import { describe, it, expect, vi, beforeEach } from 'vitest'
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

const { mockCustomRows } = vi.hoisted(() => ({
  mockCustomRows: [] as Array<{ row_id: string; column_id: string; value: unknown }>,
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: mockCustomRows, error: null }),
        }),
      }),
    }),
  },
}))

import { canModifySavedReport, findMatchingWeekReport, type SavedReport } from '../../types'
import { applySupportMapping, applyReleaseMapping, buildDefaultMapping } from '../../dupImportMapping'
import { DashboardWidgets, PieChart } from '../Widgets'
import { useQAReportStore } from '../../store'

describe('QA Report bug fixes', () => {
  beforeEach(() => {
    mockCustomRows.length = 0
  })

  it('renders PieChart and DashboardWidgets safely when total === 0 and when total > 0 (hooks order invariant)', () => {
    const emptySlices = [
      { label: 'Reported', value: 0, color: 'bg-[#C85A5A]', hex: '#C85A5A' },
      { label: 'Closed', value: 0, color: 'bg-[#2F7A5D]', hex: '#2F7A5D' },
    ]
    const zeroHtml = renderToString(<PieChart slices={emptySlices} />)
    expect(zeroHtml).toContain('<circle')

    const activeSlices = [
      { label: 'Reported', value: 5, color: 'bg-[#C85A5A]', hex: '#C85A5A' },
      { label: 'Closed', value: 3, color: 'bg-[#2F7A5D]', hex: '#2F7A5D' },
    ]
    const activeHtml = renderToString(<PieChart slices={activeSlices} />).replace(/<!-- -->/g, '')
    expect(activeHtml).toContain('>8<')
    expect(activeHtml).toContain('Total')

    const widgetsHtml = renderToString(
      <MemoryRouter>
        <DashboardWidgets />
      </MemoryRouter>,
    )
    expect(widgetsHtml).toContain('Weekly Metrics')
  })

  it('scopes findMatchingWeekReport update eligibility to prevent weekly_reports RLS 42501 conflicts', () => {
    const teammateReport: SavedReport = {
      id: 'rep-team',
      userId: 'teammate-1',
      name: 'Week 52 QA',
      week: '2026-12-21 – 2026-12-27',
      project: 'Atlas',
      projectId: 'proj-1',
      generatedDate: '2026-12-27T12:00:00Z',
      createdBy: 'Teammate',
      markdown: '# Report',
      form: { ...useQAReportStore.getState().form, projectId: 'proj-1', weekStart: '2026-12-21', weekEnd: '2026-12-27' },
      status: 'Final',
    }
    const ownReport: SavedReport = {
      ...teammateReport,
      id: 'rep-own',
      userId: 'user-me',
      generatedDate: '2026-12-26T12:00:00Z',
    }

    // Standard member cannot update teammate's report — skips it and falls back to their own
    expect(canModifySavedReport(teammateReport, 'user-me', 'user')).toBe(false)
    expect(findMatchingWeekReport([teammateReport], 'proj-1', '2026-12-21', '2026-12-27', { userId: 'user-me', role: 'user' })).toBeUndefined()
    expect(findMatchingWeekReport([teammateReport, ownReport], 'proj-1', '2026-12-21', '2026-12-27', { userId: 'user-me', role: 'user' })?.id).toBe('rep-own')

    // Manager / QA Lead can update shared project team report
    expect(canModifySavedReport(teammateReport, 'user-lead', 'qa_lead')).toBe(true)
    expect(findMatchingWeekReport([teammateReport, ownReport], 'proj-1', '2026-12-21', '2026-12-27', { userId: 'user-lead', role: 'qa_lead' })?.id).toBe('rep-team')
  })

  it('prefers live custom_field_values over stale row fields for project-cloned non-system QA columns during import', async () => {
    const columns = [
      {
        id: 'col-id-1',
        project_id: 'proj-1',
        table_key: 'support' as const,
        internal_key: 'support_id',
        display_name: 'SUPPORT ID',
        column_type: 'short_text' as const,
        is_required: false,
        is_visible: true,
        is_system: false,
        display_order: 1,
      },
      {
        id: 'col-qa-1',
        project_id: 'proj-1',
        table_key: 'support' as const,
        internal_key: 'qa',
        display_name: 'QA',
        column_type: 'dropdown' as const,
        is_required: false,
        is_visible: true,
        is_system: false,
        dropdown_options: [{ id: 'o1', label: 'AMEEN S.', sort_order: 1 }, { id: 'o2', label: 'NEW TESTER', sort_order: 2 }],
        display_order: 2,
      },
    ]

    mockCustomRows.push(
      { row_id: 'row-1', column_id: 'col-id-1', value: 'SUP-901' },
      { row_id: 'row-1', column_id: 'col-qa-1', value: 'NEW TESTER' },
    )

    const entries = buildDefaultMapping(columns, 'support')
    const mapping = Object.fromEntries(entries.map(e => [e.dupColumnId, e]))

    const { items: supportItems } = await applySupportMapping(
      [{ id: 'row-1', support_id: 'SUP-901', qa: 'OLD STALE NAME', description: 'Webhook fix' } as any],
      columns,
      mapping,
    )
    expect(supportItems[0].assignedQA).toBe('NEW TESTER')

    const releaseColumns = columns.map(c => ({ ...c, table_key: 'release' as const, internal_key: c.internal_key === 'support_id' ? 'task_id' : c.internal_key }))
    const relMapping = Object.fromEntries(buildDefaultMapping(releaseColumns, 'release').map(e => [e.dupColumnId, e]))
    const { items: releaseItems } = await applyReleaseMapping(
      [{ id: 'row-1', task_id: 'REL-101', qa: '', description: 'Passkey auth' } as any],
      releaseColumns,
      relMapping,
    )
    expect(releaseItems[0].assignee).toBe('NEW TESTER')
  })
})
