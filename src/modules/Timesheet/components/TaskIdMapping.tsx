import React, { useState, useMemo } from 'react'
import { Search, CheckCircle, AlertTriangle } from 'lucide-react'
import { useTimesheetStore } from '../store'

export function TaskIdMapping() {
  const { taskMappings, updateTaskMapping } = useTimesheetStore()
  const [search, setSearch] = useState('')

  const eligibleMappings = useMemo(() => 
    taskMappings.filter(m => m.requiresTaskId && m.activities.length > 0),
    [taskMappings]
  )

  const filtered = useMemo(() => {
    if (!search) return eligibleMappings
    const q = search.toLowerCase()
    return eligibleMappings.filter(m => 
      m.sourceSubject.toLowerCase().includes(q) ||
      m.sourceProject.toLowerCase().includes(q) ||
      m.userTaskId?.toLowerCase().includes(q)
    )
  }, [eligibleMappings, search])

  const unmappedCount = eligibleMappings.filter(m => !m.userTaskId).length

  if (eligibleMappings.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No tasks require mapping.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Map Task IDs to your work entries
        </p>
        {unmappedCount > 0 && (
          <span className="text-xs px-2 py-1 rounded-full bg-amber-500/10 text-amber-400">
            {unmappedCount} unmapped
          </span>
        )}
      </div>

      {/* Search */}
      {eligibleMappings.length > 5 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full h-9 pl-9 pr-4 rounded-lg text-sm"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          />
        </div>
      )}

      {/* Mapping list */}
      <div className="space-y-2 max-h-[350px] overflow-y-auto">
        {filtered.map(mapping => (
          <MappingRow key={mapping.mappingKey} mapping={mapping} onUpdate={updateTaskMapping} />
        ))}
      </div>
    </div>
  )
}

function MappingRow({ mapping, onUpdate }: { 
  mapping: any
  onUpdate: (key: string, value: string) => void 
}) {
  const [value, setValue] = useState(mapping.userTaskId || '')

  const handleBlur = () => {
    if (value !== mapping.userTaskId) {
      onUpdate(mapping.mappingKey, value)
    }
  }

  return (
    <div 
      className="flex items-center gap-3 p-3 rounded-lg"
      style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
          {mapping.sourceSubject}
        </p>
        <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
          {mapping.sourceProject} · {mapping.totalHours.toFixed(1)}h · {mapping.entryCount} entries
        </p>
      </div>
      <input
        type="text"
        value={value}
        onChange={e => setValue(e.target.value)}
        onBlur={handleBlur}
        placeholder="Task ID"
        className="w-24 h-8 px-2 rounded text-xs font-mono text-center"
        style={{ 
          background: 'var(--card-bg)', 
          border: `1px solid ${mapping.userTaskId ? 'var(--accent)' : 'var(--border)'}`,
          color: 'var(--text-primary)'
        }}
      />
      {mapping.userTaskId ? (
        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
      ) : (
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
      )}
    </div>
  )
}
