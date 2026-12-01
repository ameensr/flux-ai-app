import type { TimesheetEntry } from './types'

// Match repeated work logs in their original order so editing one row does not
// apply that edit to another row for the same ticket and day.
export function preserveReviewedEntries(previousEntries: TimesheetEntry[], nextEntries: TimesheetEntry[]): TimesheetEntry[] {
  const previous = new Map<string, TimesheetEntry[]>()
  for (const entry of previousEntries) {
    const key = `${entry.dateFormatted}|${entry.mappingKey}|${entry.taskType}`
    previous.set(key, [...(previous.get(key) || []), entry])
  }

  return nextEntries.map(entry => {
    const key = `${entry.dateFormatted}|${entry.mappingKey}|${entry.taskType}`
    const old = previous.get(key)?.shift()
    return old?.manuallyEdited && !old.isManualEntry
      ? { ...entry, taskId: old.taskId, taskDetails: old.taskDetails, hours: old.hours, manuallyEdited: true }
      : entry
  })
}
