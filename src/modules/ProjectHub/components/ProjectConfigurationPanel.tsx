// src/modules/ProjectHub/components/ProjectConfigurationPanel.tsx
// Per-project Configuration section inside /project-hub/:projectId
// Respects module RBAC and project-level ownership/lead roles.

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Sliders, MonitorPlay, Lock, Loader2, CheckCircle2, ShieldAlert } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { usePermissions } from '@/hooks/usePermissions'
import { useAppStore } from '@/store/useAppStore'
import { useToast } from '@/hooks/use-toast'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'
import type { Project, ProjectWithMembers } from '../types'
import {
  resolveBoardroomAnimationEnabled,
  updateProjectBoardroomConfig,
  cacheProjectBoardroomConfig,
} from '../projectConfig'

interface ProjectConfigurationPanelProps {
  project: ProjectWithMembers
  onProjectUpdated: (updated: Project) => void
}

/** Determine whether the current user is permitted to modify this project's configuration. */
export function canModifyProjectConfiguration(params: {
  role?: string | null
  userId?: string | null
  members?: ProjectWithMembers['members']
  hasRbacPermission: boolean
}): boolean {
  const { role, userId, members = [], hasRbacPermission } = params
  if (!hasRbacPermission) return false

  if (role && ['super_admin', 'admin'].includes(role)) {
    return true
  }

  if (userId) {
    const membership = members.find(m => m.user_id === userId)
    if (membership?.project_role === 'owner' || membership?.project_role === 'lead') {
      return true
    }
  }

  return false
}

export function ProjectConfigurationPanel({
  project,
  onProjectUpdated,
}: ProjectConfigurationPanelProps) {
  const { toast } = useToast()
  const { can } = usePermissions()
  const { user, profile, role } = useAppStore()
  const { isDark } = useTheme()

  const persistedEnabled = resolveBoardroomAnimationEnabled(project)
  const [enabled, setEnabled] = useState<boolean>(persistedEnabled)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const next = resolveBoardroomAnimationEnabled(project)
    setEnabled(next)
    cacheProjectBoardroomConfig(project.id, project.name, next)
  }, [project])

  const hasRbacConfigPerm =
    can('project-hub', 'can_edit') || can('project-hub', 'can_manage_dropdown_config')

  const canModify = canModifyProjectConfiguration({
    role: role || profile?.role,
    userId: user?.id,
    members: project.members,
    hasRbacPermission: hasRbacConfigPerm,
  })

  const handleToggle = async () => {
    if (!canModify || saving) return

    const previousValue = enabled
    const nextValue = !previousValue
    setEnabled(nextValue)
    setSaving(true)

    try {
      const updated = await updateProjectBoardroomConfig(
        project.id,
        nextValue,
        project.metadata,
      )
      onProjectUpdated(updated)
      toast({
        variant: 'success',
        title: 'Configuration Saved',
        description: `Boardroom Animation ${nextValue ? 'enabled' : 'disabled'} for ${project.name}.`,
      })
    } catch (error: unknown) {
      setEnabled(previousValue)
      cacheProjectBoardroomConfig(project.id, project.name, previousValue)
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description:
          error instanceof Error ? error.message : 'Unable to save project configuration.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <GlassCard hoverEffect={false} className="p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-border/70">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{
              background: isDark ? 'rgba(120, 152, 186, 0.14)' : 'rgba(20, 43, 74, 0.08)',
              border: '1px solid var(--border)',
              color: 'var(--accent)',
            }}
          >
            <Sliders className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Configuration
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Project-specific presentation and experience settings.
            </p>
          </div>
        </div>

        <div
          className={cn(
            'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border',
          )}
          style={{
            background: canModify ? 'var(--surface-secondary)' : 'rgba(123, 132, 146, 0.10)',
            borderColor: 'var(--border)',
            color: canModify ? 'var(--text-secondary)' : 'var(--text-muted)',
          }}
        >
          {canModify ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Configurable</span>
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5" />
              <span>Read-Only</span>
            </>
          )}
        </div>
      </div>

      {/* Boardroom Animation Setting Row */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-[20px] border transition-colors"
        style={{
          background: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 transition-colors border"
            style={{
              background: enabled
                ? isDark
                  ? 'rgba(120, 152, 186, 0.18)'
                  : 'rgba(20, 43, 74, 0.09)'
                : 'var(--surface-secondary)',
              borderColor: enabled ? 'rgba(120, 152, 186, 0.35)' : 'var(--border)',
              color: enabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <MonitorPlay className="w-4.5 h-4.5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Boardroom Animation
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border"
                style={{
                  background: enabled
                    ? isDark
                      ? 'rgba(78, 173, 135, 0.14)'
                      : 'rgba(47, 122, 93, 0.10)'
                    : 'rgba(123, 132, 146, 0.12)',
                  borderColor: enabled
                    ? isDark
                      ? 'rgba(78, 173, 135, 0.32)'
                      : 'rgba(47, 122, 93, 0.25)'
                    : 'rgba(123, 132, 146, 0.25)',
                  color: enabled ? (isDark ? '#4EAD87' : '#2F7A5D') : 'var(--text-muted)',
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: enabled ? (isDark ? '#4EAD87' : '#2F7A5D') : '#7B8492',
                  }}
                />
                {enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Enable or disable the animated Boardroom presentation experience for this project.
            </p>
          </div>
        </div>

        {/* Toggle Switch + Status Label */}
        <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
          {saving && (
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent)' }} />
          )}

          <span
            className="text-xs font-bold tabular-nums w-7 text-right"
            style={{ color: enabled ? 'var(--text-primary)' : 'var(--text-muted)' }}
          >
            {enabled ? 'ON' : 'OFF'}
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Boardroom Animation"
            disabled={!canModify || saving}
            onClick={handleToggle}
            title={
              canModify
                ? enabled
                  ? 'Disable Boardroom Animation for this project'
                  : 'Enable Boardroom Animation for this project'
                : 'You do not have permission to modify project configuration'
            }
            className={cn(
              'relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] focus-visible:ring-offset-2',
              canModify && !saving ? 'cursor-pointer' : 'cursor-not-allowed opacity-60',
            )}
            style={{
              backgroundColor: enabled
                ? isDark
                  ? '#7898BA'
                  : '#142B4A'
                : isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : '#CBD5E1',
              borderColor: enabled
                ? isDark
                  ? '#90AFCE'
                  : '#142B4A'
                : 'var(--border)',
            }}
          >
            <motion.span
              layout
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              className="pointer-events-none block h-5.5 w-5.5 rounded-full shadow-sm"
              style={{
                backgroundColor: enabled && isDark ? '#09111C' : '#FFFFFF',
                marginLeft: enabled ? 'auto' : 0,
              }}
            />
          </button>
        </div>
      </div>

      {!canModify && (
        <div
          className="mt-3 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs border"
          style={{
            background: 'var(--surface-secondary)',
            borderColor: 'var(--border)',
            color: 'var(--text-muted)',
          }}
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>
            You have view access to this setting. Only project owners, leads, managers, or admins with configuration permissions can change it.
          </span>
        </div>
      )}
    </GlassCard>
  )
}
