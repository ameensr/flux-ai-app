import type { SourceWorkLogEntry, TimesheetEntry } from './types'

// Older drafts saved source logs only inside generated entries. Each Testing
// entry repeats the day's supplementary logs, so collect those once per day.
export function recoverDraftSourceEntries(entries: TimesheetEntry[]): SourceWorkLogEntry[] {
  const recovered: SourceWorkLogEntry[] = []
  const supplementaryDays = new Set<string>()

  for (const entry of entries) {
    if (entry.isManualEntry || !entry.sourceEntries?.length) continue

    if (entry.hasUnresolvedAllocation) {
      recovered.push(...entry.sourceEntries)
      continue
    }

    const primary = entry.sourceEntries.find(source => source.activity === 'Testing' || source.activity === 'Test Design')
    if (primary) recovered.push(primary)

    if (entry.taskType === 'Testing' && !supplementaryDays.has(entry.dateFormatted)) {
      recovered.push(...entry.sourceEntries.filter(source => source.activity !== 'Testing' && source.activity !== 'Test Design'))
      supplementaryDays.add(entry.dateFormatted)
    }
  }

  return recovered.map(source => ({ ...source, dateSpent: new Date(source.dateSpent) }))
}
