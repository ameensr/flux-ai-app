import { isValidTaskId } from './taskIdValidation'

export function parseActivityTaskIds(rawActivity: string): { activity: string; taskIds: string[] } {
  const raw = rawActivity.trim()
  const withoutMalformedCombinations = raw.replace(/[0-9]+\s*\/\s+[0-9]+|[0-9]+\s+\/\s*[0-9]+/g, ' ')
  const taskIds = Array.from(withoutMalformedCombinations.matchAll(/(?<![A-Za-z0-9_#./-])(?:CR_[0-9]+|[0-9]+(?:\/[0-9]+)?)(?![A-Za-z0-9_./-])/g), match => match[0]).filter(isValidTaskId)

  let activity = raw
  if (/^test\s+design\b/i.test(raw)) activity = 'Test Design'
  else if (
    /^testing\b/i.test(raw) ||
    isValidTaskId(raw) ||
    /^(?:task\s*id|id|task)\s*[:#-]?\s*(?:CR_[0-9]+|[0-9]+(?:\/[0-9]+)?)$/i.test(raw)
  ) activity = 'Testing'

  return { activity, taskIds: [...new Set(taskIds)] }
}
