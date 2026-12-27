// src/modules/QAWeeklyReport/components/ReleaseBugStatus/index.tsx
// Release Bug Status — sculptural minimal drag-drop Excel upload + analytics display.

import React, { useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, FileSpreadsheet, X, CheckCircle, AlertTriangle,
  Bug, BarChart3, Sparkles, Trash2, RefreshCw, ListTree,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { parseReleaseBugFile } from './parser'
import { parseTaskWiseFile } from './taskWiseParser'
import type { ReleaseBugAnalytics } from './types'
import type { TaskWiseAnalytics } from './taskWiseTypes'

export type { ReleaseBugAnalytics } from './types'
export type { TaskWiseAnalytics } from './taskWiseTypes'

type ViewMode = 'release-bug' | 'task-wise'

interface ReleaseBugStatusProps {
  analytics: ReleaseBugAnalytics | null
  onChange: (analytics: ReleaseBugAnalytics | null) => void
  taskWiseAnalytics?: TaskWiseAnalytics | null
  onTaskWiseChange?: (analytics: TaskWiseAnalytics | null) => void
  sectionVisibility?: Record<string, boolean>
}

function MetricStat({ label, value, suffix, toneClass }: {
  label: string; value: number | string; suffix?: string; toneClass?: string
}) {
  return (
    <div className="leading-none">
      <span className={cn('block text-[22px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white', toneClass)}>
        {value}{suffix}
      </span>
      <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
        {label}
      </span>
    </div>
  )
}

function StatusTable({ data }: { data: { status: string; count: number }[] }) {
  return (
    <div className="rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-white/80 dark:bg-[#0B111E]/55 overflow-hidden">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-[#F6F8FB]/90 dark:bg-white/[0.03] border-b border-[#E5EAF0] dark:border-white/[0.07]">
            <th className="text-left py-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">Status</th>
            <th className="text-right py-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">Count</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF2F6] dark:divide-white/[0.05]">
          {data.map((row) => (
            <tr key={row.status} className="hover:bg-[#F8FAFC] dark:hover:bg-white/[0.025] transition-colors">
              <td className="py-2 px-3.5 font-medium text-[#1E293B] dark:text-slate-200">{row.status}</td>
              <td className="py-2 px-3.5 text-right font-semibold tabular-nums text-[#142B4A] dark:text-white">{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ReleaseBugStatus({ analytics, onChange, taskWiseAnalytics, onTaskWiseChange, sectionVisibility }: ReleaseBugStatusProps) {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (taskWiseAnalytics && !analytics) return 'task-wise'
    return 'release-bug'
  })

  const [, setUploadedFile] = useState<File | null>(null)
  const [showTaskWiseAlert, setShowTaskWiseAlert] = useState(false)
  const [showReleaseBugAlert, setShowReleaseBugAlert] = useState(false)

  const isReleaseBugToggleOn = sectionVisibility?.show_releaseBugStatus !== false
  const isTaskWiseToggleOn = sectionVisibility?.show_taskWiseStatus === true

  const ACCEPTED_EXT = ['.xlsx', '.xls', '.csv']

  const processFile = useCallback(async (file: File, mode: ViewMode) => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!ACCEPTED_EXT.includes(ext)) {
      setError('Unsupported file type. Please upload .xlsx, .xls, or .csv')
      return
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('File too large. Maximum 50MB.')
      return
    }

    setError(null)
    setIsProcessing(true)

    try {
      const [releaseBugResult, taskWiseResult] = await Promise.all([
        parseReleaseBugFile(file).catch(() => null),
        parseTaskWiseFile(file).catch(() => null)
      ])

      if (releaseBugResult) onChange(releaseBugResult)
      if (taskWiseResult) onTaskWiseChange?.(taskWiseResult)

      if (mode === 'release-bug' && releaseBugResult) {
        toast({ title: 'Bug Report Analyzed', description: `${releaseBugResult.rawRowCount} defects processed from ${file.name}` })
      } else if (mode === 'task-wise' && taskWiseResult) {
        toast({ title: 'Task Status Analyzed', description: `${taskWiseResult.rawRowCount} records processed from ${file.name}` })
      } else {
        toast({ title: 'File Analyzed', description: `Data processed from ${file.name}` })
      }

      setUploadedFile(file)
    } catch (err: any) {
      setError(err.message)
      toast({ variant: 'destructive', title: 'Parse Failed', description: err.message })
    } finally {
      setIsProcessing(false)
    }
  }, [onChange, onTaskWiseChange, toast])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file, viewMode)
  }, [processFile, viewMode])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file, viewMode)
    e.target.value = ''
  }, [processFile, viewMode])

  const handleRemove = () => {
    onChange(null)
    onTaskWiseChange?.(null)
    setUploadedFile(null)
    setError(null)
  }

  const handleViewModeChange = async (newMode: ViewMode) => {
    setViewMode(newMode)
    if (newMode === 'task-wise' && !isTaskWiseToggleOn) {
      setShowTaskWiseAlert(true)
    } else if (newMode === 'release-bug' && !isReleaseBugToggleOn) {
      setShowReleaseBugAlert(true)
    }
  }

  const hasData = analytics || taskWiseAnalytics
  const currentFileName = analytics?.uploadedFileName || taskWiseAnalytics?.uploadedFileName
  const currentRowCount = analytics?.rawRowCount || taskWiseAnalytics?.rawRowCount
  const currentUploadedAt = analytics?.uploadedAt || taskWiseAnalytics?.uploadedAt

  return (
    <section
      aria-label="Release Bug Status"
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Task-Wise Status Alert Popup */}
      <AnimatePresence>
        {showTaskWiseAlert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowTaskWiseAlert(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="mx-4 max-w-md p-6 rounded-[24px] border border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-[#111827] shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#142B4A]/[0.07] dark:bg-[#7898BA]/15">
                  <AlertTriangle className="w-5 h-5 text-[#142B4A] dark:text-[#9EB8D4]" />
                </div>
                <h3 className="text-base font-semibold text-[#111827] dark:text-white">Important Notice</h3>
              </div>
              <p className="text-sm leading-relaxed mb-3 text-[#475569] dark:text-slate-300">
                Toggle ON &quot;<span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Task-Wise Status Breakdown</span>&quot; in Dashboard Display Sections to see the data Task Wise in the Website.
              </p>
              <p className="text-sm leading-relaxed mb-5 text-[#475569] dark:text-slate-300">
                Toggle OFF the &quot;<span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Release Bug Status</span>&quot; to avoid Duplication once Toggle ON &quot;<span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Task-Wise Status Breakdown</span>&quot;.
              </p>
              <button
                type="button"
                onClick={() => setShowTaskWiseAlert(false)}
                className="w-full py-2.5 rounded-full text-sm font-semibold bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] hover:opacity-90 transition-opacity cursor-pointer"
              >
                OK
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Release Bug Status Alert Popup */}
      <AnimatePresence>
        {showReleaseBugAlert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowReleaseBugAlert(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="mx-4 max-w-md p-6 rounded-[24px] border border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-[#111827] shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#142B4A]/[0.07] dark:bg-[#7898BA]/15">
                  <AlertTriangle className="w-5 h-5 text-[#142B4A] dark:text-[#9EB8D4]" />
                </div>
                <h3 className="text-base font-semibold text-[#111827] dark:text-white">Important Notice</h3>
              </div>
              <p className="text-sm leading-relaxed mb-3 text-[#475569] dark:text-slate-300">
                Toggle ON &quot;<span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Release Bug Status</span>&quot; in Dashboard Display Sections to see the Bug Status in the Website.
              </p>
              <p className="text-sm leading-relaxed mb-5 text-[#475569] dark:text-slate-300">
                Toggle OFF the &quot;<span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Task-Wise Status Breakdown</span>&quot; to avoid Duplication once Toggle ON &quot;<span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Release Bug Status</span>&quot;.
              </p>
              <button
                type="button"
                onClick={() => setShowReleaseBugAlert(false)}
                className="w-full py-2.5 rounded-full text-sm font-semibold bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] hover:opacity-90 transition-opacity cursor-pointer"
              >
                OK
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Editorial Header */}
      <div className="relative flex items-start justify-between gap-3 pb-3.5 border-b border-[#E5EAF0]/90 dark:border-white/[0.07] flex-wrap">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
            Defect &amp; Tracker Ingestion
          </span>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white flex items-center gap-2">
            {viewMode === 'release-bug' ? 'Release Bug Status' : 'Task-Wise Status'}
          </h3>
          <p className="text-[11.5px] mt-0.5 text-[#64748B] dark:text-slate-400">
            Upload defect/task tracker and select view type to generate analytics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Minimal Pill View Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-[#F4F7FA]/90 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => handleViewModeChange('release-bug')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                viewMode === 'release-bug'
                  ? 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
              )}
            >
              <Bug className="w-3 h-3" />
              Release Bug
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('task-wise')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                viewMode === 'task-wise'
                  ? 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
              )}
            >
              <ListTree className="w-3 h-3" />
              Task-Wise
            </button>
          </div>

          {hasData && (
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.04] text-[11px] font-medium text-[#64748B] hover:text-rose-600 hover:border-rose-200 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Remove
            </button>
          )}
        </div>
      </div>

      {/* Serene Minimal Upload Dropzone */}
      {!hasData && (
        <div
          onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'relative border border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-200',
            isDragging
              ? 'border-[#7898BA] bg-[#EEF3F9]/80 dark:bg-[#7898BA]/10'
              : 'border-[#D5DFEC] dark:border-white/[0.12] bg-[#F8FAFC]/70 dark:bg-white/[0.02] hover:border-[#7898BA] hover:bg-[#F4F7FA]/80 dark:hover:bg-white/[0.035]',
            isProcessing && 'pointer-events-none opacity-60'
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleFileSelect}
          />

          {isProcessing ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-2.5">
              <RefreshCw className="w-7 h-7 animate-spin text-[#142B4A] dark:text-[#7898BA]" />
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-300">Analyzing spreadsheet…</span>
            </motion.div>
          ) : (
            <>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[#142B4A]/[0.06] dark:bg-[#7898BA]/15 text-[#142B4A] dark:text-[#9EB8D4]">
                <Upload className="w-5 h-5" />
              </div>
              <div className="text-center">
                <p className="text-[13px] font-semibold text-[#111827] dark:text-white">
                  Drag &amp; Drop Excel File
                </p>
                <p className="text-[11.5px] mt-0.5 text-[#64748B] dark:text-slate-400">
                  or click to <span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Browse</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                {ACCEPTED_EXT.map(ext => (
                  <span
                    key={ext}
                    className="px-2.5 py-0.5 rounded-full text-[9.5px] font-semibold uppercase tracking-wider border border-[#E5EAF0] dark:border-white/10 bg-white dark:bg-white/[0.04] text-[#7B8492] dark:text-slate-400"
                  >
                    {ext}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20"
          >
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span>
            <button type="button" onClick={() => setError(null)} className="ml-auto text-rose-500 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Uploaded File Pill */}
      {hasData && (
        <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-[#F8FAFC]/85 dark:bg-white/[0.03]">
          <FileSpreadsheet className="w-4.5 h-4.5 text-[#142B4A] dark:text-[#9EB8D4] shrink-0" style={{ width: 18, height: 18 }} />
          <div className="flex-1 min-w-0">
            <span className="text-xs font-semibold block truncate text-[#111827] dark:text-white">{currentFileName}</span>
            <span className="text-[10.5px] text-[#7B8492] dark:text-slate-400">
              {currentRowCount} {viewMode === 'release-bug' ? 'defects' : 'records'} · Uploaded {currentUploadedAt ? new Date(currentUploadedAt).toLocaleString() : ''}
            </span>
          </div>
          <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
        </div>
      )}

      {/* Release Bug Status Analytics Display */}
      {viewMode === 'release-bug' && analytics && (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Release Health */}
            <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025]">
              <span className="text-xl">{analytics.releaseHealth.emoji}</span>
              <div>
                <span className={cn('text-xs font-semibold', analytics.releaseHealth.color)}>{analytics.releaseHealth.label}</span>
                <span className="text-[10.5px] block text-[#7B8492] dark:text-slate-400">Release Health Score: {analytics.releaseHealth.score}%</span>
              </div>
            </div>

            {/* Quiet Editorial Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-3 border-y border-[#EEF2F6] dark:border-white/[0.06]">
              <MetricStat label="Total Bugs" value={analytics.metrics.totalBugs} />
              <MetricStat label="Closed" value={analytics.metrics.completedBugs} toneClass="text-emerald-600 dark:text-emerald-400" />
              <MetricStat label="Open" value={analytics.metrics.openBugs} toneClass="text-rose-600 dark:text-rose-400" />
              <MetricStat label="Closure %" value={analytics.metrics.closurePercentage.toFixed(1)} suffix="%" />
              <MetricStat label="Deferred" value={analytics.metrics.deferredBugs} toneClass="text-amber-600 dark:text-amber-400" />
            </div>

            {/* Status Table */}
            <div>
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400 mb-2 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5" /> Status Distribution
              </h4>
              <StatusTable data={analytics.statusDistribution} />
            </div>

            {(analytics.severityDistribution.length > 0 || analytics.priorityDistribution.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {analytics.severityDistribution.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400 mb-2">Severity</h4>
                    <StatusTable data={analytics.severityDistribution.map(s => ({ status: s.severity, count: s.count }))} />
                  </div>
                )}
                {analytics.priorityDistribution.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400 mb-2">Priority</h4>
                    <StatusTable data={analytics.priorityDistribution.map(p => ({ status: p.priority, count: p.count }))} />
                  </div>
                )}
              </div>
            )}

            {/* AI Executive Summary */}
            <div className="p-4 rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-[#F8FAFC]/80 dark:bg-white/[0.025]">
              <div className="flex items-center gap-2 mb-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#142B4A] dark:text-[#9EB8D4]" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#142B4A] dark:text-[#9EB8D4]">AI Executive Summary</span>
              </div>
              <p className="text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                {analytics.aiSummary}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Task-Wise Status Analytics Display */}
      {viewMode === 'task-wise' && taskWiseAnalytics && (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-[#EEF2F6] dark:border-white/[0.06]">
              <MetricStat label="Total Records" value={taskWiseAnalytics.rawRowCount} />
              <MetricStat label="Unique Parents" value={taskWiseAnalytics.uniqueParents} />
              <MetricStat label="Unique Statuses" value={taskWiseAnalytics.uniqueStatuses?.length || 0} toneClass="text-emerald-600 dark:text-emerald-400" />
              <MetricStat label="Blank Parents" value={taskWiseAnalytics.validation?.blankParentCount || 0} toneClass="text-amber-600 dark:text-amber-400" />
            </div>

            {taskWiseAnalytics.overallStatus?.length > 0 && (
              <div>
                <h4 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" /> Overall Status Summary
                </h4>
                <StatusTable data={taskWiseAnalytics.overallStatus.map(s => ({ status: s.status, count: s.count }))} />
              </div>
            )}

            {taskWiseAnalytics.parentWiseStatus?.length > 0 && (
              <div>
                <h4 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <ListTree className="w-3.5 h-3.5" /> Parent-Wise Status ({taskWiseAnalytics.parentWiseStatus.length} parents)
                </h4>
                <div className="rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-white/80 dark:bg-[#0B111E]/55 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-[#F6F8FB]/90 dark:bg-white/[0.03] border-b border-[#E5EAF0] dark:border-white/[0.07]">
                        <th className="text-left py-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">Parent</th>
                        <th className="text-right py-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F6] dark:divide-white/[0.05]">
                      {taskWiseAnalytics.parentWiseStatus.slice(0, 5).map((row) => (
                        <tr key={row.parent} className="hover:bg-[#F8FAFC] dark:hover:bg-white/[0.025] transition-colors">
                          <td className="py-2 px-3.5 font-medium truncate max-w-[200px] text-[#1E293B] dark:text-slate-200" title={row.parent}>{row.parent}</td>
                          <td className="py-2 px-3.5 text-right font-semibold tabular-nums text-[#142B4A] dark:text-white">{row.total}</td>
                        </tr>
                      ))}
                      {taskWiseAnalytics.parentWiseStatus.length > 5 && (
                        <tr>
                          <td colSpan={2} className="py-2 px-3.5 text-center text-[#94A3B8] dark:text-slate-500">
                            + {taskWiseAnalytics.parentWiseStatus.length - 5} more parents
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {taskWiseAnalytics.validation && (
              <div className={cn(
                'flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border',
                taskWiseAnalytics.validation.totalRecordsMatch
                  ? 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-500/20 dark:bg-emerald-500/[0.07]'
                  : 'border-amber-200/80 bg-amber-50/50 dark:border-amber-500/20 dark:bg-amber-500/[0.07]'
              )}>
                {taskWiseAnalytics.validation.totalRecordsMatch ? (
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                )}
                <span className={cn(
                  'text-xs font-medium',
                  taskWiseAnalytics.validation.totalRecordsMatch
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                )}>
                  Data Validation: {taskWiseAnalytics.validation.totalRecordsMatch ? 'Passed' : 'Check Required'}
                </span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </section>
  )
}
