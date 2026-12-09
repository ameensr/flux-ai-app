export const TASK_ID_PATTERN = /^(?:[0-9]+(?:\/[0-9]+)?|CR_[0-9]+)$/
export const TASK_ID_PLACEHOLDER = '1122, 1122/2255 or CR_2255'
export const TASK_ID_ERROR = 'Invalid TASK ID format. Use 1122, 1122/2255 or CR_2255.'

export type TaskIdRequirement = 'required' | 'optional' | 'not_required'

export function isValidTaskId(value: string): boolean {
  return TASK_ID_PATTERN.test(value.trim())
}

export function taskIdError(value: string, requirement: TaskIdRequirement = 'required'): string | null {
  if (!value.trim()) return requirement === 'required' ? 'TASK ID is required.' : null
  return isValidTaskId(value) ? null : TASK_ID_ERROR
}
