import React, { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Calendar, AlertCircle, CheckCircle, Clock, Plus, Edit2, Trash2,
  ChevronDown, ChevronRight, Filter, Search, AlertTriangle, Info,
  Sun, Coffee, Briefcase, X,
} from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useToast } from '@/hooks/use-toast'
import { useTimesheetStore } from '../store'
import type { DayAttendance, AttendanceStatus, ManualWorkEntry } from '../types'
import { ATTENDANCE_STATUS } from '../types'
import { TASK_ID_ERROR, TASK_ID_PLACEHOLDER, isValidTaskId } from '../taskIdValidation'

type FilterType = 'all' | 'missing' | 'incomplete' | 'unconfirmed' | 'weekends' | 'confirmed'

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; icon: React.ElementType; color: string }[] = [
  { value: 'Working Day', label: 'Working Day', icon: Briefcase, color: 'text-emerald-400' },
  { value: 'Leave', label: 'Leave', icon: Coffee, color: 'text-amber-400' },
  { value: 'Half Day Leave', label: 'Half Day Leave', icon: Clock, color: 'text-orange-400' },
  { value: 'Saturday', label: 'Saturday', icon: Sun, color: 'text-slate-400' },
  { value: 'Sunday', label: 'Sunday', icon: Sun, color: 'text-slate-400' },
  { value: 'Public Holiday', label: 'Public Holiday', icon: Calendar, color: 'text-purple-400' },
  { value: 'Compensatory Off', label: 'Compensatory Off', icon: Coffee, color: 'text-blue-400' },
]

function getStatusIcon(status: AttendanceStatus) {
  const opt = STATUS_OPTIONS.find(o => o.value === status)
  return opt ? opt.icon : Calendar
}

function getStatusColor(status: AttendanceStatus) {
  const opt = STATUS_OPTIONS.find(o => o.value === status)
  return opt?.color || 'text-slate-400'
}

