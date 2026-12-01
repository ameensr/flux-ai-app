import { describe, expect, it } from 'vitest'
import { preserveReviewedEntries } from '../preserveReviewedEntries'
import type { TimesheetEntry } from '../types'

const entry = (overrides: Partial<TimesheetEntry> = {}): TimesheetEntry => ({
  dateFormatted: '1-Dec-2026',
  mappingKey: 'project|task|1',
  taskType: 'Testing',
  taskId: '',
  taskDetails: 'Original',
  hours: 2,
  manuallyEdited: false,
  isManualEntry: false,
  ...overrides,
} as TimesheetEntry)

describe('preserveReviewedEntries', () => {
  it('keeps reviewed edits on the matching repeated work log only', () => {
    const previous = [
      entry({ taskId: 'manual-id', taskDetails: 'Reviewed details', hours: 3, manuallyEdited: true }),
      entry({ taskDetails: 'Second work log' }),
    ]
    const regenerated = [
      entry({ taskId: 'suggested-id', hours: 2.5 }),
      entry({ taskId: 'suggested-id', taskDetails: 'Second work log', hours: 1.5 }),
    ]

    const result = preserveReviewedEntries(previous, regenerated)

    expect(result[0]).toMatchObject({ taskId: 'manual-id', taskDetails: 'Reviewed details', hours: 3, manuallyEdited: true })
    expect(result[1]).toMatchObject({ taskId: 'suggested-id', taskDetails: 'Second work log', hours: 1.5, manuallyEdited: false })
  })

  it('does not overlay a review edit onto a different ticket', () => {
    const result = preserveReviewedEntries(
      [entry({ manuallyEdited: true, hours: 4 })],
      [entry({ mappingKey: 'project|task|2', hours: 2 })]
    )

    expect(result[0].hours).toBe(2)
  })
})
