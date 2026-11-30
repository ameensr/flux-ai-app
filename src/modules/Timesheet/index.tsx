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
        {/* Compact Header with Tabs */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Clock className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            <h1 className="font-semibold text-xl" style={{ color: 'var(--text-primary)' }}>Timesheet</h1>
          </div>
          
          <div className="flex items-center gap-1">
            {visibleTabs.map(tab => {
              const Icon = tab.icon
              const isActive = effectiveTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
                    isActive ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--hover)]'
                  )}
                >
                  <Icon className="w-4 h-4" />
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