export function AttendanceReview({ canEdit = true }: { canEdit?: boolean }) {
  const { toast } = useToast()
  const {
    dayAttendance, confirmAttendance, addManualEntry, removeManualEntry,
    processingResult,
  } = useTimesheetStore()

  const [filter, setFilter] = useState<FilterType>('all')
  const [search, setSearch] = useState('')
  const [expandedDate, setExpandedDate] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState<string | null>(null)

  const filteredDays = useMemo(() => {
    let days = [...dayAttendance]
    
    if (search) {
      const q = search.toLowerCase()
      days = days.filter(d => 
        d.dateFormatted.toLowerCase().includes(q) ||
        d.dayOfWeek.toLowerCase().includes(q)
      )
    }
    
    switch (filter) {
      case 'missing':
        return days.filter(d => !d.hasSourceRecords && !d.isWeekend)
      case 'incomplete':
        return days.filter(d => d.isIncomplete)
      case 'unconfirmed':
        return days.filter(d => d.requiresConfirmation)
      case 'weekends':
        return days.filter(d => d.isWeekend)
      case 'confirmed':
        return days.filter(d => d.isConfirmed)
      default:
        return days.sort((a, b) => Number(b.requiresConfirmation) - Number(a.requiresConfirmation))
    }
  }, [dayAttendance, filter, search])

  const summary = useMemo(() => {
    const unconfirmed = dayAttendance.filter(d => d.requiresConfirmation).length
    const missing = dayAttendance.filter(d => !d.hasSourceRecords && !d.isWeekend).length
    const incomplete = dayAttendance.filter(d => d.isIncomplete).length
    const weekendWork = dayAttendance.filter(d => d.hasWeekendWork).length
    return { unconfirmed, missing, incomplete, weekendWork }
  }, [dayAttendance])

  const suggestedGroups = useMemo(() => {
    const groups = new Map<AttendanceStatus, DayAttendance[]>()
    for (const day of dayAttendance.filter(d => d.requiresConfirmation)) {
      const group = groups.get(day.suggestedStatus) || []
      group.push(day)
      groups.set(day.suggestedStatus, group)
    }
    return Array.from(groups.entries())
  }, [dayAttendance])

  const handleConfirm = (dateKey: string, status: AttendanceStatus) => {
    confirmAttendance(dateKey, status)
    toast({ title: 'Attendance Confirmed', description: `Status set to ${status}` })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          Attendance & Missing Dates
        </h3>
        {summary.unconfirmed > 0 && (
          <span className="text-xs px-2 py-1 rounded-full bg-amber-500/20 text-amber-400">
            {summary.unconfirmed} date{summary.unconfirmed !== 1 ? 's' : ''} need confirmation
          </span>
        )}
      </div>

      {suggestedGroups.length > 0 && (
        <div className="rounded-xl p-3 space-y-2" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
          <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Confirm suggested statuses</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Review the dates before applying a suggestion to the whole group.</p>
          {suggestedGroups.map(([status, days]) => (
            <div key={status} className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>{status}: {days.map(d => d.dateFormatted).join(', ')}</span>
              <button type="button" disabled={!canEdit} onClick={() => {
                days.forEach(day => confirmAttendance(new Date(day.date).toISOString().split('T')[0], status))
                toast({ title: 'Attendance confirmed', description: `${days.length} ${days.length === 1 ? 'date' : 'dates'} set to ${status}` })
              }} className="shrink-0 rounded-lg px-2.5 py-1.5 font-medium disabled:opacity-50" style={{ background: 'var(--card-bg)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
                Confirm {days.length}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard
          label="Unconfirmed"
          value={summary.unconfirmed}
          icon={AlertCircle}
          color="text-amber-400"
          bgColor="bg-amber-500/10"
        />
        <SummaryCard
          label="Missing Dates"
          value={summary.missing}
          icon={Calendar}
          color="text-red-400"
          bgColor="bg-red-500/10"
        />
        <SummaryCard
          label="Incomplete Hours"
          value={summary.incomplete}
          icon={Clock}
          color="text-orange-400"
          bgColor="bg-orange-500/10"
        />
        <SummaryCard
          label="Weekend Work"
          value={summary.weekendWork}
          icon={Sun}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: 'var(--hover)' }}>
          {(['all', 'unconfirmed', 'missing', 'incomplete', 'weekends', 'confirmed'] as FilterType[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search dates..."
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          />
        </div>
      </div>

      {/* Date List */}
      <div className="space-y-2 max-h-[400px] overflow-y-auto">
        {filteredDays.length === 0 ? (
          <div className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
            <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No dates match the current filter</p>
          </div>
        ) : (
          filteredDays.map(day => (
            <DayRow
              key={day.dateFormatted}
              day={day}
              isExpanded={expandedDate === day.dateFormatted}
              onToggle={() => setExpandedDate(expandedDate === day.dateFormatted ? null : day.dateFormatted)}
              onConfirm={handleConfirm}
              onAddWork={() => setShowAddModal(day.dateFormatted)}
              onRemoveEntry={removeManualEntry}
              canEdit={canEdit}
            />
          ))
        )}
      </div>

      {/* Add Work Modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddWorkModal
            dateFormatted={showAddModal}
            date={new Date(dayAttendance.find(day => day.dateFormatted === showAddModal)!.date)}
            onClose={() => setShowAddModal(null)}
            onAdd={(entry) => {
              addManualEntry(entry)
              setShowAddModal(null)
              toast({ title: 'Work Entry Added', description: `${entry.hours}h added to ${entry.dateFormatted}` })
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function SummaryCard({ label, value, icon: Icon, color, bgColor }: {
  label: string; value: number; icon: React.ElementType; color: string; bgColor: string
}) {
  return (
    <div className="p-3 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] uppercase font-bold tracking-wider" style={{ color: 'var(--text-muted)' }}>{label}</span>
        <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${bgColor}`}>
          <Icon className={`w-3 h-3 ${color}`} />
        </div>
      </div>
      <span className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>{value}</span>
    </div>
  )
}

function DayRow({ day, isExpanded, onToggle, onConfirm, onAddWork, onRemoveEntry, canEdit }: {
  day: DayAttendance
  isExpanded: boolean
  onToggle: () => void
  onConfirm: (dateKey: string, status: AttendanceStatus) => void
  onAddWork: () => void
  onRemoveEntry: (id: string) => void
  canEdit: boolean
}) {
  const effectiveStatus = day.confirmedStatus ?? day.suggestedStatus
  const StatusIcon = getStatusIcon(effectiveStatus)
  const statusColor = getStatusColor(effectiveStatus)
  
  const getBgColor = () => {
    if (day.requiresConfirmation) return 'bg-amber-500/5 border-amber-500/20'
    if (day.isConfirmed) return 'bg-emerald-500/5 border-emerald-500/20'
    if (day.isWeekend) return 'bg-slate-500/5 border-slate-500/20'
    return 'border-[var(--border)]'
  }

  return (
    <div className={`rounded-xl border ${getBgColor()}`}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-3 text-left"
      >
        <div className="flex items-center gap-3">
          {isExpanded ? <ChevronDown className="w-4 h-4" style={{ color: 'var(--text-muted)' }} /> : <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{day.dateFormatted}</span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>({day.dayOfWeek})</span>
              {day.requiresConfirmation && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-medium">
                  Needs Confirmation
                </span>
              )}
              {day.hasWeekendWork && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-medium">
                  Weekend Work
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span>Source: {day.sourceHours.toFixed(2)}h</span>
              <span>Expected: {day.expectedHours.toFixed(2)}h</span>
              {day.hoursDifference !== 0 && (
                <span className={day.hoursDifference < 0 ? 'text-red-400' : 'text-emerald-400'}>
                  {day.hoursDifference > 0 ? '+' : ''}{day.hoursDifference.toFixed(2)}h
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-4 h-4 ${statusColor}`} />
          <span className={`text-xs font-medium ${statusColor}`}>{effectiveStatus}</span>
        </div>
      </button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
              {/* Status Selection */}
              <div className="mb-3">
                <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Select Attendance Status:
                </p>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      disabled={!canEdit}
                      onClick={() => onConfirm(new Date(day.date).toISOString().split('T')[0], opt.value)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        effectiveStatus === opt.value
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <opt.icon className="w-3 h-3" />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Entries */}
              {day.manualEntries.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                    Manual Entries:
                  </p>
                  <div className="space-y-1">
                    {day.manualEntries.map(entry => (
                      <div key={entry.id} className="flex items-center justify-between p-2 rounded-lg" style={{ background: 'var(--hover)' }}>
                        <div>
                          <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{entry.taskSubject}</span>
                          <span className="text-xs ml-2" style={{ color: 'var(--text-muted)' }}>{entry.hours}h - {entry.taskType}</span>
                          {entry.taskId && <span className="text-xs ml-2 font-mono" style={{ color: isValidTaskId(entry.taskId) ? 'var(--text-secondary)' : '#ef4444' }}>{entry.taskId}</span>}
                          {entry.taskId?.trim() && !isValidTaskId(entry.taskId) && <p className="mt-1 text-xs text-red-400">{TASK_ID_ERROR}</p>}
                        </div>
                        <button disabled={!canEdit} onClick={() => onRemoveEntry(entry.id)} className="p-1 rounded hover:bg-red-500/20 text-red-400 disabled:opacity-50">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Work Button */}
              {(effectiveStatus === 'Working Day' || effectiveStatus === 'Half Day Leave') && (
                <button
                  onClick={onAddWork}
                  disabled={!canEdit}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium"
                  style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <Plus className="w-3 h-3" />
                  Add Work Details
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function AddWorkModal({ dateFormatted, date, onClose, onAdd }: {
  dateFormatted: string
  date: Date
  onClose: () => void
  onAdd: (entry: ManualWorkEntry) => void
}) {
  const [project, setProject] = useState('')
  const [module, setModule] = useState('')
  const [taskRef, setTaskRef] = useState('')
  const [taskSubject, setTaskSubject] = useState('')
  const [taskDetails, setTaskDetails] = useState('')
  const [taskId, setTaskId] = useState('')
  const [taskType, setTaskType] = useState<'Testing' | 'Documentation'>('Testing')
  const [hours, setHours] = useState('')

  const handleSubmit = () => {
    if (!taskSubject || !hours || parseFloat(hours) <= 0) return
    
    const entry: ManualWorkEntry = {
      id: crypto.randomUUID(),
      date,
      dateFormatted,
      project,
      module,
      taskReference: taskRef,
      taskSubject,
      taskDetails,
      taskId,
      taskType,
      hours: parseFloat(hours),
      isManual: true,
      createdAt: new Date(),
    }
    onAdd(entry)
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--overlay)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-6"
        style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Add Work Details</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--hover)]">
            <X className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>
        
        <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
          Adding work entry for <strong>{dateFormatted}</strong>
        </p>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Project</label>
              <input value={project} onChange={e => setProject(e.target.value)} placeholder="Project name" className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Module</label>
              <input value={module} onChange={e => setModule(e.target.value)} placeholder="Module" className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
            </div>
          </div>
          
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Task Reference</label>
            <input value={taskRef} onChange={e => setTaskRef(e.target.value)} placeholder="e.g., Sub-Task #12345" className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Task Subject <span className="text-red-400">*</span></label>
            <input value={taskSubject} onChange={e => setTaskSubject(e.target.value)} placeholder="Brief description" className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Task Details</label>
            <textarea value={taskDetails} onChange={e => setTaskDetails(e.target.value)} placeholder="Detailed description" rows={2} className="w-full px-3 py-2 rounded-lg text-sm resize-none" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Task ID</label>
              <input value={taskId} onChange={e => setTaskId(e.target.value)} placeholder={TASK_ID_PLACEHOLDER} aria-invalid={Boolean(taskId.trim()) && !isValidTaskId(taskId)} className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: `1px solid ${taskId.trim() && !isValidTaskId(taskId) ? '#ef4444' : 'var(--border)'}`, color: 'var(--text-primary)' }} />
              {taskId.trim() && !isValidTaskId(taskId) && <p className="mt-1 text-xs text-red-400">{TASK_ID_ERROR}</p>}
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Task Type</label>
              <select value={taskType} onChange={e => setTaskType(e.target.value as any)} className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                <option value="Testing">Testing</option>
                <option value="Documentation">Documentation</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>Hours <span className="text-red-400">*</span></label>
              <input type="number" step="0.5" min="0.5" max="8" value={hours} onChange={e => setHours(e.target.value)} placeholder="0.00" className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-medium" style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={!taskSubject || !hours} className="flex-1 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
            Add Entry
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
