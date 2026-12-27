// src/modules/QAWeeklyReport/components/TeamCapacity/TeamCapacityUpload.tsx
// Team Capacity Upload — sculptural minimal design matching QA Report studio sections.

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, Trash2, AlertTriangle, X, CheckCircle,
  FileSpreadsheet, RefreshCw,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { parseTeamCapacityExcel, validateCapacityData } from '../../utils/capacityParser'
import {
  classifyCapacityFailure,
  emitCapacityFetchSignal,
  subscribeCapacityFetchSignal,
} from '../../utils/capacityFetchBus'
import type { TeamCapacityData } from '../../types/teamCapacity'
import {
  calculateCapacityStats,
  getMembersWithUtilization,
  getUtilizationColor,
} from '../../types/teamCapacity'
import { cn } from '@/lib/utils'

interface TeamCapacityUploadProps {
  capacityData: TeamCapacityData | null
  onChange: (data: TeamCapacityData | null) => void
}

function EditorialStat({ label, value, valueColor }: { label: string; value: number | string; valueColor?: string }) {
  return (
    <div className="leading-none">
      <span
        className="block text-[22px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white"
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value}
      </span>
      <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
        {label}
      </span>
    </div>
  )
}

export function TeamCapacityUpload({ capacityData, onChange }: TeamCapacityUploadProps) {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)
  const replaceBtnRef = useRef<HTMLButtonElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [highlight, setHighlight] = useState(false)

  const displayData = useMemo(() => {
    if (!capacityData || !Array.isArray(capacityData.members)) return null
    return { ...capacityData, stats: calculateCapacityStats(capacityData.members) }
  }, [capacityData])

  const membersWithUtil = useMemo(
    () => (displayData ? getMembersWithUtilization(displayData.members) : []),
    [displayData],
  )

  const avgUtil = displayData?.stats.average_utilization_percent ?? displayData?.stats.estimated_capacity_percent ?? 0
  const utilColor = avgUtil >= 95 ? '#10b981' : avgUtil >= 80 ? '#22c55e' : avgUtil >= 60 ? '#f59e0b' : '#3b82f6'

  const ACCEPTED_EXT = ['.xlsx', '.xls']

  const processFile = useCallback(async (file: File) => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!ACCEPTED_EXT.includes(ext)) {
      setError('Unsupported file type. Please upload .xlsx or .xls')
      emitCapacityFetchSignal({ kind: 'fetch-error', reason: 'parse', detail: 'Unsupported file type' })
      return
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('File too large. Maximum 50MB.')
      emitCapacityFetchSignal({ kind: 'fetch-error', reason: 'parse', detail: 'File too large' })
      return
    }

    setError(null)
    setIsProcessing(true)
    emitCapacityFetchSignal({ kind: 'fetch-start', fileName: file.name })

    try {
      const result = await parseTeamCapacityExcel(file)
      const validation = validateCapacityData(result)

      if (!validation.valid) {
        throw new Error(validation.errors.join(', '))
      }
      if (!result.stats || !Array.isArray(result.members)) {
        throw new Error('Parsed capacity data is incomplete. Please check the Excel format.')
      }

      onChange(result)
      emitCapacityFetchSignal({
        kind: 'fetch-success',
        fileName: file.name,
        count: result.members.length,
      })
      toast({
        title: 'Team Capacity Loaded',
        description: `${result.members.length} team members processed from ${file.name}`,
      })
    } catch (err: any) {
      const message = err?.message || 'An unexpected error occurred while parsing the file.'
      setError(message)
      emitCapacityFetchSignal({
        kind: 'fetch-error',
        reason: classifyCapacityFailure(message),
        detail: message,
      })
      toast({
        variant: 'destructive',
        title: 'Parse Failed',
        description: message,
      })
    } finally {
      setIsProcessing(false)
    }
  }, [onChange, toast])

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
    onChange(null)
    setError(null)
  }

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  useEffect(() => {
    return subscribeCapacityFetchSignal(signal => {
      if (signal.kind !== 'focus-upload') return

      try {
        cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } catch {
        cardRef.current?.scrollIntoView()
      }

      setHighlight(true)
      window.setTimeout(() => {
        const target = dropZoneRef.current ?? replaceBtnRef.current
        target?.focus({ preventScroll: true })
      }, 420)
      window.setTimeout(() => setHighlight(false), 2800)
    })
  }, [])

  return (
    <section
      ref={cardRef}
      id="team-capacity-overview"
      aria-label="Team Capacity Overview"
      className={cn(
        'relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4 transition-all',
        highlight && 'border-[#7898BA] ring-4 ring-[#7898BA]/20'
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleFileSelect}
      />

      {/* Minimal Editorial Header */}
      <div className="relative flex items-start justify-between gap-3 pb-3.5 border-b border-[#E5EAF0]/90 dark:border-white/[0.07] flex-wrap">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
            Weekly Hours • Capacity
          </span>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
            Team Capacity Overview
          </h3>
          <p className="text-[11.5px] mt-0.5 text-[#64748B] dark:text-slate-400">
            Upload team hours to track QA testing capacity and availability for the week.
          </p>
        </div>

        {capacityData && (
          <div className="flex items-center gap-2">
            <button
              ref={replaceBtnRef}
              type="button"
              onClick={openFilePicker}
              disabled={isProcessing}
              title="Upload a new Team Capacity Overview file"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-[#142B4A] dark:text-slate-200 hover:border-[#7898BA] hover:bg-[#F2F6FA] dark:hover:bg-white/10 transition-all disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer"
            >
              {isProcessing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
              Replace File
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-white/[0.04] text-[11px] font-medium text-[#64748B] hover:text-rose-600 hover:border-rose-200 dark:text-slate-400 dark:hover:text-rose-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Remove
            </button>
          </div>
        )}
      </div>

      {/* Serene Minimal Dropzone */}
      {!displayData && (
        <div
          ref={dropZoneRef}
          role="button"
          tabIndex={0}
          aria-label="Upload Team Capacity Overview Excel file"
          aria-busy={isProcessing}
          onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={openFilePicker}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              openFilePicker()
            }
          }}
          className={cn(
            'relative border border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA]',
            isDragging
              ? 'border-[#7898BA] bg-[#EEF3F9]/80 dark:bg-[#7898BA]/10'
              : 'border-[#D5DFEC] dark:border-white/[0.12] bg-[#F8FAFC]/70 dark:bg-white/[0.02] hover:border-[#7898BA] hover:bg-[#F4F7FA]/80 dark:hover:bg-white/[0.035]',
            isProcessing && 'pointer-events-none opacity-60'
          )}
        >
          {isProcessing ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-2.5">
              <RefreshCw className="w-7 h-7 animate-spin text-[#142B4A] dark:text-[#7898BA]" />
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-300">Processing team data…</span>
            </motion.div>
          ) : (
            <>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[#142B4A]/[0.06] dark:bg-[#7898BA]/15 text-[#142B4A] dark:text-[#9EB8D4]">
                <Upload className="w-5 h-5" />
              </div>
              <div className="text-center">
                <p className="text-[13px] font-semibold text-[#111827] dark:text-white">
                  Drag &amp; Drop Team Hours File
                </p>
                <p className="text-[11.5px] mt-0.5 text-[#64748B] dark:text-slate-400">
                  or click to <span className="font-semibold text-[#142B4A] dark:text-[#9EB8D4]">Browse Excel File</span>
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
              <p className="mt-1 text-[10.5px] text-center text-[#94A3B8] dark:text-slate-500 max-w-md">
                Expected columns: Employee Name, Logged Hours, Leave Hours, Effective Work, Available, Utilization Percentage
              </p>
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

      {/* Capacity Data Display */}
      <AnimatePresence>
        {displayData && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-[#F8FAFC]/85 dark:bg-white/[0.03]">
              <FileSpreadsheet className="w-4.5 h-4.5 text-[#142B4A] dark:text-[#9EB8D4] shrink-0" style={{ width: 18, height: 18 }} />
              <div className="flex-1 min-w-0">
                <span className="text-xs font-semibold block truncate text-[#111827] dark:text-white">
                  {displayData.file_name}
                </span>
                <span className="text-[10.5px] text-[#7B8492] dark:text-slate-400">
                  {displayData.members.length} team members
                  {displayData.period_start && ` · Period: ${displayData.period_start}`}
                </span>
              </div>
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
            </div>

            {/* Editorial Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-3 border-y border-[#EEF2F6] dark:border-white/[0.06]">
              <EditorialStat label="Avg Utilization" value={`${avgUtil}%`} valueColor={utilColor} />
              <EditorialStat
                label="Total Logged"
                value={`${displayData.stats.total_logged_hours ?? displayData.stats.average_hours * displayData.stats.total_members}h`}
              />
              <EditorialStat label="Total Team" value={displayData.stats.total_members} />
              <EditorialStat label="Available" value={displayData.stats.available} />
              <EditorialStat label="Leave Hours" value={`${displayData.stats.total_leave_hours ?? 0}h`} />
            </div>

            <p className="text-[10.5px] text-[#94A3B8] dark:text-slate-500">
              Utilization % from Excel when present, else (Logged ÷ Available) × 100
            </p>

            {/* Hairline-Divided Member Utilization Table */}
            {membersWithUtil.length > 0 && (
              <div className="rounded-2xl border border-[#E5EAF0] dark:border-white/[0.08] bg-white/80 dark:bg-[#0B111E]/55 overflow-hidden">
                <div className="grid grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr] gap-2 px-3.5 py-2.5 bg-[#F6F8FB]/90 dark:bg-white/[0.03] border-b border-[#E5EAF0] dark:border-white/[0.07] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8492] dark:text-slate-400">
                  <span>Employee</span>
                  <span className="text-right">Logged</span>
                  <span className="text-right">Available</span>
                  <span className="text-right">Util %</span>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-[#EEF2F6] dark:divide-white/[0.05]">
                  {membersWithUtil.map(m => (
                    <div
                      key={m.id}
                      className="grid grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr] gap-2 px-3.5 py-2 text-xs hover:bg-[#F8FAFC] dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <span className="truncate font-medium text-[#111827] dark:text-slate-100">
                        {m.name}
                      </span>
                      <span className="text-right tabular-nums text-[#64748B] dark:text-slate-400">
                        {m.logged_hours}h
                      </span>
                      <span className="text-right tabular-nums text-[#64748B] dark:text-slate-400">
                        {m.available_hours}h
                      </span>
                      <span
                        className="text-right tabular-nums font-semibold"
                        style={{ color: getUtilizationColor(m.utilization_percent) }}
                      >
                        {m.utilization_percent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
