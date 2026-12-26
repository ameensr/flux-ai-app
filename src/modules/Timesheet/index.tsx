import React, { useState, useMemo, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Clock, Plus, History, Settings, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from './store'
import { usePermissions } from '@/hooks/usePermissions'
import { GenerationWorkflow, TimesheetHistory, TimesheetSettings } from './components'

type TabId = 'generate' | 'history' | 'settings'

interface TabConfig {
  id: TabId
  label: string
  icon: React.ElementType
  permissionKey?: string
}

const ALL_TABS: TabConfig[] = [
  { id: 'generate', label: 'New', icon: Plus, permissionKey: 'can_create' },
  { id: 'history', label: 'History', icon: History, permissionKey: 'can_view_history' },
  { id: 'settings', label: 'Settings', icon: Settings, permissionKey: 'can_configure' },
]

export function Timesheet() {
  const [activeTab, setActiveTab] = useState<TabId>('generate')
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

  // Ensure active tab is valid
  const effectiveTab = visibleTabs.find(t => t.id === activeTab) ? activeTab : 'generate'

  const renderContent = () => {
    switch (effectiveTab) {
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
          <PermissionDenied message="You don't have permission to view history." />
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
    <div className="relative py-6 max-w-4xl mx-auto">
      <div className="relative z-10">
        {/* Compact NexoraPay Pill Header with Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center border border-border bg-surface shadow-xs">
              <Clock className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <h1 className="font-bold text-xl tracking-tight" style={{ color: 'var(--text-primary)' }}>Timesheet</h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Generate, review, and export timesheets</p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full bg-surface border border-border shadow-xs">
            {visibleTabs.map(tab => {
              const Icon = tab.icon
              const isActive = effectiveTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer',
                    isActive
                      ? 'bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Content */}
        <motion.div
          key={effectiveTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          {renderContent()}
        </motion.div>
      </div>
    </div>
  )
}

function PermissionDenied({ message }: { message: string }) {
  return (
    <GlassCard className="p-6">
      <div className="flex flex-col items-center text-center py-4">
        <Lock className="w-8 h-8 text-red-400 mb-3" />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{message}</p>
      </div>
    </GlassCard>
  )
}

export default Timesheet
