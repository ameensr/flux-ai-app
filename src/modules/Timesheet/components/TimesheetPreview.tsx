import React, { useState, useMemo } from 'react'
import { Edit2, AlertTriangle, CheckCircle, Info, Clock, MinusCircle, PlusCircle, ArrowUpDown, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTimesheetStore } from '../store'
import type { TimesheetEntry, DailyHoursValidation } from '../types'
import { formatDecimalHours, EXPECTED_DAILY_HOURS } from '../types'

function DailyStatusIcon({ validation }: { validation: DailyHoursValidation | undefined }) {
  if (!validation || validation.isExempt) return null
  
  const { status, actualHours, difference, normalizationWarnings, toleranceApplied, toleranceAmount, dailyNormalizationAdjustment } = validation
  const hasNormalizationWarning = normalizationWarnings && normalizationWarnings.length > 0
  
  const [showTooltip, setShowTooltip] = useState(false)
  
  const icon = status === 'valid' ? (
    hasNormalizationWarning ? (
      <AlertCircle className="w-4 h-4 text-amber-400" />
    ) : toleranceApplied ? (
      <CheckCircle className="w-4 h-4 text-cyan-400" />
    ) : (
      <CheckCircle className="w-4 h-4 text-emerald-400" />
    )
  ) : status === 'insufficient' ? (
    <MinusCircle className="w-4 h-4 text-amber-400" />
  ) : (
    <PlusCircle className="w-4 h-4 text-red-400" />
  )
  
  return (
    <div className="relative">
      <button
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className="p-1 rounded hover:bg-[var(--hover)]"
      >
        {icon}
      </button>
      {showTooltip && (
        <div
          className="absolute z-50 left-6 top-0 w-72 p-3 rounded-xl shadow-xl text-xs"
          style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}
        >
          <div className="font-semibold mb-2" style={{ color: status === 'valid' && !hasNormalizationWarning ? (toleranceApplied ? '#22d3ee' : '#10b981') : status === 'insufficient' ? '#f59e0b' : hasNormalizationWarning ? '#f59e0b' : '#ef4444' }}>
            {status === 'valid' && !hasNormalizationWarning ? (toleranceApplied ? '✓ Normalized (Tolerance Applied)' : '✓ Valid Working Hours') : 
             status === 'valid' && hasNormalizationWarning ? '⚠ Partial Normalization' :
             status === 'insufficient' ? '⚠ Insufficient Hours' : '⚠ Excess Hours'}
          </div>
          <div className="space-y-1" style={{ color: 'var(--text-secondary)' }}>
            <div className="flex justify-between">
              <span>Date:</span>
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{validation.dateFormatted}</span>
            </div>
            <div className="flex justify-between">
              <span>Expected:</span>
              <span className="font-mono">{validation.expectedHours.toFixed(2)} hours</span>
            </div>
            <div className="flex justify-between">
              <span>Original:</span>
              <span className="font-mono">{validation.originalHours.toFixed(2)} hours</span>
            </div>
            <div className="flex justify-between">
              <span>Normalized:</span>
              <span className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{actualHours.toFixed(2)} hours</span>
            </div>
            {toleranceApplied && (
              <div className="flex justify-between">
                <span>Tolerance Adjustment:</span>
                <span className="font-mono text-cyan-400">
                  {toleranceAmount > 0 ? '+' : ''}{toleranceAmount.toFixed(2)}h
                </span>
              </div>
            )}
            {Math.abs(dailyNormalizationAdjustment) > 0.001 && (
              <div className="flex justify-between">
                <span>Daily Adjustment:</span>
                <span className="font-mono" style={{ color: dailyNormalizationAdjustment > 0 ? '#10b981' : '#f59e0b' }}>
                  {dailyNormalizationAdjustment > 0 ? '+' : ''}{dailyNormalizationAdjustment.toFixed(2)}h
                </span>
              </div>
            )}
            {Math.abs(difference) > 0.01 && (
              <div className="flex justify-between">
                <span>{difference < 0 ? 'Missing:' : 'Excess:'}</span>
                <span className="font-mono" style={{ color: status === 'insufficient' ? '#f59e0b' : '#ef4444' }}>
                  {Math.abs(difference).toFixed(2)} hours ({formatDecimalHours(Math.abs(difference))})
                </span>
              </div>
            )}
          </div>
          {hasNormalizationWarning && (
            <div className="mt-2 pt-2" style={{ borderTop: '1px solid var(--divider)' }}>
              <div className="font-medium mb-1 text-amber-400">Normalization Warning:</div>
              {normalizationWarnings.map((w, i) => (
                <div key={i} className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{w}</div>
              ))}
            </div>
          )}
          {validation.sourceActivities.length > 0 && (
            <div className="mt-2 pt-2" style={{ borderTop: '1px solid var(--divider)' }}>
              <div className="font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Source Activities:</div>
              {validation.sourceActivities.map((a, i) => (
                <div key={i} className="flex justify-between text-[10px]">
                  <span>{a.activity}</span>
                  <span className="font-mono">{a.hours.toFixed(2)}h</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function getRowStyle(entry: TimesheetEntry) {
  if (entry.isWeekend) return { background: 'rgba(99,102,241,0.06)' }
  if (entry.isLeave) return { background: 'rgba(245,158,11,0.06)' }
  if (entry.isHoliday) return { background: 'rgba(16,185,129,0.06)' }
  if (entry.hasUnresolvedAllocation) return { background: 'rgba(239,68,68,0.08)' }
  if (entry.supplementaryHoursMerged > 0) return { background: 'rgba(139,92,246,0.04)' }
  return {}
}

export function TimesheetPreview() {
  const { entries, updateEntry, processingResult, dailyValidations } = useTimesheetStore()
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [editValue, setEditValue] = useState<Partial<TimesheetEntry>>({})

  // Group entries by date for daily totals
  const entriesByDate = useMemo(() => {
    const map = new Map<string, TimesheetEntry[]>()
    for (const entry of entries) {
      if (!map.has(entry.dateFormatted)) map.set(entry.dateFormatted, [])
      map.get(entry.dateFormatted)!.push(entry)
    }
    return map
  }, [entries])

  const validationByDate = useMemo(() => {
    const map = new Map<string, DailyHoursValidation>()
    for (const v of dailyValidations) {
      map.set(v.dateFormatted, v)
    }
    return map
  }, [dailyValidations])

  const startEdit = (idx: number, entry: TimesheetEntry) => {
    setEditingIdx(idx)
    setEditValue({ taskId: entry.taskId, module: entry.module, hours: entry.hours, taskDetails: entry.taskDetails })
  }

  const saveEdit = () => {
    if (editingIdx !== null) {
      updateEntry(editingIdx, editValue)
      setEditingIdx(null)
      setEditValue({})
    }
  }

  const cancelEdit = () => {
    setEditingIdx(null)
    setEditValue({})
  }

  if (entries.length === 0) {
    return (
      <div className="text-center py-12">
        <p style={{ color: 'var(--text-muted)' }}>No entries to preview. Process a work log first.</p>
      </div>
    )
  }

  const summary = processingResult?.summary

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-4">
          <SummaryCard label="Expected Hours" value={summary.expectedWorkingHours.toFixed(2)} />
          <SummaryCard label="Actual Hours" value={summary.actualWorkingHours.toFixed(2)} color={summary.actualWorkingHours === summary.expectedWorkingHours ? '#10b981' : '#f59e0b'} />
          <SummaryCard label="Testing" value={summary.totalTestingHours.toFixed(2)} color="#6366f1" />
          <SummaryCard label="Documentation" value={summary.totalDocumentationHours.toFixed(2)} color="#8b5cf6" />
          <SummaryCard label="Merged Hours" value={summary.supplementaryHoursMerged.toFixed(2)} color="#14b8a6" />
          <SummaryCard label="Days @ 8h" value={`${summary.daysAt8Hours}/${summary.workingDays}`} color={summary.daysAt8Hours === summary.workingDays ? '#10b981' : '#f59e0b'} />
        </div>
      )}

      {summary && (summary.daysBelow8Hours > 0 || summary.daysAbove8Hours > 0) && (
        <div className="p-3 rounded-xl bg-amber-500/10" style={{ border: '1px solid rgba(245,158,11,0.2)' }}>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span className="text-xs text-amber-400">
              {summary.daysBelow8Hours > 0 && `${summary.daysBelow8Hours} day(s) below 8 hours. `}
              {summary.daysAbove8Hours > 0 && `${summary.daysAbove8Hours} day(s) above 8 hours. `}
              Review and correct before approval.
            </span>
          </div>
        </div>
      )}

      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
        <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10">
              <tr style={{ background: 'var(--surface-elevated)' }}>
                <th className="text-center py-2.5 px-2 font-semibold w-10" style={{ color: 'var(--text-muted)' }}>✓</th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Date</th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Module</th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Task ID</th>
                <th className="text-left py-2.5 px-3 font-semibold max-w-[250px]" style={{ color: 'var(--text-muted)' }}>Task Details</th>
                <th className="text-right py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Hours</th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Type</th>
                <th className="text-center py-2.5 px-3 font-semibold w-16" style={{ color: 'var(--text-muted)' }}>Edit</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => {
                const validation = validationByDate.get(entry.dateFormatted)
                const isFirstOfDate = idx === 0 || entries[idx - 1].dateFormatted !== entry.dateFormatted
                
                return (
                  <tr key={idx} style={{ ...getRowStyle(entry), borderTop: '1px solid var(--divider)' }} className="hover:bg-[var(--hover)]">
                    <td className="py-2 px-2 text-center">
                      {isFirstOfDate && <DailyStatusIcon validation={validation} />}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-medium" style={{ color: 'var(--text-primary)' }}>
                      {entry.dateFormatted}
                    </td>
                    <td className="py-2 px-3">
                      {editingIdx === idx ? (
                        <input value={editValue.module || ''} onChange={e => setEditValue({ ...editValue, module: e.target.value })} className="w-full px-2 py-1 rounded text-xs" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)' }} />
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>{entry.module || '-'}</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {editingIdx === idx ? (
                        <input value={editValue.taskId || ''} onChange={e => setEditValue({ ...editValue, taskId: e.target.value })} className="w-20 px-2 py-1 rounded text-xs" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)' }} />
                      ) : (
                        <span className="font-mono" style={{ color: entry.taskId ? 'var(--accent)' : 'var(--text-muted)' }}>
                          {entry.taskId || (entry.isWeekend || entry.isLeave ? '-' : <span className="text-amber-400">—</span>)}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 max-w-[250px]">
                      {editingIdx === idx ? (
                        <textarea value={editValue.taskDetails || ''} onChange={e => setEditValue({ ...editValue, taskDetails: e.target.value })} className="w-full px-2 py-1 rounded text-xs" rows={2} style={{ background: 'var(--input-bg)', border: '1px solid var(--border)' }} />
                      ) : (
                        <span className="line-clamp-2" style={{ color: 'var(--text-secondary)' }} title={entry.taskDetails}>
                          {entry.taskDetails || entry.absenceMarking || '-'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {editingIdx === idx ? (
                        <input type="number" step="0.25" value={editValue.hours || 0} onChange={e => setEditValue({ ...editValue, hours: parseFloat(e.target.value) })} className="w-16 px-2 py-1 rounded text-xs text-right" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)' }} />
                      ) : (
                        <HoursCell entry={entry} />
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <span className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-medium',
                        entry.taskType === 'Testing' && 'bg-emerald-500/20 text-emerald-400',
                        entry.taskType === 'Documentation' && 'bg-violet-500/20 text-violet-400',
                        (entry.isWeekend || entry.isLeave || entry.isHoliday) && 'bg-slate-500/20 text-slate-400',
                      )}>
                        {entry.taskType}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {entry.hasUnresolvedAllocation && <AlertTriangle className="w-3 h-3 text-red-400" />}
                        {entry.validationIssues.length > 0 && !entry.hasUnresolvedAllocation && <AlertTriangle className="w-3 h-3 text-amber-400" />}
                        {editingIdx === idx ? (
                          <>
                            <button onClick={saveEdit} className="p-1 rounded text-emerald-400 hover:bg-emerald-500/20"><CheckCircle className="w-3.5 h-3.5" /></button>
                            <button onClick={cancelEdit} className="p-1 rounded text-red-400 hover:bg-red-500/20">✕</button>
                          </>
                        ) : (
                          !entry.isWeekend && !entry.isLeave && !entry.isHoliday && (
                            <button onClick={() => startEdit(idx, entry)} className="p-1 rounded hover:bg-[var(--hover)]" style={{ color: 'var(--text-muted)' }}>
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="p-3 rounded-lg" style={{ background: 'var(--hover)' }}>
      <p className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <p className="text-lg font-bold font-mono" style={{ color: color || 'var(--text-primary)' }}>{value}</p>
    </div>
  )
}

function HoursCell({ entry }: { entry: TimesheetEntry }) {
  const [showTooltip, setShowTooltip] = useState(false)
  
  if (!entry.hours) return <span className="font-mono">-</span>
  
  const hasNormalization = entry.isNormalized && Math.abs(entry.normalizationAdjustment) > 0.001
  const hasMerged = entry.supplementaryHoursMerged > 0
  const hasWarning = entry.hasNormalizationWarning
  
  return (
    <div className="relative flex items-center justify-end gap-1">
      <span className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
        {entry.hours.toFixed(2)}
      </span>
      {hasMerged && (
        <span title={`Includes ${entry.supplementaryHoursMerged.toFixed(2)}h merged from supplementary activities`}>
          <Clock className="w-3 h-3 text-violet-400" />
        </span>
      )}
      {(hasNormalization || hasWarning) && (
        <div className="relative">
          <button
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            className="p-0.5 rounded hover:bg-[var(--hover)]"
          >
            {hasWarning ? (
              <AlertCircle className="w-3 h-3 text-amber-400" />
            ) : (
              <ArrowUpDown className="w-3 h-3 text-cyan-400" />
            )}
          </button>
          {showTooltip && (
            <div
              className="absolute z-50 right-0 top-5 w-52 p-2 rounded-lg shadow-xl text-[10px]"
              style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}
            >
              <div className="font-semibold mb-1" style={{ color: hasWarning ? '#f59e0b' : '#22d3ee' }}>
                {hasWarning ? '⚠ Partial Normalization' : '✓ Hours Normalized'}
              </div>
              <div className="space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                <div className="flex justify-between">
                  <span>Original Hours:</span>
                  <span className="font-mono">{entry.originalHours.toFixed(2)}</span>
                </div>
                {entry.supplementaryAllocatedHours > 0 && (
                  <div className="flex justify-between">
                    <span>+ Supplementary:</span>
                    <span className="font-mono text-violet-400">+{entry.supplementaryAllocatedHours.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Before Normalization:</span>
                  <span className="font-mono">{entry.hoursBeforeNormalization.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Normalized Hours:</span>
                  <span className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{entry.hours.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Adjustment:</span>
                  <span className="font-mono" style={{ color: entry.normalizationAdjustment > 0 ? '#10b981' : entry.normalizationAdjustment < 0 ? '#f59e0b' : 'var(--text-muted)' }}>
                    {entry.normalizationAdjustment > 0 ? '+' : ''}{entry.normalizationAdjustment.toFixed(2)}
                  </span>
                </div>
                <div className="pt-1 mt-1" style={{ borderTop: '1px solid var(--divider)', color: 'var(--text-muted)' }}>
                  Daily Total: Unchanged
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
