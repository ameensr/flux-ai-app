import React from 'react'
import { motion } from 'framer-motion'
import { Clock, FileSpreadsheet, Calendar, Coffee, CheckCircle, AlertCircle, Plus, History, Download, Settings, Lock } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from '../store'

const KPICard = ({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className="rounded-xl p-4"
    style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
  >
    <div className="flex items-center justify-between mb-2">
      <span className="text-[10px] uppercase font-bold tracking-wider" style={{ color: 'var(--text-muted)' }}>{label}</span>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${color}20` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
    </div>
    <span className="font-clash text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{value}</span>
  </motion.div>
)

interface Props {
  onGenerate: () => void
  onViewHistory: () => void
  canCreate?: boolean
  canViewHistory?: boolean
}

export function TimesheetDashboard({ onGenerate, onViewHistory, canCreate = true, canViewHistory = true }: Props) {
  const { processingResult, drafts } = useTimesheetStore()
  const summary = processingResult?.summary

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard icon={Clock} label="Working Hours" value={summary?.actualWorkingHours?.toFixed(1) || '0'} color="#6366f1" />
        <KPICard icon={FileSpreadsheet} label="Task Entries" value={summary?.totalTaskEntries || 0} color="#10b981" />
        <KPICard icon={Calendar} label="Working Days" value={summary?.workingDays || 0} color="#f59e0b" />
        <KPICard icon={Coffee} label="Leave Days" value={summary?.leaveDays || 0} color="#ef4444" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Quick Actions</h3>
          <div className="space-y-2">
            <button
              onClick={onGenerate}
              disabled={!canCreate}
              className="w-full flex items-center gap-3 p-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: canCreate ? 'var(--accent)' : 'var(--hover)', color: canCreate ? 'var(--accent-fg)' : 'var(--text-muted)' }}
            >
              {canCreate ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span className="font-medium text-sm">Generate New Timesheet</span>
            </button>
            <button
              onClick={onViewHistory}
              disabled={!canViewHistory}
              className="w-full flex items-center gap-3 p-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
            >
              {canViewHistory ? <History className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span className="font-medium text-sm">View History</span>
            </button>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Recent Drafts</h3>
          {drafts.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No drafts yet</p>
          ) : (
            <div className="space-y-2">
              {drafts.slice(0, 3).map(draft => (
                <div key={draft.id} className="flex items-center justify-between p-2 rounded-lg" style={{ background: 'var(--hover)' }}>
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{draft.month + 1}/{draft.year}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>{draft.status}</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  )
}
