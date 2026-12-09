import React, { useState, useMemo } from 'react'
import { Edit2, CheckCircle, AlertTriangle, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTimesheetStore } from '../store'
import type { TimesheetEntry } from '../types'
import { TASK_ID_ERROR, TASK_ID_PLACEHOLDER, isValidTaskId } from '../taskIdValidation'

export function TimesheetPreview({ canEdit = true }: { canEdit?: boolean }) {
  const { entries, updateEntry, processingResult } = useTimesheetStore()
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [editValue, setEditValue] = useState<Partial<TimesheetEntry>>({})
  const [showAll, setShowAll] = useState(false)

  const startEdit = (idx: number, entry: TimesheetEntry) => {
    setEditingIdx(idx)
    setEditValue({ taskId: entry.taskId, hours: entry.hours, taskDetails: entry.taskDetails })
  }

  const saveEdit = () => {
    if (editingIdx !== null) {
      updateEntry(editingIdx, editValue)
      setEditingIdx(null)
    }
  }

  if (entries.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No entries yet. Upload a work log first.</p>
      </div>
    )
  }

  const summary = processingResult?.summary
  const needsAttention = entries.map((entry, idx) => ({ entry, idx })).filter(({ entry }) =>
    entry.hasUnresolvedAllocation || entry.validationIssues.length > 0 || entry.hasNormalizationWarning ||
    (entry.isManualEntry && !entry.taskId.trim()) ||
    (Boolean(entry.taskId?.trim()) && !isValidTaskId(entry.taskId))
  )
  const visibleEntries = showAll ? entries.map((entry, idx) => ({ entry, idx })) : needsAttention

  return (
    <div className="space-y-4">
      {/* Compact summary */}
      {summary && (
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span style={{ color: 'var(--text-muted)' }}>Entries:</span>
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{summary.totalTaskEntries}</span>
          </div>
          <div className="flex items-center gap-2">
            <span style={{ color: 'var(--text-muted)' }}>Hours:</span>
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{summary.actualWorkingHours.toFixed(1)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span style={{ color: 'var(--text-muted)' }}>Days:</span>
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{summary.workingDays}</span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {needsAttention.length ? `${needsAttention.length} entries need attention` : 'No entry issues found. You can review all entries if needed.'}
        </p>
        <button type="button" onClick={() => setShowAll(value => !value)} className="shrink-0 text-xs font-medium" style={{ color: 'var(--accent)' }}>
          {showAll ? 'Show issues only' : `Show all ${entries.length} entries`}
        </button>
      </div>

      {/* Table */}
      {visibleEntries.length > 0 && <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
        <div className="overflow-auto max-h-[400px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0">
              <tr style={{ background: 'var(--surface-elevated)' }}>
                <th className="text-left py-2 px-3 font-medium" style={{ color: 'var(--text-muted)' }}>Date</th>
                <th className="text-left py-2 px-3 font-medium" style={{ color: 'var(--text-muted)' }}>Task</th>
                <th className="text-left py-2 px-3 font-medium" style={{ color: 'var(--text-muted)' }}>Details</th>
                <th className="text-right py-2 px-3 font-medium" style={{ color: 'var(--text-muted)' }}>Hours</th>
                <th className="text-center py-2 px-3 font-medium w-12" style={{ color: 'var(--text-muted)' }}></th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map(({ entry, idx }) => (
                <tr 
                  key={idx} 
                  className="hover:bg-[var(--hover)]"
                  style={{ 
                    borderTop: '1px solid var(--divider)',
                    background: entry.isWeekend ? 'rgba(99,102,241,0.04)' : entry.isLeave ? 'rgba(245,158,11,0.04)' : undefined
                  }}
                >
                  <td className="py-2 px-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                    {entry.dateFormatted}
                  </td>
                  <td className="py-2 px-3">
                    {editingIdx === idx ? (
                      <div>
                        <input
                        value={editValue.taskId || ''} 
                        onChange={e => setEditValue({ ...editValue, taskId: e.target.value })}
                        placeholder={TASK_ID_PLACEHOLDER}
                        aria-invalid={Boolean(editValue.taskId?.trim()) && !isValidTaskId(editValue.taskId || '')}
                        className="w-48 px-2 py-1 rounded text-xs"
                        style={{ background: 'var(--input-bg)', border: `1px solid ${editValue.taskId?.trim() && !isValidTaskId(editValue.taskId) ? '#ef4444' : 'var(--border)'}` }}
                        autoFocus
                      />
                        {editValue.taskId?.trim() && !isValidTaskId(editValue.taskId) && <span className="block text-red-400 mt-1">{TASK_ID_ERROR}</span>}
                      </div>
                    ) : (
                      <span className="font-mono" style={{ color: entry.taskId && !isValidTaskId(entry.taskId) ? '#ef4444' : entry.taskId ? 'var(--accent)' : 'var(--text-muted)' }}>
                        {entry.taskId?.trim() && !isValidTaskId(entry.taskId) && <span className="block text-red-400 mt-1">{TASK_ID_ERROR}</span>}
                        {entry.taskId || (entry.isWeekend || entry.isLeave ? '-' : '—')}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 max-w-[200px]">
                    <span className="truncate block" style={{ color: 'var(--text-secondary)' }} title={entry.taskDetails}>
                      {entry.taskDetails || entry.absenceMarking || entry.taskType}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    {editingIdx === idx ? (
                      <input 
                        type="number" 
                        step="0.25" 
                        value={editValue.hours || 0}
                        onChange={e => setEditValue({ ...editValue, hours: parseFloat(e.target.value) })}
                        className="w-14 px-2 py-1 rounded text-xs text-right"
                        style={{ background: 'var(--input-bg)', border: '1px solid var(--border)' }}
                      />
                    ) : (
                      <span className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
                        {entry.hours?.toFixed(2) || '-'}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    {editingIdx === idx ? (
                      <button onClick={saveEdit} className="p-1 rounded text-emerald-400 hover:bg-emerald-500/20">
                        <CheckCircle className="w-3.5 h-3.5" />
                      </button>
                    ) : canEdit && !entry.isWeekend && !entry.isLeave && (
                      <button onClick={() => startEdit(idx, entry)} className="p-1 rounded hover:bg-[var(--hover)]" style={{ color: 'var(--text-muted)' }}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>}
    </div>
  )
}
