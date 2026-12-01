import { describe, expect, it } from 'vitest'
import { recoverDraftSourceEntries } from '../recoverDraftSourceEntries'
import type { SourceWorkLogEntry, TimesheetEntry } from '../types'

const source = (activity: string, comment: string): SourceWorkLogEntry => ({
  activity,
  comment,
  dateSpent: new Date(2026, 11, 1),
} as SourceWorkLogEntry)

const entry = (sourceEntries: SourceWorkLogEntry[]): TimesheetEntry => ({
  dateFormatted: '1-Dec-2026',
  taskType: 'Testing',
  sourceEntries,
} as TimesheetEntry)

describe('recoverDraftSourceEntries', () => {
  it('keeps repeated primary logs but only one copy of shared supplementary logs', () => {
    const first = source('Testing', 'first')
    const second = source('Testing', 'second')
    const meeting = source('Meeting/Discussion', 'meeting')

    const recovered = recoverDraftSourceEntries([
      entry([first, meeting]),
      entry([second, meeting]),
    ])

    expect(recovered.map(log => log.comment)).toEqual(['first', 'meeting', 'second'])
    expect(recovered.every(log => log.dateSpent instanceof Date)).toBe(true)
  })
})
