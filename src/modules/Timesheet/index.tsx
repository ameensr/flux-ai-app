import React, { useState, useMemo, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Clock, LayoutDashboard, Plus, History, FileSpreadsheet, Settings, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from './store'
import { usePermissions } from '@/hooks/usePermissions'
import { TimesheetDashboard, GenerationWorkflow, TimesheetHistory, TimesheetSettings, TimesheetTemplates } from './components'

type TabId = 'overview' | 'generate' | 'history' | 'templates' | 'settings'

interface TabConfig {
  id: TabId
  label: string
  icon: React.ElementType
  permissionKey?: string // Permission required to see this tab
}

const ALL_TABS: TabConfig[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'generate', label: 'Generate Timesheet', icon: Plus, permissionKey: 'can_create' },
  { id: 'history', label: 'History', icon: History, permissionKey: 'can_view_history' },
  { id: 'templates', label: 'Templates', icon: FileSpreadsheet, permissionKey: 'can_manage_templates' },
  { id: 'settings', label: 'Settings', icon: Settings, permissionKey: 'can_configure' },
]

export function Timesheet() {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const { reset, loadDraftsFromDb } = useTimesheetStore()
  const { can } = usePermissions()

  // Load drafts from database on mount
  useEffect(() => {
    loadDraftsFromDb()
  }, [loadDraftsFromDb])

  // Filter tabs based on permissions
  const visibleTabs = useMemo(() => {
    return ALL_TABS.filter(tab => {
      if (!tab.permissionKey) return true // No permission required
      return can('timesheet', tab.permissionKey)
    })
  }, [can])

  // Permission helpers for components
  const permissions = useMemo(() => ({
    canCreate: can('timesheet', 'can_create'),
    canEdit: can('timesheet', 'can_edit'),
    canDelete: can('timesheet', 'can_delete'),
    canExport: can('timesheet', 'can_export'),
    canViewHistory: can('timesheet', 'can_view_history'),
    canConfigure: can('timesheet', 'can_configure'),
    canManageTemplates: can('timesheet', 'can_manage_templates'),
  }), [can])

  const handleGenerate = () => {
    if (!permissions.canCreate) return
    reset()
    setActiveTab('generate')
  }

  const handleViewHistory = () => {
    if (!permissions.canViewHistory) return
    setActiveTab('history')
  }

  // Ensure active tab is valid (user might lose permission)
  const effectiveTab = visibleTabs.find(t => t.id === activeTab) ? activeTab : 'overview'

  const renderContent = () => {
    switch (effectiveTab) {
      case 'overview':
        return (
          <TimesheetDashboard
            onGenerate={handleGenerate}
            onViewHistory={handleViewHistory}
            canCreate={permissions.canCreate}
            canViewHistory={permissions.canViewHistory}
          />
        )
      case 'generate':
        return permissions.canCreate ? (
          <GenerationWorkflow
            canEdit={permissions.canEdit}
            canExport={permissions.canExport}
            canDelete={permissions.canDelete}
          />
        ) : (
          <PermissionDenied message="You don't have permission to generate timesheets." />
        )
      case 'history':
        return permissions.canViewHistory ? (
          <TimesheetHistory
            onLoadDraft={() => setActiveTab('generate')}
            canEdit={permissions.canEdit}
            canDelete={permissions.canDelete}
          />
        ) : (
          <PermissionDenied message="You don't have permission to view timesheet history." />
        )
      case 'templates':
        return permissions.canManageTemplates ? (
          <TimesheetTemplates />
        ) : (
          <PermissionDenied message="You don't have permission to manage templates." />
        )
      case 'settings':
        return permissions.canConfigure ? (
          <TimesheetSettings canDelete={permissions.canDelete} />
        ) : (
          <PermissionDenied message="You don't have permission to configure settings." />
        )
      default:
        return null
    }
  }

  return (
    <div className="relative py-6 sm:py-10 max-w-6xl mx-auto">
      {/* Background effects */}
      <div className="pointer-events-none absolute -top-24 -left-16 w-80 h-80 rounded-full blur-[90px] opacity-25" style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.55) 0%, transparent 70%)' }} />
      <div className="pointer-events-none absolute top-40 -right-10 w-72 h-72 rounded-full blur-[90px] opacity-20" style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.4) 0%, transparent 70%)' }} />

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.16em] mb-3" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)', border: '1px solid color-mix(in srgb, var(--accent) 28%, transparent)' }}>
              Automation
            </div>
            <h1 className="font-clash font-black text-3xl sm:text-4xl tracking-tight flex items-center gap-2.5" style={{ color: 'var(--text-primary)' }}>
              <Clock className="w-8 h-8" style={{ color: 'var(--accent)' }} />
              Timesheet
            </h1>
            <p className="text-sm mt-1.5 max-w-xl" style={{ color: 'var(--text-secondary)' }}>
              Automatically generate monthly timesheets from your work logs with intelligent task mapping and meeting hour consolidation.
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 mb-6 overflow-x-auto pb-2 scrollbar-none">
          {visibleTabs.map(tab => {
            const Icon = tab.icon
            const isActive = effectiveTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all shrink-0',
                  isActive ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Content */}
        <motion.div
          key={effectiveTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {renderContent()}
        </motion.div>
      </div>
    </div>
  )
}

function PermissionDenied({ message }: { message: string }) {
  return (
    <GlassCard className="p-8">
      <div className="flex flex-col items-center justify-center text-center py-8">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: 'rgba(239,68,68,0.1)' }}>
          <Lock className="w-7 h-7 text-red-400" />
        </div>
        <h3 className="font-semibold text-lg mb-2" style={{ color: 'var(--text-primary)' }}>Access Restricted</h3>
        <p className="text-sm max-w-md" style={{ color: 'var(--text-muted)' }}>{message}</p>
        <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>
          Contact your administrator to request access.
        </p>
      </div>
    </GlassCard>
  )
}

export default Timesheet
