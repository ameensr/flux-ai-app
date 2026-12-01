import { expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { exportToExcel } from '../timesheetEngine'
import type { ProcessingSummary, TimesheetEntry } from '../types'

it('writes Employee Code only in the first cell below its header', async () => {
  const entries = [
    { dateFormatted: '1-Dec-2026', module: 'Testing', subject: 'First task', taskId: '1', taskDetails: 'First task', hours: 2, taskType: 'Testing', employeeCode: 'OLD' },
    { dateFormatted: '2-Dec-2026', module: 'Testing', subject: 'Second task', taskId: '2', taskDetails: 'Second task', hours: 3, taskType: 'Testing', employeeCode: 'OLD' },
  ] as TimesheetEntry[]

  const blob = await exportToExcel(entries, {} as ProcessingSummary, 'EMP-001', 11, 2026)
  const workbook = XLSX.read(await blob.arrayBuffer(), { type: 'array' })
  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets.Sheet1, { header: 1, defval: '' })

  expect(rows[0][8]).toBe('Employee Code')
  expect(rows[1][8]).toBe('EMP-001')
  expect(rows[2][8]).toBe('')
})
