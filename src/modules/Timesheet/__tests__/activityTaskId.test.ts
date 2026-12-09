import { describe, expect, it } from 'vitest'
import { parseActivityTaskIds } from '../activityTaskId'
import { parseSourceWorkLog, processTimesheet } from '../timesheetEngine'

const header = ['Date (Spent)', 'User', 'Activity', 'Logged for', 'Comment', 'Project', 'Units', 'Cost type']
const row = (activity: string, units = 8) => ['2026-12-01', 'Tester', activity, 'Task #77: Login checks', '', 'Project A', units, 'Labor']

describe('Task ID suggestions from Activity', () => {
  it('recognizes single and slash-separated IDs while retaining the activity type', () => {
    expect(parseActivityTaskIds('Testing - 1111')).toEqual({ activity: 'Testing', taskIds: ['1111'] })
    expect(parseActivityTaskIds('Test Design (Task ID: 1011/1125)')).toEqual({ activity: 'Test Design', taskIds: ['1011/1125'] })
    expect(parseActivityTaskIds('Test Design (Task ID: 1011 / 1125)')).toEqual({ activity: 'Test Design', taskIds: [] })
    expect(parseActivityTaskIds('10022')).toEqual({ activity: 'Testing', taskIds: ['10022'] })
    expect(parseActivityTaskIds('Task ID: 10022')).toEqual({ activity: 'Testing', taskIds: ['10022'] })
  })

  it('suggests an ID without putting it in the exported task field until confirmed', () => {
    const sourceEntries = parseSourceWorkLog([header, row('Testing - 1111')], 'Work log')
    const result = processTimesheet(sourceEntries, 11, 2026)
    const mapping = result.taskMappings[0]

    expect(sourceEntries[0].activity).toBe('Testing')
    expect(mapping.suggestedTaskIds).toEqual(['1111'])
    expect(mapping.userTaskId).toBe('')
    expect(result.entries.find(entry => entry.mappingKey === mapping.mappingKey)?.taskId).toBe('')

    const confirmed = processTimesheet(sourceEntries, 11, 2026, new Map([[mapping.mappingKey, '1111']]))
    expect(confirmed.entries.find(entry => entry.mappingKey === mapping.mappingKey)?.taskId).toBe('1111')
  })

  it('collects IDs from supplementary Activity rows for the same ticket', () => {
    const sourceEntries = parseSourceWorkLog([header, row('Testing', 7), row('Meeting/Discussion - 10022', 1)], 'Work log')
    const result = processTimesheet(sourceEntries, 11, 2026)

    expect(result.taskMappings[0].suggestedTaskIds).toEqual(['10022'])
  })
})
