import { describe, expect, it } from 'vitest'
import { isValidTaskId, taskIdError, TASK_ID_ERROR } from '../taskIdValidation'
import { parseActivityTaskIds } from '../activityTaskId'

describe('TASK ID format', () => {
  it.each(['1122', '2255', '1122/2255', '12345/67890', 'CR_2255', 'CR_12345', '0001', '0001/0022', 'CR_0001', '1', '12345678901234567890'])('accepts %s', value => {
    expect(isValidTaskId(value)).toBe(true)
    expect(taskIdError(value)).toBeNull()
  })

  it.each(['CR-2255', 'cr_2255', 'BUG_2255', 'TASK_2255', 'ABC123', '1122/2255/3344', '1122-2255', '1122.2255', 'CR_ABC', '#1122', '1122 / 2255'])('rejects %s', value => {
    expect(isValidTaskId(value)).toBe(false)
    expect(taskIdError(value)).toBe(TASK_ID_ERROR)
    expect(parseActivityTaskIds(value).taskIds).toEqual([])
  })

  it('applies the empty-value policy', () => {
    expect(taskIdError('')).toBe('TASK ID is required.')
    expect(taskIdError('', 'optional')).toBeNull()
    expect(taskIdError('', 'not_required')).toBeNull()
    expect(taskIdError('CR-2255', 'optional')).toBe(TASK_ID_ERROR)
  })
})
