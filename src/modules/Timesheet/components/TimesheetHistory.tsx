import React, { useState } from 'react'
import { Calendar, Download, Trash2, FileSpreadsheet, Clock } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from '../store'
import { useToast } from '@/hooks/use-toast'
import type { TimesheetDraft } from '../types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const StatusBadge = ({ status }: { status: TimesheetDraft['status'] }) => {
  const colors: Record<string, string> = {
    draft: 'bg-amber-500/20 text-amber-400',
    pending_review: 'bg-blue-500/20 text-blue-400',
    approved: 'bg-emerald-500/20 text-emerald-400',
    exported: 'bg-purple-500/20 text-purple-400',
  }
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${colors[status] || 'bg-gray-500/20 text-gray-400'}`}>
      {status.replace('_', ' ')}
    </span>
  )
}

interface Props {
  onLoadDraft: (draftId: string) => void
  canEdit?: boolean
  canDelete?: boolean
}

export function TimesheetHistory({ onLoadDraft, canEdit = true, canDelete = true }: Props) {
  const { toast } = useToast()
  const { drafts, loadDraft, deleteDraft } = useTimesheetStore()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleLoad = (draftId: string) => {
    loadDraft(draftId)
    onLoadDraft(draftId)
    toast({ title: 'Draft Loaded', description: 'Timesheet draft loaded successfully.' })
  }

  const handleDelete = async (draftId: string) => {
    setDeletingId(draftId)
    try {
      await deleteDraft(draftId)
      toast({ title: 'Draft Deleted', description: 'Timesheet draft has been removed from the database.' })
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not delete draft', description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setDeletingId(null)
    }
  }

  if (drafts.length === 0) {
    return (
      <GlassCard className="p-6">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <FileSpreadsheet className="w-12 h-12 mb-4" style={{ color: 'var(--text-muted)' }} />
          <h3 className="font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>No Timesheet History</h3>
          <p className="text-sm max-w-sm" style={{ color: 'var(--text-muted)' }}>
            Your saved drafts and exported timesheets will appear here. Generate a new timesheet to get started.
          </p>
        </div>
      </GlassCard>
    )
  }

  return (
    <GlassCard className="p-6">
      <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Timesheet History</h3>
      <div className="space-y-3">
        {drafts.map(draft => (
          <div
            key={draft.id}
            className="flex items-center justify-between p-4 rounded-xl transition-colors"
            style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    {MONTHS[draft.month]} {draft.year}
                  </span>
                  <StatusBadge status={draft.status} />
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span className="flex items-center gap-1">
                    <FileSpreadsheet className="w-3 h-3" />
                    {draft.entries.length} entries
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(draft.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleLoad(draft.id)}
                disabled={!canEdit}
                className="p-2 rounded-lg transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ color: 'var(--text-secondary)' }}
                title={canEdit ? 'Load Draft' : 'You do not have permission to edit'}
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                onClick={() => void handleDelete(draft.id)}
                disabled={!canDelete || deletingId !== null}
                className="p-2 rounded-lg transition-colors hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ color: 'var(--text-muted)' }}
                title={canDelete ? 'Delete Draft' : 'You do not have permission to delete'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
