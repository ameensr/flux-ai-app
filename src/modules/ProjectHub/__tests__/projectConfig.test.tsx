import { describe, it, expect, beforeEach, vi } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import {
  resolveBoardroomAnimationEnabled,
  cacheProjectBoardroomConfig,
  clearBoardroomConfigCache,
  getCachedBoardroomAnimationEnabled,
} from '../projectConfig'
import {
  ProjectConfigurationPanel,
  canModifyProjectConfiguration,
} from '../components/ProjectConfigurationPanel'
import { DashboardLaunchOverlay } from '@/modules/QAWeeklyReport/components/DashboardLaunchOverlay'
import type { ProjectWithMembers } from '../types'

const makeProject = (overrides: Partial<ProjectWithMembers> = {}): ProjectWithMembers => ({
  id: 'proj-1',
  name: 'Alpha Project',
  description: null,
  project_code: 'ALP',
  status: 'active',
  start_date: null,
  target_end_date: null,
  actual_end_date: null,
  tags: [],
  metadata: {},
  created_by: 'user-owner',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  members: [
    {
      id: 'mem-1',
      project_id: 'proj-1',
      user_id: 'user-owner',
      project_role: 'owner',
      assigned_at: '2026-01-01T00:00:00Z',
      assigned_by: null,
      profile: { id: 'user-owner', email: 'owner@duvips.com', full_name: 'Owner User', role: 'qa_engineer', avatar_url: null },
    },
    {
      id: 'mem-2',
      project_id: 'proj-1',
      user_id: 'user-viewer',
      project_role: 'viewer',
      assigned_at: '2026-01-01T00:00:00Z',
      assigned_by: null,
      profile: { id: 'user-viewer', email: 'viewer@duvips.com', full_name: 'Viewer User', role: 'qa_engineer', avatar_url: null },
    },
  ],
  ...overrides,
})

describe('Project Boardroom Animation Configuration', () => {
  beforeEach(() => {
    clearBoardroomConfigCache()
  })

  it('defaults Boardroom Animation to true for existing projects without explicit config', () => {
    expect(resolveBoardroomAnimationEnabled(undefined)).toBe(true)
    expect(resolveBoardroomAnimationEnabled(null)).toBe(true)
    expect(resolveBoardroomAnimationEnabled({ metadata: {} })).toBe(true)
    expect(resolveBoardroomAnimationEnabled({ metadata: { boardroom_animation_enabled: true } })).toBe(true)
    expect(resolveBoardroomAnimationEnabled({ metadata: { boardroom_animation_enabled: false } })).toBe(false)
  })

  it('stores and retrieves configuration independently per project', () => {
    cacheProjectBoardroomConfig('proj-a', 'Alpha', false)
    cacheProjectBoardroomConfig('proj-b', 'Beta', true)

    expect(getCachedBoardroomAnimationEnabled({ projectId: 'proj-a' })).toBe(false)
    expect(getCachedBoardroomAnimationEnabled({ projectId: 'proj-b' })).toBe(true)
    expect(getCachedBoardroomAnimationEnabled({ projectName: 'alpha' })).toBe(false)
    expect(getCachedBoardroomAnimationEnabled({ projectName: 'beta' })).toBe(true)
  })

  it('enforces RBAC and project-level ownership permissions for modifying configuration', () => {
    const project = makeProject()

    expect(
      canModifyProjectConfiguration({
        role: 'admin',
        userId: 'other-user',
        members: project.members,
        hasRbacPermission: true,
      }),
    ).toBe(true)

    expect(
      canModifyProjectConfiguration({
        role: 'qa_engineer',
        userId: 'user-owner',
        members: project.members,
        hasRbacPermission: true,
      }),
    ).toBe(true)

    expect(
      canModifyProjectConfiguration({
        role: 'qa_engineer',
        userId: 'user-viewer',
        members: project.members,
        hasRbacPermission: true,
      }),
    ).toBe(false)

    expect(
      canModifyProjectConfiguration({
        role: 'qa_engineer',
        userId: 'user-owner',
        members: project.members,
        hasRbacPermission: false,
      }),
    ).toBe(false)
  })

  it('renders ProjectConfigurationPanel with Boardroom Animation status and description', () => {
    const enabledHtml = renderToString(
      <ProjectConfigurationPanel
        project={makeProject({ metadata: { boardroom_animation_enabled: true } })}
        onProjectUpdated={vi.fn()}
      />,
    )
    expect(enabledHtml).toContain('Configuration')
    expect(enabledHtml).toContain('Boardroom Animation')
    expect(enabledHtml).toContain('Enable or disable the animated Boardroom presentation experience for this project.')
    expect(enabledHtml).toContain('Enabled')
    expect(enabledHtml).toContain('Read-Only')

    const disabledHtml = renderToString(
      <ProjectConfigurationPanel
        project={makeProject({ metadata: { boardroom_animation_enabled: false } })}
        onProjectUpdated={vi.fn()}
      />,
    )
    expect(disabledHtml).toContain('Disabled')
    expect(disabledHtml).toContain('OFF')
  })

  it('does not initialize or render Boardroom when disabled for the active project, while rendering when enabled', () => {
    cacheProjectBoardroomConfig('proj-off', 'Disabled Project', false)
    cacheProjectBoardroomConfig('proj-on', 'Enabled Project', true)

    const offHtml = renderToString(
      <DashboardLaunchOverlay
        open={true}
        projectId="proj-off"
        projectName="Disabled Project"
        onComplete={vi.fn()}
      >
        <div>Report Body Visible</div>
      </DashboardLaunchOverlay>,
    )
    expect(offHtml).toContain('Report Body Visible')
    expect(offHtml).not.toContain('Continue to report')
    expect(offHtml).not.toContain('Interactive boardroom preview')

    const onHtml = renderToString(
      <DashboardLaunchOverlay
        open={true}
        projectId="proj-on"
        projectName="Enabled Project"
        onComplete={vi.fn()}
      >
        <div>Report Body Visible</div>
      </DashboardLaunchOverlay>,
    )
    expect(onHtml).toContain('Interactive boardroom preview')
    expect(onHtml).toContain('Continue to report')

    const pendingHtml = renderToString(
      <DashboardLaunchOverlay
        open={true}
        projectId="proj-on"
        projectConfigPending={true}
        projectName="Enabled Project"
        onComplete={vi.fn()}
      >
        <div>Report Body Visible</div>
      </DashboardLaunchOverlay>,
    )
    expect(pendingHtml).toContain('Report Body Visible')
    expect(pendingHtml).not.toContain('Interactive boardroom preview')
  })
})
