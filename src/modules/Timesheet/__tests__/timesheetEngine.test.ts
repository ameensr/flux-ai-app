// src/modules/Timesheet/__tests__/timesheetEngine.test.ts
import { describe, it, expect } from 'vitest'
import { processTimesheet, parseSourceWorkLog, normalizeHours } from '../timesheetEngine'
import { decimalHoursToMinutes, parseLoggedFor, generateMappingKey } from '../types'
import type { SourceWorkLogEntry, ParsedSourceReference } from '../types'

function createEntry(overrides: Partial<SourceWorkLogEntry> & { date: Date; loggedFor?: string }): SourceWorkLogEntry {
  const loggedFor = overrides.loggedFor || 'Task #12345: Test Task'
  const project = overrides.project || 'Test Project'
  const parsedRef = parseLoggedFor(loggedFor)
  const mappingKey = generateMappingKey(project, parsedRef)
  
  return {
    dateSpent: overrides.date,
    dateSerial: Math.floor((overrides.date.getTime() - new Date(1899, 11, 30).getTime()) / (24 * 60 * 60 * 1000)),
    user: 'Test User',
    activity: overrides.activity || 'Testing',
    loggedFor,
    comment: overrides.comment || 'Test comment',
    project,
    units: overrides.units || 8,
    costType: 'Labor',
    rawRow: {},
    parsedRef,
    mappingKey,
  }
}

describe('Decimal Hours Interpretation', () => {
  it('4.50 = 270 minutes (4h 30m)', () => {
    expect(decimalHoursToMinutes(4.50)).toBe(270)
  })

  it('0.75 = 45 minutes', () => {
    expect(decimalHoursToMinutes(0.75)).toBe(45)
  })

  it('8.00 = 480 minutes', () => {
    expect(decimalHoursToMinutes(8.00)).toBe(480)
  })
})

describe('Source Reference Parsing', () => {
  it('parses Sub-Task reference correctly', () => {
    const result = parseLoggedFor('Sub-Task #16670: Retesting - Additional fee collection')
    expect(result.referenceType).toBe('Sub-Task')
    expect(result.referenceId).toBe('16670')
    expect(result.subject).toBe('Retesting - Additional fee collection')
  })

  it('parses Task reference correctly', () => {
    const result = parseLoggedFor('Task #16471: QA Meetings')
    expect(result.referenceType).toBe('Task')
    expect(result.referenceId).toBe('16471')
    expect(result.subject).toBe('QA Meetings')
  })

  it('parses Testing reference correctly', () => {
    const result = parseLoggedFor('Testing #17460: TestCaseDesign-NOC - Phase 3')
    expect(result.referenceType).toBe('Testing')
    expect(result.referenceId).toBe('17460')
    expect(result.subject).toBe('TestCaseDesign-NOC - Phase 3')
  })

  it('parses Bug reference correctly', () => {
    const result = parseLoggedFor('Bug #12345: Login page crash')
    expect(result.referenceType).toBe('Bug')
    expect(result.referenceId).toBe('12345')
    expect(result.subject).toBe('Login page crash')
  })

  it('handles unknown format gracefully', () => {
    const result = parseLoggedFor('Some random text without reference')
    expect(result.referenceType).toBe('Unknown')
    expect(result.referenceId).toBeNull()
    expect(result.subject).toBe('Some random text without reference')
  })
})

describe('Mapping Key Generation', () => {
  it('generates unique keys for different reference IDs', () => {
    const ref1 = parseLoggedFor('Sub-Task #16696: Functional Testing')
    const ref2 = parseLoggedFor('Sub-Task #17639: Functional Testing')
    
    const key1 = generateMappingKey('Project A', ref1)
    const key2 = generateMappingKey('Project A', ref2)
    
    expect(key1).not.toBe(key2)
  })

  it('generates same key for same reference across dates', () => {
    const ref1 = parseLoggedFor('Sub-Task #16696: Functional Testing')
    const ref2 = parseLoggedFor('Sub-Task #16696: Functional Testing')
    
    const key1 = generateMappingKey('Project A', ref1)
    const key2 = generateMappingKey('Project A', ref2)
    
    expect(key1).toBe(key2)
  })

  it('generates different keys for same reference in different projects', () => {
    const ref = parseLoggedFor('Sub-Task #16696: Functional Testing')
    
    const key1 = generateMappingKey('Project A', ref)
    const key2 = generateMappingKey('Project B', ref)
    
    expect(key1).not.toBe(key2)
  })
})

