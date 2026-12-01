export function parseActivityTaskIds(rawActivity: string): { activity: string; taskIds: string[] } {
  const raw = rawActivity.trim()
  const taskIds = Array.from(raw.matchAll(/\b\d{4,8}(?:\s*\/\s*\d{3,8})*\b/g), match =>
    match[0].replace(/\s*\/\s*/g, '/')
  )

  let activity = raw
  if (/^test\s+design\b/i.test(raw)) activity = 'Test Design'
  else if (
    /^testing\b/i.test(raw) ||
    /^\d{4,8}(?:\s*\/\s*\d{3,8})*$/.test(raw) ||
    /^(?:task\s*id|id|task)\s*[:#-]?\s*\d{4,8}(?:\s*\/\s*\d{3,8})*$/i.test(raw)
  ) activity = 'Testing'

  return { activity, taskIds: [...new Set(taskIds)] }
}
