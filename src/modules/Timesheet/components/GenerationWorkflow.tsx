import React, { useCallback, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, Download, Save, RefreshCw, CheckCircle, AlertTriangle, User, Lock } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useToast } from '@/hooks/use-toast'
import { useTimesheetStore } from '../store'
import { processTimesheet, exportToExcel, generateTimesheetFilename } from '../timesheetEngine'
import { StepIndicator } from './StepIndicator'
import { PeriodSelector } from './PeriodSelector'
import { FileUpload } from './FileUpload'
import { AttendanceReview } from './AttendanceReview'
import { TaskIdMapping } from './TaskIdMapping'
import { TimesheetPreview } from './TimesheetPreview'

interface Props {
  canEdit?: boolean
  canExport?: boolean
  canDelete?: boolean
}

export function GenerationWorkflow({ canEdit = true, canExport = true, canDelete = true }: Props) {
  const { toast } = useToast()
  const {
    currentStep, steps, setStep, nextStep, prevStep,
    selectedMonth, selectedYear,
    employeeId, setEmployeeId,
    sourceEntries, sourceStats,
    isProcessing, setProcessing, setProcessingResult, processingResult,
    entries, taskMappings, saveDraft, getTaskIdMap,
  } = useTimesheetStore()

  const [isExporting, setIsExporting] = useState(false)

  const { dayAttendance } = useTimesheetStore()

  const canProceed = useCallback(() => {
    switch (currentStep) {
      case 0: return true
      case 1: return sourceStats !== null && sourceEntries.length > 0
      case 2: return sourceEntries.length > 0
      case 3: return dayAttendance.filter(d => d.requiresConfirmation).length === 0 // All attendance confirmed
      case 4: return true // Task ID mapping is optional
      case 5: return entries.length > 0
      default: return false
    }
  }, [currentStep, sourceStats, sourceEntries, entries, dayAttendance])

  const handleProcess = useCallback(async () => {
    if (sourceEntries.length === 0) {
      toast({ variant: 'destructive', title: 'No source data', description: 'Please upload a work log file first.' })
      return
    }

    setProcessing(true, 0, 'Reading source data...')
    
    try {
      await new Promise(r => setTimeout(r, 200))
      setProcessing(true, 20, 'Filtering activities (Testing, Test Design)...')
      
      await new Promise(r => setTimeout(r, 200))
      setProcessing(true, 40, 'Merging supplementary hours into Testing...')
      
      await new Promise(r => setTimeout(r, 200))
      setProcessing(true, 60, 'Generating calendar entries...')
      
      const taskIdMap = getTaskIdMap()
      const result = processTimesheet(sourceEntries, selectedMonth, selectedYear, taskIdMap)
      
      setProcessing(true, 80, 'Validating 8-hour daily totals...')
      await new Promise(r => setTimeout(r, 200))
      
      setProcessingResult(result)
      setProcessing(false)
      
      const { summary } = result
      toast({
        title: 'Processing Complete',
        description: `${summary.totalTaskEntries} entries, ${summary.actualWorkingHours.toFixed(2)}h total. ${summary.supplementaryHoursMerged.toFixed(2)}h merged.`,
      })
      
      nextStep()
    } catch (err: any) {
      setProcessing(false)
      toast({ variant: 'destructive', title: 'Processing Failed', description: err.message })
    }
  }, [sourceEntries, selectedMonth, selectedYear, setProcessing, setProcessingResult, nextStep, toast, getTaskIdMap])

  const handleReprocess = useCallback(async () => {
    setProcessing(true, 0, 'Reprocessing with Task ID mappings...')
    try {
      const taskIdMap = getTaskIdMap()
      const result = processTimesheet(sourceEntries, selectedMonth, selectedYear, taskIdMap)
      setProcessingResult(result)
      setProcessing(false)
      toast({ title: 'Task IDs Applied', description: 'All entries updated with mapped Task IDs.' })
    } catch (err: any) {
      setProcessing(false)
      toast({ variant: 'destructive', title: 'Reprocessing Failed', description: err.message })
    }
  }, [sourceEntries, selectedMonth, selectedYear, setProcessing, setProcessingResult, toast, getTaskIdMap])

  const handleExport = useCallback(async () => {
    if (!canExport) {
      toast({ variant: 'destructive', title: 'Permission Denied', description: 'You do not have permission to export timesheets.' })
      return
    }
    if (entries.length === 0) return
    if (!employeeId.trim()) {
      toast({ variant: 'destructive', title: 'Employee ID Required', description: 'Please enter your Employee ID before exporting.' })
      return
    }
    
    setIsExporting(true)
    try {
      const blob = await exportToExcel(entries, processingResult!.summary, employeeId.trim(), selectedMonth, selectedYear)
      
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      // Use standardized filename: EmployeeID_Timesheet_Month_Year.xlsx
      a.download = generateTimesheetFilename(employeeId.trim(), selectedMonth, selectedYear)
      a.click()
      URL.revokeObjectURL(url)
      
      toast({ title: 'Export Complete', description: 'Timesheet downloaded successfully.' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Export Failed', description: err.message })
    } finally {
      setIsExporting(false)
    }
  }, [entries, processingResult, selectedMonth, selectedYear, employeeId, canExport, toast])

  const handleNext = () => {
    if (currentStep === 2 && !processingResult) {
      handleProcess()
    } else if (currentStep === 4) {
      handleReprocess()
      nextStep()
    } else {
      nextStep()
    }
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return <PeriodSelector />
      case 1:
        return <FileUpload />
      case 2:
        return (
          <div className="space-y-4">
            <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Process Activities</h3>
            {isProcessing ? (
              <div className="flex flex-col items-center gap-4 py-8">
                <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{useTimesheetStore.getState().processingMessage || 'Processing...'}</p>
              </div>
            ) : processingResult ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-emerald-500/10" style={{ border: '1px solid rgba(16,185,129,0.2)' }}>
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-emerald-400" />
                    <span className="font-medium text-emerald-400">Processing Complete</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <div>Testing entries: <span className="font-bold">{processingResult.summary.totalTaskEntries}</span></div>
                    <div>Total hours: <span className="font-bold">{processingResult.summary.actualWorkingHours.toFixed(2)}</span></div>
                    <div>Supplementary merged: <span className="font-bold">{processingResult.summary.supplementaryHoursMerged.toFixed(2)}h</span></div>
                    <div>Unique tasks: <span className="font-bold">{taskMappings.length}</span></div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Ready to process {sourceStats?.totalRecords} records from the source file.
                </p>
                <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
                  <ul className="space-y-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <li>• <strong>Testing</strong> → Creates Testing entries</li>
                    <li>• <strong>Test Design</strong> → Creates Documentation entries</li>
                    <li>• <strong>Meeting/Discussion & others</strong> → Hours merged into Testing</li>
                    <li>• Validate 8-hour daily totals</li>
                    <li>• Generate weekend and leave entries</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        )
      case 3:
        return <AttendanceReview />
      case 4:
        return <TaskIdMapping />
      case 5:
        return <TimesheetPreview />
      case 6:
        return (
          <div className="space-y-4">
            <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Approve & Export</h3>
            
            {/* Employee ID Input */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                <User className="w-4 h-4" />
                Employee ID <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="Enter your Employee ID"
                className="w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all"
                style={{
                  background: 'var(--card-bg)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            
            {processingResult?.validationReport && (
              <div className={`p-4 rounded-xl ${processingResult.validationReport.canApprove ? 'bg-emerald-500/10' : 'bg-amber-500/10'}`}>
                <div className="flex items-center gap-2 mb-2">
                  {processingResult.validationReport.canApprove ? (
                    <CheckCircle className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                  )}
                  <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    {processingResult.validationReport.canApprove ? 'Ready to Export' : 'Review Required'}
                  </span>
                </div>
                <div className="text-xs space-y-1" style={{ color: 'var(--text-muted)' }}>
                  <p>{processingResult.validationReport.errors.length} errors, {processingResult.validationReport.warnings.length} warnings</p>
                  {processingResult.validationReport.dailyHoursIssues > 0 && (
                    <p className="text-amber-400">{processingResult.validationReport.dailyHoursIssues} days not at 8 hours</p>
                  )}
                  {processingResult.validationReport.unmappedTaskIds > 0 && (
                    <p className="text-amber-400">{processingResult.validationReport.unmappedTaskIds} tasks without Task ID</p>
                  )}
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={async () => {
                try {
                  await saveDraft()
                  toast({ title: 'Draft Saved', description: 'Your timesheet draft has been saved.' })
                } catch (err: any) {
                  toast({ variant: 'destructive', title: 'Save Failed', description: err.message })
                }
              }} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl" style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                <Save className="w-4 h-4" />
                <span className="font-medium text-sm">Save Draft</span>
              </button>
              <button
                onClick={handleExport}
                disabled={isExporting || !canExport}
                title={!canExport ? 'You do not have permission to export' : undefined}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: canExport ? 'var(--accent)' : 'var(--hover)', color: canExport ? 'var(--accent-fg)' : 'var(--text-muted)' }}
              >
                {!canExport ? <Lock className="w-4 h-4" /> : isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span className="font-medium text-sm">{isExporting ? 'Exporting...' : 'Download Excel'}</span>
              </button>
            </div>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      <StepIndicator steps={steps} currentStep={currentStep} onStepClick={setStep} />
      
      <GlassCard className="p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {renderStepContent()}
          </motion.div>
        </AnimatePresence>
      </GlassCard>

      <div className="flex items-center justify-between">
        <button
          onClick={prevStep}
          disabled={currentStep === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-xl disabled:opacity-40"
          style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm font-medium">Back</span>
        </button>

        {currentStep < steps.length - 1 && (
          <button
            onClick={handleNext}
            disabled={!canProceed() || isProcessing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl disabled:opacity-40"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <span className="text-sm font-medium">
              {currentStep === 2 && !processingResult ? 'Process' : currentStep === 4 ? 'Apply & Continue' : 'Next'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}