describe('Activity Filtering', () => {
  const testDate = new Date(2026, 10, 10)

  it('Testing creates Testing entry', () => {
    const entries = [createEntry({ date: testDate, activity: 'Testing', units: 8 })]
    const result = processTimesheet(entries, 10, 2026)
    const work = result.entries.filter(e => !e.isWeekend && !e.isLeave)
    expect(work[0].taskType).toBe('Testing')
  })

  it('Test Design creates Documentation entry', () => {
    const entries = [createEntry({ date: testDate, activity: 'Test Design', units: 8 })]
    const result = processTimesheet(entries, 10, 2026)
    const work = result.entries.filter(e => !e.isWeekend && !e.isLeave)
    expect(work[0].taskType).toBe('Documentation')
  })

  it('Meeting hours merge into Testing', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 7.50, loggedFor: 'Task #100: Main Task' }),
      createEntry({ date: testDate, activity: 'Meeting/Discussion', units: 0.50, loggedFor: 'Task #200: Meeting' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    const testing = result.entries.find(e => e.taskType === 'Testing' && !e.hasUnresolvedAllocation)
    expect(testing?.hours).toBe(8.00)
  })

  it('Supplementary without Testing creates unresolved warning', () => {
    const entries = [createEntry({ date: testDate, activity: 'Meeting/Discussion', units: 2 })]
    const result = processTimesheet(entries, 10, 2026)
    expect(result.unresolvedAllocations.length).toBeGreaterThan(0)
  })
})

describe('8-Hour Validation', () => {
  const testDate = new Date(2026, 10, 10)

  it('8.00 hours = valid', () => {
    const entries = [createEntry({ date: testDate, activity: 'Testing', units: 8.00 })]
    const result = processTimesheet(entries, 10, 2026)
    const v = result.dailyValidations.find(d => d.dateFormatted.includes('10-Nov'))
    expect(v?.status).toBe('valid')
  })

  it('7.50 hours = insufficient', () => {
    const entries = [createEntry({ date: testDate, activity: 'Testing', units: 7.50 })]
    const result = processTimesheet(entries, 10, 2026)
    const v = result.dailyValidations.find(d => d.dateFormatted.includes('10-Nov'))
    expect(v?.status).toBe('insufficient')
  })

  it('8.50 hours = excess', () => {
    const entries = [createEntry({ date: testDate, activity: 'Testing', units: 8.50 })]
    const result = processTimesheet(entries, 10, 2026)
    const v = result.dailyValidations.find(d => d.dateFormatted.includes('10-Nov'))
    expect(v?.status).toBe('excess')
  })
})

