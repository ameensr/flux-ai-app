import React from 'react'
import { Calendar } from 'lucide-react'
import { useTimesheetStore } from '../store'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function PeriodSelector() {
  const { selectedMonth, selectedYear, setSelectedPeriod } = useTimesheetStore()
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <Calendar className="w-5 h-5" style={{ color: 'var(--accent)' }} />
        <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Select Reporting Period</h3>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>Month</label>
          <select
            value={selectedMonth}
            onChange={e => setSelectedPeriod(parseInt(e.target.value), selectedYear)}
            className="w-full h-11 px-4 rounded-xl text-sm outline-none"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          >
            {MONTHS.map((month, idx) => (
              <option key={month} value={idx}>{month}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>Year</label>
          <select
            value={selectedYear}
            onChange={e => setSelectedPeriod(selectedMonth, parseInt(e.target.value))}
            className="w-full h-11 px-4 rounded-xl text-sm outline-none"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          >
            {years.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
        Generating timesheet for: <strong>{MONTHS[selectedMonth]} {selectedYear}</strong>
      </p>
    </div>
  )
}
