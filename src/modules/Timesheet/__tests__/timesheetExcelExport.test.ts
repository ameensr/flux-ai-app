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

it('preserves approved Task IDs as literal Excel text, including leading zeros', async () => {
  const ids = ['1122', '1122/2255', 'CR_2255', '0001', '0001/0022']
  const entries = ids.map((taskId, index) => ({
    dateFormatted: `${index + 1}-Dec-2026`, taskId, hours: 1, taskType: 'Testing', subject: 'Task', taskDetails: 'Task',
  })) as TimesheetEntry[]
  const blob = await exportToExcel(entries, {} as ProcessingSummary, 'EMP-001', 11, 2026)
  const workbook = XLSX.read(await blob.arrayBuffer(), { type: 'array', cellNF: true })
  ids.forEach((id, index) => {
    const cell = workbook.Sheets.Sheet1[`D${index + 2}`]
    expect(cell.t).toBe('s')
    expect(cell.v).toBe(id)
  })
})

it('rejects invalid or missing work Task IDs at the export boundary', async () => {
  for (const taskId of ['CR-2255', 'cr_2255', '1122/2255/3344', '']) {
    await expect(exportToExcel([{ taskId, hours: 1, taskType: 'Testing' } as TimesheetEntry], {} as ProcessingSummary, 'EMP-001', 11, 2026)).rejects.toThrow()
  }
})