describe('Task ID Handling - Source Reference Based', () => {
  const testDate = new Date(2026, 10, 10)

  it('Source Task IDs do not auto-populate TASK column', () => {
    const entries = [createEntry({ date: testDate, activity: 'Testing', units: 8, loggedFor: 'Task #16670: Test Task' })]
    const result = processTimesheet(entries, 10, 2026)
    expect(result.entries.find(e => e.taskType === 'Testing')?.taskId).toBe('')
  })

  it('User-entered Task ID applies via mappingKey', () => {
    const loggedFor = 'Sub-Task #16696: Payment Module'
    const project = 'KTU'
    const parsedRef = parseLoggedFor(loggedFor)
    const mappingKey = generateMappingKey(project, parsedRef)
    
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 4, loggedFor, project }),
      createEntry({ date: new Date(2026, 10, 11), activity: 'Testing', units: 4, loggedFor, project }),
    ]
    
    const taskIdMap = new Map([[mappingKey, '17501']])
    const result = processTimesheet(entries, 10, 2026, taskIdMap)
    
    const paymentEntries = result.entries.filter(e => e.mappingKey === mappingKey)
    expect(paymentEntries.every(e => e.taskId === '17501')).toBe(true)
  })

  it('Different source reference IDs create separate task mappings', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 4, loggedFor: 'Sub-Task #16696: Functional Testing', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4, loggedFor: 'Sub-Task #17639: Functional Testing', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    // Should have 2 separate task mappings despite same subject
    expect(result.taskMappings.length).toBe(2)
    expect(result.taskMappings[0].sourceReferenceId).not.toBe(result.taskMappings[1].sourceReferenceId)
  })

  it('Same source reference across dates groups into one mapping', () => {
    const loggedFor = 'Sub-Task #16696: Functional Testing'
    const entries = [
      createEntry({ date: new Date(2026, 10, 2), activity: 'Testing', units: 4, loggedFor, project: 'KTU' }),
      createEntry({ date: new Date(2026, 10, 3), activity: 'Testing', units: 5, loggedFor, project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    expect(result.taskMappings.length).toBe(1)
    expect(result.taskMappings[0].entryCount).toBe(2)
    expect(result.taskMappings[0].totalHours).toBe(9)
  })

  it('Same source reference with Testing and Test Design groups together', () => {
    const loggedFor = 'Sub-Task #16696: Functional Testing'
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 4, loggedFor, project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Test Design', units: 2, loggedFor, project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    expect(result.taskMappings.length).toBe(1)
    expect(result.taskMappings[0].activities).toContain('Testing')
    expect(result.taskMappings[0].activities).toContain('Test Design')
    expect(result.taskMappings[0].testingHours).toBe(4)
    expect(result.taskMappings[0].documentationHours).toBe(2)
  })

  it('Supplementary activities do not create task mappings', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 7, loggedFor: 'Task #100: Main Task', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Meeting/Discussion', units: 0.5, loggedFor: 'Task #200: Stand-up', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Training', units: 0.5, loggedFor: 'Task #300: Training', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    // Only the Testing task should have a mapping
    expect(result.taskMappings.length).toBe(1)
    expect(result.taskMappings[0].sourceReferenceId).toBe('100')
  })

  it('Task ID propagates correctly to all entries with same mappingKey', () => {
    const loggedFor = 'Sub-Task #16696: Functional Testing'
    const project = 'KTU'
    const parsedRef = parseLoggedFor(loggedFor)
    const mappingKey = generateMappingKey(project, parsedRef)
    
    const entries = [
      createEntry({ date: new Date(2026, 10, 2), activity: 'Testing', units: 4, loggedFor, project }),
      createEntry({ date: new Date(2026, 10, 2), activity: 'Test Design', units: 2, loggedFor, project }),
      createEntry({ date: new Date(2026, 10, 3), activity: 'Testing', units: 5, loggedFor, project }),
    ]
    
    const taskIdMap = new Map([[mappingKey, '19001']])
    const result = processTimesheet(entries, 10, 2026, taskIdMap)
    
    const relatedEntries = result.entries.filter(e => e.mappingKey === mappingKey)
    expect(relatedEntries.length).toBe(3)
    expect(relatedEntries.every(e => e.taskId === '19001')).toBe(true)
  })

  it('Different Task IDs for different source references with same subject', () => {
    const project = 'KTU'
    const loggedFor1 = 'Sub-Task #16696: Functional Testing'
    const loggedFor2 = 'Sub-Task #17639: Functional Testing'
    
    const parsedRef1 = parseLoggedFor(loggedFor1)
    const parsedRef2 = parseLoggedFor(loggedFor2)
    const mappingKey1 = generateMappingKey(project, parsedRef1)
    const mappingKey2 = generateMappingKey(project, parsedRef2)
    
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 4, loggedFor: loggedFor1, project }),
      createEntry({ date: testDate, activity: 'Testing', units: 4, loggedFor: loggedFor2, project }),
    ]
    
    const taskIdMap = new Map([
      [mappingKey1, '19001'],
      [mappingKey2, '19002'],
    ])
    const result = processTimesheet(entries, 10, 2026, taskIdMap)
    
    const entry1 = result.entries.find(e => e.mappingKey === mappingKey1)
    const entry2 = result.entries.find(e => e.mappingKey === mappingKey2)
    
    expect(entry1?.taskId).toBe('19001')
    expect(entry2?.taskId).toBe('19002')
  })
})

