import React, { useState, useMemo } from 'react'
import { Search, AlertTriangle, CheckCircle, X, FileText, TestTube, ChevronDown, ChevronRight, Hash } from 'lucide-react'
import { useTimesheetStore } from '../store'
import type { TaskMapping } from '../types'

export function TaskIdMapping() {
  const { taskMappings, updateTaskMapping } = useTimesheetStore()
  const [search, setSearch] = useState('')
  const [showUnmappedOnly, setShowUnmappedOnly] = useState(false)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  // Only show mappings that require Task ID (Testing/Test Design)
  const eligibleMappings = useMemo(() => 
    taskMappings.filter(m => m.requiresTaskId && m.activities.length > 0),
    [taskMappings]
  )

  const filtered = useMemo(() => {
    let result = [...eligibleMappings]
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(m => 
        m.sourceSubject.toLowerCase().includes(q) ||
        m.sourceProject.toLowerCase().includes(q) ||
        m.sourceReferenceId?.includes(q) ||
        m.sourceReferenceType.toLowerCase().includes(q) ||
        m.userTaskId?.toLowerCase().includes(q)
      )
    }
    if (showUnmappedOnly) {
      result = result.filter(m => !m.userTaskId)
    }
    return result.sort((a, b) => b.totalHours - a.totalHours)
  }, [eligibleMappings, search, showUnmappedOnly])

  const unmappedCount = eligibleMappings.filter(m => !m.userTaskId).length
  const mappedCount = eligibleMappings.length - unmappedCount

  const toggleExpand = (key: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(key)) newExpanded.delete(key)
    else newExpanded.add(key)
    setExpandedRows(newExpanded)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Task ID Mapping</h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Enter Task IDs for each source task. Tasks are grouped by their source reference number.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-400">
            {mappedCount} mapped
          </span>
          {unmappedCount > 0 && (
            <span className="text-xs px-2 py-1 rounded-full bg-amber-500/10 text-amber-400">
              {unmappedCount} unmapped
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by reference, subject, project, or Task ID..."
            className="w-full h-10 pl-10 pr-4 rounded-xl text-sm"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          />
        </div>
        <button
          onClick={() => setShowUnmappedOnly(!showUnmappedOnly)}
          className={`px-3 py-2 rounded-xl text-xs font-medium ${showUnmappedOnly ? 'bg-amber-500/20 text-amber-400' : ''}`}
          style={!showUnmappedOnly ? { background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' } : {}}
        >
          {showUnmappedOnly ? 'Show All' : 'Unmapped Only'}
        </button>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
        <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10">
              <tr style={{ background: 'var(--surface-elevated)' }}>
                <th className="text-left py-2.5 px-3 font-semibold w-8" style={{ color: 'var(--text-muted)' }}></th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Source Reference</th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Subject</th>
                <th className="text-left py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Activities</th>
                <th className="text-center py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Entries</th>
                <th className="text-right py-2.5 px-3 font-semibold" style={{ color: 'var(--text-muted)' }}>Hours</th>
                <th className="text-left py-2.5 px-3 font-semibold w-28" style={{ color: 'var(--text-muted)' }}>Task ID</th>
                <th className="text-center py-2.5 px-3 font-semibold w-12" style={{ color: 'var(--text-muted)' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((mapping) => (
                <TaskMappingRow 
                  key={mapping.mappingKey} 
                  mapping={mapping} 
                  onUpdate={updateTaskMapping}
                  isExpanded={expandedRows.has(mapping.mappingKey)}
                  onToggleExpand={() => toggleExpand(mapping.mappingKey)}
                />
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center" style={{ color: 'var(--text-muted)' }}>
                    {search ? 'No tasks match your search' : eligibleMappings.length === 0 ? 'No Testing or Test Design activities found' : 'No tasks found'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {eligibleMappings.length > 0 && unmappedCount > 0 && (
        <div className="p-3 rounded-xl bg-amber-500/10" style={{ border: '1px solid rgba(245,158,11,0.2)' }}>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span className="text-xs text-amber-400">
              {unmappedCount} task{unmappedCount > 1 ? 's' : ''} without Task ID. The TASK column will be empty for these entries.
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

function TaskMappingRow({ 
  mapping, 
  onUpdate,
  isExpanded,
  onToggleExpand,
}: { 
  mapping: TaskMapping
  onUpdate: (mappingKey: string, userTaskId: string) => void
  isExpanded: boolean
  onToggleExpand: () => void
}) {
  const [value, setValue] = useState(mapping.userTaskId)
  const [isEditing, setIsEditing] = useState(false)

  const handleBlur = () => {
    setIsEditing(false)
    if (value !== mapping.userTaskId) {
      onUpdate(mapping.mappingKey, value)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleBlur()
    if (e.key === 'Escape') { setValue(mapping.userTaskId); setIsEditing(false) }
  }

  const handleClear = () => {
    setValue('')
    onUpdate(mapping.mappingKey, '')
  }

  const hasDetails = mapping.sourceRecords.length > 0

  return (
    <>
      <tr style={{ borderTop: '1px solid var(--divider)' }} className="hover:bg-[var(--hover)]">
        <td className="py-2 px-3">
          {hasDetails && (
            <button onClick={onToggleExpand} className="p-0.5 rounded hover:bg-[var(--hover)]">
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              ) : (
                <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              )}
            </button>
          )}
        </td>
        <td className="py-2 px-3">
          <div className="flex items-center gap-1.5">
            <span 
              className="text-[10px] px-2 py-0.5 rounded font-mono flex items-center gap-1"
              style={{ background: 'rgba(99,102,241,0.15)', color: '#818cf8' }}
            >
              <Hash className="w-3 h-3" />
              {mapping.sourceReferenceId || 'N/A'}
            </span>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {mapping.sourceReferenceType}
            </span>
          </div>
          <span className="text-[10px] block mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {mapping.sourceProject}
          </span>
        </td>
        <td className="py-2 px-3 max-w-[280px]">
          <span 
            className="line-clamp-2 cursor-help" 
            style={{ color: 'var(--text-primary)' }} 
            title={mapping.originalLoggedFor}
          >
            {mapping.sourceSubject}
          </span>
        </td>
        <td className="py-2 px-3">
          <div className="flex flex-wrap gap-1">
            {mapping.activities.map(activity => (
              <span 
                key={activity}
                className="text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1"
                style={{ 
                  background: activity === 'Testing' ? 'rgba(59,130,246,0.15)' : 'rgba(168,85,247,0.15)',
                  color: activity === 'Testing' ? '#60a5fa' : '#a78bfa'
                }}
              >
                {activity === 'Testing' ? <TestTube className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                {activity}
              </span>
            ))}
          </div>
        </td>
        <td className="py-2 px-3 text-center font-mono" style={{ color: 'var(--text-secondary)' }}>
          {mapping.entryCount}
        </td>
        <td className="py-2 px-3 text-right font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
          {mapping.totalHours.toFixed(2)}
        </td>
        <td className="py-2 px-3">
          <div className="relative">
            <input
              type="text"
              value={value}
              onChange={e => setValue(e.target.value)}
              onFocus={() => setIsEditing(true)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              placeholder="Enter ID"
              className="w-full h-8 px-2 pr-7 rounded text-xs font-mono"
              style={{
                background: isEditing ? 'var(--surface)' : 'var(--input-bg)',
                border: `1px solid ${mapping.userTaskId ? 'var(--accent)' : 'var(--border)'}`,
                color: 'var(--text-primary)',
              }}
            />
            {value && (
              <button
                onClick={handleClear}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-red-500/20"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </td>
        <td className="py-2 px-3 text-center">
          {mapping.userTaskId ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 mx-auto" />
          )}
        </td>
      </tr>
      {isExpanded && hasDetails && (
        <tr style={{ background: 'var(--surface)' }}>
          <td colSpan={8} className="py-2 px-6">
            <div className="text-[10px] space-y-1">
              <div className="font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
                Source Records ({mapping.sourceRecords.length})
              </div>
              <div className="grid grid-cols-4 gap-2 font-semibold pb-1" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--divider)' }}>
                <span>Date</span>
                <span>Activity</span>
                <span>Hours</span>
                <span>Comment</span>
              </div>
              {mapping.sourceRecords.map((record, idx) => (
                <div key={idx} className="grid grid-cols-4 gap-2 py-1" style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--divider)' }}>
                  <span>{record.date}</span>
                  <span>{record.activity}</span>
                  <span className="font-mono">{record.hours.toFixed(2)}</span>
                  <span className="truncate" title={record.comment}>{record.comment || '-'}</span>
                </div>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
