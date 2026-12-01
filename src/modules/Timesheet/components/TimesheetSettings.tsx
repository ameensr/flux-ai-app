import React, { useState } from 'react'
import { User, Trash2, Database, RefreshCw } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from '../store'
import { useToast } from '@/hooks/use-toast'

export function TimesheetSettings({ canDelete = true }: { canDelete?: boolean }) {
  const { toast } = useToast()
  const { employeeId, setEmployeeId, savedTaskIdMappings, drafts, clearDrafts, resetAllData } = useTimesheetStore()
  const [busyAction, setBusyAction] = useState<'drafts' | 'all' | null>(null)

  const handleClearMappings = () => {
    useTimesheetStore.setState({ savedTaskIdMappings: new Map() })
    toast({ title: 'Mappings Cleared', description: 'All saved Task ID mappings have been removed.' })
  }

  const handleClearDrafts = async () => {
    setBusyAction('drafts')
    try {
      await clearDrafts()
      toast({ title: 'Drafts Deleted', description: 'All saved drafts have been removed from the database.' })
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not delete drafts', description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setBusyAction(null)
    }
  }

  const handleResetAll = async () => {
    setBusyAction('all')
    try {
      await resetAllData()
      toast({ title: 'All Data Cleared', description: 'Timesheet drafts were deleted from the database and local data was reset.' })
    } catch (error) {
      toast({ variant: 'destructive', title: 'Reset failed', description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setBusyAction(null)
    }
  }

  const mappingsCount = savedTaskIdMappings instanceof Map ? savedTaskIdMappings.size : 0

  return (
    <div className="space-y-6">
      {/* Employee Settings */}
      <GlassCard className="p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          Employee Settings
        </h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              Default Employee ID
            </label>
            <input
              type="text"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              placeholder="Enter your Employee ID"
              className="w-full max-w-xs px-4 py-2.5 rounded-xl text-sm outline-none transition-all"
              style={{
                background: 'var(--card-bg)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
              }}
            />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              This will be pre-filled when exporting timesheets.
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Data Management */}
      <GlassCard className="p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Database className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          Data Management
        </h3>
        <div className="space-y-4">
          {/* Saved Task ID Mappings */}
          <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Saved Task ID Mappings</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {mappingsCount} mapping{mappingsCount !== 1 ? 's' : ''} saved
              </p>
            </div>
            <button
              onClick={handleClearMappings}
              disabled={mappingsCount === 0 || !canDelete}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-40"
              style={{ background: 'var(--card-bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
              title={!canDelete ? 'You do not have permission to delete' : undefined}
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </div>

          {/* Saved Drafts */}
          <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Saved Drafts</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {drafts.length} draft{drafts.length !== 1 ? 's' : ''} saved
              </p>
            </div>
            <button
              onClick={handleClearDrafts}
              disabled={drafts.length === 0 || !canDelete || busyAction !== null}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-40"
              style={{ background: 'var(--card-bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
              title={!canDelete ? 'You do not have permission to delete' : undefined}
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Danger Zone */}
      <GlassCard className="p-6" style={{ border: '1px solid rgba(239,68,68,0.3)' }}>
        <h3 className="font-semibold mb-4 flex items-center gap-2 text-red-400">
          <RefreshCw className="w-4 h-4" />
          Reset All Data
        </h3>
        <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
          This will clear all saved data including Employee ID, drafts, and Task ID mappings. This action cannot be undone.
        </p>
        <button
          onClick={handleResetAll}
          disabled={!canDelete || busyAction !== null}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-40 disabled:cursor-not-allowed"
          title={!canDelete ? 'You do not have permission to delete' : undefined}
        >
          <Trash2 className="w-4 h-4" />
          {busyAction === 'all' ? 'Resetting…' : 'Reset All Data'}
        </button>
      </GlassCard>
    </div>
  )
}