describe('Working Hours Normalization', () => {
  it('normalizes 3.73 + 4.27 to 3.50 + 4.50 = 8.00', () => {
    const { normalized, success } = normalizeHours([3.73, 4.27])
    expect(success).toBe(true)
    expect(normalized[0] + normalized[1]).toBe(8.00)
    expect(normalized.every(h => h * 2 === Math.round(h * 2))).toBe(true) // All 0.5 increments
  })

  it('normalizes 2.33 + 5.67 to 2.50 + 5.50 = 8.00', () => {
    const { normalized, success } = normalizeHours([2.33, 5.67])
    expect(success).toBe(true)
    expect(normalized[0] + normalized[1]).toBe(8.00)
  })

  it('normalizes 1.67 + 6.33 to 1.50 + 6.50 = 8.00', () => {
    const { normalized, success } = normalizeHours([1.67, 6.33])
    expect(success).toBe(true)
    expect(normalized[0] + normalized[1]).toBe(8.00)
  })

  it('normalizes three tasks: 1.20 + 2.30 + 4.50 = 8.00', () => {
    const { normalized, success } = normalizeHours([1.20, 2.30, 4.50])
    expect(success).toBe(true)
    expect(normalized.reduce((a, b) => a + b, 0)).toBe(8.00)
    expect(normalized.every(h => h * 2 === Math.round(h * 2))).toBe(true)
  })

  it('normalizes 2.20 + 2.20 + 3.60 = 8.00', () => {
    const { normalized, success } = normalizeHours([2.20, 2.20, 3.60])
    expect(success).toBe(true)
    expect(normalized.reduce((a, b) => a + b, 0)).toBe(8.00)
  })

  it('normalizes 7.73 + 0.27 to 7.50 + 0.50 = 8.00', () => {
    const { normalized, success } = normalizeHours([7.73, 0.27])
    expect(success).toBe(true)
    expect(normalized[0] + normalized[1]).toBe(8.00)
    expect(normalized[1]).toBeGreaterThanOrEqual(0.5) // Don't reduce small entries below 0.5
  })

  it('preserves already normalized hours', () => {
    const { normalized, adjustments, success } = normalizeHours([3.50, 4.50])
    expect(success).toBe(true)
    expect(normalized).toEqual([3.50, 4.50])
    expect(adjustments.every(a => Math.abs(a) < 0.001)).toBe(true)
  })

  it('handles daily total below 8 hours (7.50)', () => {
    const { normalized, success } = normalizeHours([3.50, 4.00])
    expect(success).toBe(true)
    expect(normalized.reduce((a, b) => a + b, 0)).toBe(7.50)
  })

  it('handles daily total above 8 hours (8.50)', () => {
    const { normalized, success } = normalizeHours([4.00, 4.50])
    expect(success).toBe(true)
    expect(normalized.reduce((a, b) => a + b, 0)).toBe(8.50)
  })

  it('returns success=false for totals not divisible by 0.5', () => {
    const { success } = normalizeHours([3.73, 4.02]) // Total = 7.75, not divisible by 0.5
    expect(success).toBe(false)
  })

  it('preserves original total exactly', () => {
    const original = [2.80, 5.20]
    const { normalized, success } = normalizeHours(original)
    expect(success).toBe(true)
    const originalTotal = original.reduce((a, b) => a + b, 0)
    const normalizedTotal = normalized.reduce((a, b) => a + b, 0)
    expect(Math.abs(originalTotal - normalizedTotal)).toBeLessThan(0.01)
  })
})

describe('Normalization in Timesheet Processing', () => {
  const testDate = new Date(2026, 10, 10)

  it('applies normalization to daily entries', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 3.73, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.27, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    const dayEntries = result.entries.filter(e => e.dateFormatted.includes('10-Nov') && e.taskType === 'Testing')
    const totalHours = dayEntries.reduce((sum, e) => sum + e.hours, 0)
    
    expect(totalHours).toBe(8.00)
    expect(dayEntries.every(e => e.hours * 2 === Math.round(e.hours * 2))).toBe(true)
  })

  it('preserves original hours in entry', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 3.73, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.27, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    const dayEntries = result.entries.filter(e => e.dateFormatted.includes('10-Nov') && e.taskType === 'Testing')
    
    // Original hours should be preserved
    expect(dayEntries[0].originalHours).toBe(3.73)
    expect(dayEntries[1].originalHours).toBe(4.27)
  })

  it('tracks normalization adjustment', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 3.73, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.27, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    const dayEntries = result.entries.filter(e => e.dateFormatted.includes('10-Nov') && e.taskType === 'Testing')
    
    // Total adjustment should be zero (balanced)
    const totalAdjustment = dayEntries.reduce((sum, e) => sum + e.normalizationAdjustment, 0)
    expect(Math.abs(totalAdjustment)).toBeLessThan(0.01)
  })

  it('marks entries as normalized', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 3.73, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.27, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    const dayEntries = result.entries.filter(e => e.dateFormatted.includes('10-Nov') && e.taskType === 'Testing')
    expect(dayEntries.some(e => e.isNormalized)).toBe(true)
  })

  it('does not normalize already clean hours', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 4.00, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.00, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    const dayEntries = result.entries.filter(e => e.dateFormatted.includes('10-Nov') && e.taskType === 'Testing')
    expect(dayEntries.every(e => !e.isNormalized || Math.abs(e.normalizationAdjustment) < 0.001)).toBe(true)
  })

  it('daily validation shows normalization applied', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 3.73, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.27, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    const result = processTimesheet(entries, 10, 2026)
    
    const validation = result.dailyValidations.find(v => v.dateFormatted.includes('10-Nov'))
    expect(validation?.normalizationApplied).toBe(true)
  })

  it('repeated processing produces identical results', () => {
    const entries = [
      createEntry({ date: testDate, activity: 'Testing', units: 3.73, loggedFor: 'Task #100: Task A', project: 'KTU' }),
      createEntry({ date: testDate, activity: 'Testing', units: 4.27, loggedFor: 'Task #200: Task B', project: 'KTU' }),
    ]
    
    const result1 = processTimesheet(entries, 10, 2026)
    const result2 = processTimesheet(entries, 10, 2026)
    
    const hours1 = result1.entries.filter(e => e.taskType === 'Testing').map(e => e.hours)
    const hours2 = result2.entries.filter(e => e.taskType === 'Testing').map(e => e.hours)
    
    expect(hours1).toEqual(hours2)
  })
})
