import React, { useCallback, useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, Download, Save, RefreshCw, CheckCircle, AlertTriangle, User, Lock, Upload, X, Calendar, FileText, Clock, FileSpreadsheet, Coffee, Briefcase } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useToast } from '@/hooks/use-toast'
import { useTimesheetStore } from '../store'
import { processTimesheet, exportToExcel, generateTimesheetFilename, parseSourceWorkLog } from '../timesheetEngine'
import { TaskIdMapping } from './TaskIdMapping'
import { TimesheetPreview } from './TimesheetPreview'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface Props {
  canEdit?: boolean
  canExport?: boolean
  canDelete?: boolean
}

// Summary card component
function SummaryCard({ icon: Icon, label, value, subValue, color }: { 
  icon: React.ElementType
  label: string
  value: string | number
  subValue?: string
  color: string 
}) {
  return (
    <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] uppercase font-semibold tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
          <p className="text-2xl font-bold" style={{ color }}>{value}</p>
          {subValue && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{subValue}</p>}
        </div>
        <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: `${color}15` }}>
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
      </div>
    </div>
  )
}

export function GenerationWorkflow({ canEdit = true, canExport = true }: Props) {
  const { toast } = useToast()
  const {
    currentStep, steps, setStep, nextStep, prevStep,
    selectedMonth, selectedYear, setSelectedPeriod,
    employeeId, setEmployeeId,
    sourceEntries, sourceStats, sourceFileName,
    setSourceFile, setSourceEntries, setSourceStats,
    isProcessing, setProcessing, setProcessingResult, processingResult,
    entries, taskMappings, saveDraft, getTaskIdMap, currentDraft, reset,
  } = useTimesheetStore()

  const [isExporting, setIsExporting] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [fileProcessing, setFileProcessing] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  // Check if we have a loaded draft
  const isLoadedDraft = currentDraft !== null && entries.length > 0

  // Calculate stats from entries
  const stats = useMemo(() => {
    if (entries.length === 0) return null
    
    const totalHours = entries.reduce((sum, e) => sum + (e.hours || 0), 0)
    const testingHours = entries.filter(e => e.taskType === 'Testing').reduce((sum, e) => sum + (e.hours || 0), 0)
    const docHours = entries.filter(e => e.taskType === 'Documentation').reduce((sum, e) => sum + (e.hours || 0), 0)
    const workingDays = new Set(entries.filter(e => !e.isWeekend && !e.isLeave && !e.isHoliday).map(e => e.dateFormatted)).size
    const leaveDays = new Set(entries.filter(e => e.isLeave).map(e => e.dateFormatted)).size
    const weekendDays = new Set(entries.filter(e => e.isWeekend).map(e => e.dateFormatted)).size
    const unmappedTasks = taskMappings.filter(m => m.requiresTaskId && !m.userTaskId).length
    
    return { totalHours, testingHours, docHours, workingDays, leaveDays, weekendDays, unmappedTasks, totalEntries: entries.length }
  }, [entries, taskMappings])

  // Auto-process when file is uploaded
  useEffect(() => {
    if (sourceEntries.length > 0 && !processingResult && currentStep === 0 && !isLoadedDraft) {
      handleProcess()
    }
  }, [sourceEntries.length])

  const processFile = useCallback(async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!['xls', 'xlsx'].includes(ext || '')) {
      setFileError('Please upload .xls or .xlsx file')
      return
    }

    setFileError(null)
    setFileProcessing(true)
    setSourceFile(file)

    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array' })
      
      const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('cash') || n.toLowerCase().includes('value')) || wb.SheetNames[0]
      const ws = wb.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
      
      const parsedEntries = parseSourceWorkLog(data as any[], sheetName)
      setSourceEntries(parsedEntries)

      if (parsedEntries.length > 0) {
        const dates = parsedEntries.map(e => e.dateSpent)
        const minDate = new Date(Math.min(...dates.map(d => d.getTime())))
        const maxDate = new Date(Math.max(...dates.map(d => d.getTime())))
        
        setSelectedPeriod(minDate.getMonth(), minDate.getFullYear())
        
        setSourceStats({
          totalRecords: parsedEntries.length,
          totalHours: parsedEntries.reduce((sum, e) => sum + e.units, 0),
          dateRange: `${minDate.toLocaleDateString()} - ${maxDate.toLocaleDateString()}`,
        })
      }
    } catch (err: any) {
      setFileError(err.message || 'Failed to parse file')
      setSourceFile(null)
    } finally {
      setFileProcessing(false)
    }
  }, [setSourceFile, setSourceEntries, setSourceStats, setSelectedPeriod])

  const handleProcess = useCallback(async () => {
    if (sourceEntries.length === 0) return

    setProcessing(true, 0, 'Processing...')
    
    try {
      const taskIdMap = getTaskIdMap()
      const result = processTimesheet(sourceEntries, selectedMonth, selectedYear, taskIdMap)
      setProcessingResult(result)
      setProcessing(false)
      
      toast({ title: 'Ready', description: `${result.summary.totalTaskEntries} entries processed` })
    } catch (err: any) {
      setProcessing(false)
      toast({ variant: 'destructive', title: 'Error', description: err.message })
    }
  }, [sourceEntries, selectedMonth, selectedYear, setProcessing, setProcessingResult, toast, getTaskIdMap])

  const handleExport = useCallback(async () => {
    if (!canExport || entries.length === 0) return
    if (!employeeId.trim()) {
      toast({ variant: 'destructive', title: 'Employee ID Required', description: 'Please enter your Employee ID' })
      return
    }
    
    setIsExporting(true)
    try {
      const blob = await exportToExcel(entries, processingResult!.summary, employeeId.trim(), selectedMonth, selectedYear)
      
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = generateTimesheetFilename(employeeId.trim(), selectedMonth, selectedYear)
      a.click()
      URL.revokeObjectURL(url)
      
      toast({ title: 'Downloaded', description: 'Timesheet exported successfully' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Export Failed', description: err.message })
    } finally {
      setIsExporting(false)
    }
  }, [entries, processingResult, selectedMonth, selectedYear, employeeId, canExport, toast])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file)
  }, [processFile])

  const handleRemove = () => {
    reset()
    setFileError(null)
  }

  const canProceed = useCallback(() => {
    switch (currentStep) {
      case 0: return (sourceStats !== null && processingResult !== null) || (isLoadedDraft && entries.length > 0)
      case 1: return entries.length > 0
      case 2: return true
      case 3: return entries.length > 0
      default: return false
    }
  }, [currentStep, sourceStats, processingResult, entries, isLoadedDraft])

  const handleNext = () => {
    if (currentStep === 2 && sourceEntries.length > 0) {
      handleProcess()
    }
    nextStep()
  }

  // Step 0: Upload OR Loaded Draft Summary
  const renderUploadStep = () => {
    // Show summary cards if draft is loaded
    if (isLoadedDraft && stats) {
      return (
        <div className="space-y-5">
          {/* Header with period and clear button */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>{FULL_MONTHS[selectedMonth]} {selectedYear}</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Draft loaded • {currentDraft?.updatedAt ? new Date(currentDraft.updatedAt).toLocaleDateString() : ''}</p>
              </div>
            </div>
            <button 
              onClick={handleRemove}
              className="px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-red-500/10 hover:text-red-400 transition-colors"
              style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}
            >
              Clear & Start New
            </button>
          </div>

          {/* Summary Cards Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <SummaryCard 
              icon={Clock} 
              label="Total Hours" 
              value={stats.totalHours.toFixed(1)} 
              subValue={`${stats.totalEntries} entries`}
              color="#6366f1" 
            />
            <SummaryCard 
              icon={Briefcase} 
              label="Working Days" 
              value={stats.workingDays} 
              subValue={`${(stats.workingDays * 8)}h expected`}
              color="#10b981" 
            />
            <SummaryCard 
              icon={FileSpreadsheet} 
              label="Testing" 
              value={stats.testingHours.toFixed(1)} 
              subValue={`${stats.docHours.toFixed(1)}h docs`}
              color="#8b5cf6" 
            />
            <SummaryCard 
              icon={Coffee} 
              label="Leave Days" 
              value={stats.leaveDays} 
              subValue={`${stats.weekendDays} weekends`}
              color="#f59e0b" 
            />
          </div>

          {/* Warnings */}
          {stats.unmappedTasks > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10" style={{ border: '1px solid rgba(245,158,11,0.2)' }}>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span className="text-sm text-amber-400">{stats.unmappedTasks} tasks need Task ID mapping</span>
            </div>
          )}

          {/* Quick actions hint */}
          <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
            Click "Next" to review entries or edit Task IDs
          </p>
        </div>
      )
    }

    // Show file upload if no draft
    return (
      <div className="space-y-5">
        {/* Period selector */}
        <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
          <Calendar className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Period:</span>
          <select
            value={selectedMonth}
            onChange={e => setSelectedPeriod(parseInt(e.target.value), selectedYear)}
            className="px-2 py-1 rounded-lg text-sm outline-none"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          >
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <select
            value={selectedYear}
            onChange={e => setSelectedPeriod(selectedMonth, parseInt(e.target.value))}
            className="px-2 py-1 rounded-lg text-sm outline-none"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          >
            {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        {/* File processed status or upload area */}
        {sourceStats && processingResult ? (
          <div className="space-y-4">
            <div className="rounded-xl p-4" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-emerald-400">{sourceFileName}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {sourceStats.totalRecords} records • {processingResult.summary.actualWorkingHours.toFixed(1)}h
                  </p>
                </div>
                <button onClick={handleRemove} className="p-2 rounded-lg hover:bg-white/5" style={{ color: 'var(--text-muted)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            {/* Mini summary after processing */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg text-center" style={{ background: 'var(--hover)' }}>
                <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{processingResult.summary.totalTaskEntries}</p>
                <p className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Entries</p>
              </div>
              <div className="p-3 rounded-lg text-center" style={{ background: 'var(--hover)' }}>
                <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{processingResult.summary.workingDays}</p>
                <p className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Days</p>
              </div>
              <div className="p-3 rounded-lg text-center" style={{ background: 'var(--hover)' }}>
                <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{processingResult.summary.actualWorkingHours.toFixed(1)}</p>
                <p className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Hours</p>
              </div>
            </div>
          </div>
        ) : (
          <div
            onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById('file-input')?.click()}
            className="rounded-xl p-10 flex flex-col items-center gap-3 cursor-pointer transition-all"
            style={{
              background: isDragging ? 'rgba(99,102,241,0.08)' : 'var(--card-bg)',
              border: `2px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`,
            }}
          >
            <input id="file-input" type="file" accept=".xls,.xlsx" className="hidden" onChange={e => e.target.files?.[0] && processFile(e.target.files[0])} />
            {fileProcessing || isProcessing ? (
              <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
            ) : (
              <>
                <Upload className="w-8 h-8" style={{ color: 'var(--accent)' }} />
                <div className="text-center">
                  <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>Drop work log file here</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>.xls or .xlsx</p>
                </div>
              </>
            )}
          </div>
        )}

        {fileError && <p className="text-xs text-red-400 text-center">{fileError}</p>}
      </div>
    )
  }

  // Step 1: Review
  const renderReviewStep = () => <TimesheetPreview />

  // Step 2: Task Mapping
  const renderTaskMappingStep = () => <TaskIdMapping />

  // Step 3: Export
  const renderExportStep = () => (
    <div className="space-y-5">
      {/* Employee ID */}
      <div className="flex items-center gap-3">
        <User className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
        <input
          type="text"
          value={employeeId}
          onChange={e => setEmployeeId(e.target.value)}
          placeholder="Employee ID"
          className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none"
          style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
        />
      </div>

      {/* Summary cards */}
      {stats && (
        <div className="grid grid-cols-2 gap-3">
          <SummaryCard icon={FileSpreadsheet} label="Entries" value={stats.totalEntries} color="#6366f1" />
          <SummaryCard icon={Clock} label="Hours" value={stats.totalHours.toFixed(1)} color="#10b981" />
        </div>
      )}

      {/* Validation status */}
      {processingResult?.validationReport && (
        <div className={`p-3 rounded-xl flex items-center gap-2 ${processingResult.validationReport.canApprove ? 'bg-emerald-500/10' : 'bg-amber-500/10'}`}>
          {processingResult.validationReport.canApprove ? (
            <CheckCircle className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          )}
          <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {processingResult.validationReport.canApprove ? 'Ready to export' : `${processingResult.validationReport.warnings.length} warnings`}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={async () => {
            try {
              await saveDraft()
              toast({ title: 'Saved', description: 'Draft saved' })
            } catch (err: any) {
              toast({ variant: 'destructive', title: 'Error', description: err.message })
            }
          }}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium"
          style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
        >
          <Save className="w-4 h-4" />
          Save Draft
        </button>
        <button
          onClick={handleExport}
          disabled={isExporting || !canExport || !employeeId.trim()}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium disabled:opacity-50"
          style={{ background: canExport ? 'var(--accent)' : 'var(--hover)', color: canExport ? 'var(--accent-fg)' : 'var(--text-muted)' }}
        >
          {!canExport ? <Lock className="w-4 h-4" /> : isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {isExporting ? 'Exporting...' : 'Download'}
        </button>
      </div>
    </div>
  )

  const renderStepContent = () => {
    switch (currentStep) {
      case 0: return renderUploadStep()
      case 1: return renderReviewStep()
      case 2: return renderTaskMappingStep()
      case 3: return renderExportStep()
      default: return null
    }
  }

  return (
    <div className="space-y-4">
      {/* Step indicator */}
      <div className="flex items-center justify-center gap-2">
        {steps.map((step, idx) => (
          <React.Fragment key={step.id}>
            <button
              onClick={() => idx <= currentStep && setStep(idx)}
              disabled={idx > currentStep}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                idx === currentStep ? 'bg-[var(--accent)] text-[var(--accent-fg)]' :
                idx < currentStep ? 'bg-emerald-500/10 text-emerald-400' :
                'bg-[var(--hover)] text-[var(--text-muted)]'
              } ${idx <= currentStep ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
            >
              {step.label}
            </button>
            {idx < steps.length - 1 && (
              <div className="w-4 h-px" style={{ background: idx < currentStep ? 'var(--accent)' : 'var(--border)' }} />
            )}
          </React.Fragment>
        ))}
      </div>
      
      <GlassCard className="p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.15 }}
          >
            {renderStepContent()}
          </motion.div>
        </AnimatePresence>
      </GlassCard>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={prevStep}
          disabled={currentStep === 0}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm disabled:opacity-40"
          style={{ background: 'var(--hover)', color: 'var(--text-secondary)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {currentStep < steps.length - 1 && (
          <button
            onClick={handleNext}
            disabled={!canProceed() || isProcessing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm disabled:opacity-40"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Next
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}
