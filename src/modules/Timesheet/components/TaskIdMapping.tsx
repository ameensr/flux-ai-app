import React, { useState, useMemo, useEffect } from 'react'
import { Search, CheckCircle, AlertTriangle } from 'lucide-react'
import { useTimesheetStore } from '../store'
import type { TaskMapping } from '../types'
import { TASK_ID_ERROR, TASK_ID_PLACEHOLDER, isValidTaskId } from '../taskIdValidation'

export function TaskIdMapping({ canEdit = true }: { canEdit?: boolean }) {
  const { taskMappings, updateTaskMapping, savedTaskIdMappings } = useTimesheetStore()
  const [search, setSearch] = useState('')
  const [showMapped, setShowMapped] = useState(false)

  const eligibleMappings = useMemo(() => 
    taskMappings.filter(m => m.requiresTaskId && m.activities.length > 0),
    [taskMappings]
  )

  const filtered = useMemo(() => {
    if (!search) return eligibleMappings.filter(m => showMapped || !m.userTaskId || !isValidTaskId(m.userTaskId))
    const q = search.toLowerCase()
    return eligibleMappings.filter(m => 
      m.sourceSubject.toLowerCase().includes(q) ||
      m.sourceReferenceId?.includes(q) ||
      m.sourceReferenceId?.padStart(5, '0').includes(q.replace(/^#/, '')) ||
      m.sourceProject.toLowerCase().includes(q) ||
      m.suggestedTaskIds?.some(id => id.toLowerCase().includes(q)) ||
      m.userTaskId?.toLowerCase().includes(q)
    )
  }, [eligibleMappings, search, showMapped])

  const unmappedCount = eligibleMappings.filter(m => !m.userTaskId || !isValidTaskId(m.userTaskId)).length

  if (eligibleMappings.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No tasks require mapping.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Map tasks</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Assign Task IDs to {eligibleMappings.length} {eligibleMappings.length === 1 ? 'task' : 'tasks'}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${unmappedCount ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
          {unmappedCount ? `${unmappedCount} to map` : 'All mapped'}
        </span>
      </div>

      {eligibleMappings.length > 5 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by ticket, subject, or project..."
            aria-label="Search tasks"
            className="w-full h-10 pl-9 pr-4 rounded-xl text-sm outline-none focus:border-[var(--accent)]"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          />
        </div>
      )}

      {!search && eligibleMappings.length > unmappedCount && (
        <button type="button" onClick={() => setShowMapped(value => !value)} className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
          {showMapped ? 'Hide mapped tasks' : `Show ${eligibleMappings.length - unmappedCount} mapped ${eligibleMappings.length - unmappedCount === 1 ? 'task' : 'tasks'}`}
        </button>
      )}

      <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
        {filtered.length ? filtered.map(mapping => (
          <MappingRow key={mapping.mappingKey} mapping={mapping} legacyId={savedTaskIdMappings.get(mapping.mappingKey)} onUpdate={updateTaskMapping} canEdit={canEdit} />
        )) : (
          <p className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {search ? 'No matching tasks.' : 'All tasks are mapped.'}
          </p>
        )}
      </div>
    </div>
  )
}

function MappingRow({ mapping, legacyId, onUpdate, canEdit }: {
  mapping: TaskMapping
  legacyId?: string
  onUpdate: (key: string, value: string) => void 
  canEdit: boolean
}) {
  const suggestions = (mapping.suggestedTaskIds || []).filter(isValidTaskId)
  const [value, setValue] = useState(mapping.userTaskId || (suggestions.length === 1 ? suggestions[0] : ''))
  const ticketId = mapping.sourceReferenceId?.padStart(5, '0')
  const invalid = Boolean(value.trim()) && !isValidTaskId(value)

  useEffect(() => {
    setValue(mapping.userTaskId || (suggestions.length === 1 ? suggestions[0] : ''))
  }, [mapping.userTaskId, suggestions.join('|')])
  const handleBlur = () => {
    if ((suggestions.length === 0 || mapping.userTaskId || invalid) && value !== mapping.userTaskId) {
      onUpdate(mapping.mappingKey, value)
    }
  }

  const confirmSuggestion = () => {
    if (value.trim()) onUpdate(mapping.mappingKey, value)
  }

  return (
    <div
      className="flex flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:gap-4"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5 min-w-0">
          {ticketId && (
            <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold font-mono" style={{ background: 'var(--hover)', color: 'var(--accent)' }}>
              #{ticketId}
            </span>
          )}
          <span className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{mapping.sourceProject}</span>
        </div>
        <p className="text-sm font-medium leading-snug break-words" style={{ color: 'var(--text-primary)' }} title={mapping.sourceSubject}>
          {mapping.sourceSubject}
        </p>
        <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
          {mapping.totalHours.toFixed(1)}h logged <span aria-hidden="true">·</span> {mapping.entryCount} {mapping.entryCount === 1 ? 'entry' : 'entries'}
        </p>
        {legacyId && !isValidTaskId(legacyId) && !mapping.userTaskId && (
          <p className="mt-2 text-xs text-red-400">Saved legacy TASK ID “{legacyId}” is invalid. Review and enter an approved format.</p>
        )}
        {!mapping.userTaskId && suggestions.length > 0 && (
          <div className="mt-2 space-y-1.5">
            <p className="text-xs text-amber-400">
              {suggestions.length === 1 ? `Found in Activity: ${suggestions[0]}. Confirm or edit this Task ID.` : 'Multiple Task IDs found in Activity. Choose one or type another.'}
            </p>
            {suggestions.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map(id => (
                  <button key={id} type="button" disabled={!canEdit} onClick={() => setValue(id)}
                    className="rounded-md px-2 py-1 text-xs font-mono disabled:opacity-50"
                    style={{ background: value === id ? 'var(--accent)' : 'var(--hover)', color: value === id ? 'var(--accent-fg)' : 'var(--text-secondary)' }}>
                    {id}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex items-end gap-2 sm:shrink-0">
        <label className="flex-1 sm:flex-none">
          <span className="block mb-1 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>Task ID</span>
          <input
            type="text"
            value={value}
            onChange={e => setValue(e.target.value)}
            onBlur={handleBlur}
            disabled={!canEdit}
            placeholder={TASK_ID_PLACEHOLDER}
            aria-invalid={invalid}
            className="w-full sm:w-28 h-9 px-2.5 rounded-lg text-sm font-mono outline-none focus:border-[var(--accent)]"
            style={{
              background: 'var(--input-bg)',
              border: `1px solid ${invalid ? '#ef4444' : mapping.userTaskId ? 'var(--accent)' : 'var(--border)'}`,
              color: 'var(--text-primary)'
            }}
          />
          {invalid && <span className="block mt-1 text-xs text-red-400">{TASK_ID_ERROR}</span>}
        </label>
        {canEdit && !mapping.userTaskId && suggestions.length > 0 && (
          <button type="button" onClick={confirmSuggestion} disabled={!value.trim()}
            className="h-9 rounded-lg px-2.5 text-xs font-medium disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
            Confirm
          </button>
        )}
        <div className="h-9 flex items-center" title={mapping.userTaskId ? 'Mapped' : 'Needs Task ID'}>
          {mapping.userTaskId && isValidTaskId(mapping.userTaskId) ? (
            <CheckCircle className="w-4 h-4 text-emerald-400" aria-label="Mapped" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400" aria-label="Needs Task ID" />
          )}
        </div>
      </div>
    </div>
  )
}
