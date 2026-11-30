import React, { useCallback, useRef, useState } from 'react'
import { Upload, FileSpreadsheet, X, RefreshCw, CheckCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTimesheetStore } from '../store'
import { parseSourceWorkLog } from '../timesheetEngine'

export function FileUpload() {
  const { sourceFile, sourceFileName, sourceStats, setSourceFile, setSourceEntries, setSourceStats } = useTimesheetStore()
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const processFile = useCallback(async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!['xls', 'xlsx'].includes(ext || '')) {
      setError('Please upload .xls or .xlsx file')
      return
    }

    setError(null)
    setIsProcessing(true)
    setSourceFile(file)

    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array' })
      
      const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('cash') || n.toLowerCase().includes('value')) || wb.SheetNames[0]
      const ws = wb.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
      
      const entries = parseSourceWorkLog(data as any[], sheetName)
      setSourceEntries(entries)

      if (entries.length > 0) {
        const dates = entries.map(e => e.dateSpent)
        const minDate = new Date(Math.min(...dates.map(d => d.getTime())))
        const maxDate = new Date(Math.max(...dates.map(d => d.getTime())))
        
        setSourceStats({
          totalRecords: entries.length,
          totalHours: entries.reduce((sum, e) => sum + e.units, 0),
          dateRange: `${minDate.toLocaleDateString()} - ${maxDate.toLocaleDateString()}`,
        })
      }
    } catch (err: any) {
      setError(err.message || 'Failed to parse file')
      setSourceFile(null)
    } finally {
      setIsProcessing(false)
    }
  }, [setSourceFile, setSourceEntries, setSourceStats])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file)
  }, [processFile])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
    e.target.value = ''
  }, [processFile])

  const handleRemove = () => {
    setSourceFile(null)
    setSourceEntries([])
    setSourceStats(null)
    setError(null)
  }

  if (sourceFile && sourceStats) {
    return (
      <div className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: 'rgba(16,185,129,0.12)' }}>
            <CheckCircle className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>{sourceFileName}</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {sourceStats.totalRecords} records · {sourceStats.totalHours.toFixed(1)} hours · {sourceStats.dateRange}
            </p>
          </div>
          <button onClick={handleRemove} className="p-2 rounded-lg" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'rounded-xl p-8 flex flex-col items-center justify-center gap-4 cursor-pointer transition-all',
          isDragging && 'scale-[1.01]',
          isProcessing && 'pointer-events-none opacity-60'
        )}
        style={{
          background: isDragging ? 'rgba(99,102,241,0.08)' : 'var(--card-bg)',
          border: `2px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`,
        }}
      >
        <input ref={fileInputRef} type="file" accept=".xls,.xlsx" className="hidden" onChange={handleFileSelect} />
        
        {isProcessing ? (
          <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
        ) : (
          <>
            <Upload className="w-8 h-8" style={{ color: 'var(--accent)' }} />
            <div className="text-center">
              <p className="font-medium" style={{ color: 'var(--text-primary)' }}>Drop your work log file here</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>or click to browse · .xls, .xlsx</p>
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}
    </div>
  )
}
