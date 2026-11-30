import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, LayoutDashboard, Plus, History, FileSpreadsheet, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from './store'
import { TimesheetDashboard, GenerationWorkflow } from './components'

type TabId = 'overview' | 'generate' | 'history' | 'templates' | 'settings'

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'generate', label: 'Generate Timesheet', icon: Plus },
  { id: 'history', label: 'History', icon: History },
  { id: 'templates', label: 'Templates', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Timesheet() {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const { reset } = useTimesheetStore()

  const handleGenerate = () => {
    reset()
    setActiveTab('generate')
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <TimesheetDashboard onGenerate={handleGenerate} onViewHistory={() => setActiveTab('history')} />
      case 'generate':
        return <GenerationWorkflow />
      case 'history':
        return (
          <GlassCard className="p-6">
            <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Timesheet History</h3>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Your previously generated timesheets will appear here.</p>
          </GlassCard>
        )
      case 'templates':
        return (
          <GlassCard className="p-6">
            <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Templates & References</h3>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Manage your timesheet templates and approved references.</p>
          </GlassCard>
        )
      case 'settings':
        return (
          <GlassCard className="p-6">
            <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Processing Rules & Settings</h3>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Configure column mappings, meeting merge rules, and other processing options.</p>
          </GlassCard>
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
          {TABS.map(tab => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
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
          key={activeTab}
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

export default Timesheet
