// src/modules/QAWeeklyReport/components/TaskWiseStatusModal.tsx
// Interactive 3D Soft Modern Fintech Modal for Parent-Wise Status Breakdown

import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion'
import {
  X,
  LayoutGrid,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Search,
  ChevronDown,
  Layers,
  PieChart as PieChartIcon,
} from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import type { TaskWiseAnalytics } from './ReleaseBugStatus/taskWiseTypes'
import {
  PremiumTooltip,
  classicSubPanelClass,
  ClassicCardHeader,
  ClassicTabularLegend,
  classicColor,
  type ChartThemeId,
} from './report-preview/chartTheme'

interface TaskWiseStatusModalProps {
  isOpen: boolean
  onClose: () => void
  taskWiseStatus: TaskWiseAnalytics | null
  projectName: string
}

type ModalTab = 'parents' | 'analytics'

/** Soft Modern Fintech status color mapping */
function getFintechStatusColor(status: string, idx: number, theme: ChartThemeId): string {
  const s = (status || '').toLowerCase()
  if (['closed', 'done', 'completed', 'resolved', 'pass'].some(v => s.includes(v))) {
    return classicColor('emerald', theme)
  }
  if (['verified', 'fixed', 'ready'].some(v => s.includes(v))) {
    return classicColor('lime', theme)
  }
  if (['in progress', 'in-progress', 'wip', 'testing'].some(v => s.includes(v))) {
    return classicColor('lavender', theme)
  }
  if (['blocked', 'failed', 'rejected', 'reopen'].some(v => s.includes(v))) {
    return classicColor('rose', theme)
  }
  if (['deferred', 'on hold', 'pending', 'hold'].some(v => s.includes(v))) {
    return classicColor('amber', theme)
  }
  if (['open', 'new', 'active'].some(v => s.includes(v))) {
    return classicColor('violet', theme)
  }
  const palette: Array<'blue' | 'violet' | 'lavender' | 'amber' | 'sky' | 'rose'> = [
    'blue',
    'violet',
    'lavender',
    'amber',
    'sky',
    'rose',
  ]
  return classicColor(palette[idx % palette.length], theme)
}

export function TaskWiseStatusModal({
  isOpen,
  onClose,
  taskWiseStatus,
  projectName,
}: TaskWiseStatusModalProps) {
  useBodyScrollLock(isOpen)
  const { isDark } = useTheme()
  const chartTheme: ChartThemeId = isDark ? 'dark' : 'light'

  const [activeTab, setActiveTab] = useState<ModalTab>('parents')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({})

  // Subtle interactive 3D card tilt matching Soft Modern Fintech modals
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const springX = useSpring(mx, { stiffness: 180, damping: 24 })
  const springY = useSpring(my, { stiffness: 180, damping: 24 })
  const rotateX = useTransform(springY, [-0.5, 0.5], [2.4, -2.4])
  const rotateY = useTransform(springX, [-0.5, 0.5], [-2.4, 2.4])

  useEffect(() => {
    if (!isOpen) return
    setActiveTab('parents')
    setSearchQuery('')
    setStatusFilter('all')
    setExpandedParents({})
    mx.set(0)
    my.set(0)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose, mx, my])

  const statusColorMap = useMemo(() => {
    const map = new Map<string, string>()
    if (!taskWiseStatus) return map
    taskWiseStatus.uniqueStatuses.forEach((st, idx) => {
      map.set(st, getFintechStatusColor(st, idx, chartTheme))
    })
    return map
  }, [taskWiseStatus, chartTheme])

  const filteredParents = useMemo(() => {
    if (!taskWiseStatus) return []
    const q = searchQuery.trim().toLowerCase()
    return taskWiseStatus.parentWiseStatus.filter((p) => {
      const matchesSearch = !q || p.parent.toLowerCase().includes(q)
      const matchesStatus = statusFilter === 'all' || (p.statusCounts?.[statusFilter] || 0) > 0
      return matchesSearch && matchesStatus
    })
  }, [taskWiseStatus, searchQuery, statusFilter])

  const completedCount = useMemo(() => {
    if (!taskWiseStatus) return 0
    return taskWiseStatus.overallStatus.reduce((acc, item) => {
      const s = item.status.toLowerCase()
      if (['closed', 'done', 'completed', 'resolved', 'verified'].some(v => s.includes(v))) {
        return acc + item.count
      }
      return acc
    }, 0)
  }, [taskWiseStatus])

  const completionPct = taskWiseStatus && taskWiseStatus.rawRowCount > 0
    ? Math.round((completedCount / taskWiseStatus.rawRowCount) * 100)
    : 0

  const pieData = useMemo(() => {
    if (!taskWiseStatus) return []
    return taskWiseStatus.overallStatus
      .filter(s => s.count > 0)
      .map((s, idx) => ({
        name: s.status,
        value: s.count,
        hex: statusColorMap.get(s.status) || getFintechStatusColor(s.status, idx, chartTheme),
      }))
  }, [taskWiseStatus, statusColorMap, chartTheme])

  if (!taskWiseStatus) return null

  const toggleParent = (parent: string) => {
    setExpandedParents(prev => ({ ...prev, [parent]: !prev[parent] }))
  }

  const shellBg = isDark
    ? 'bg-[#121312] border-white/[0.09] shadow-[0_36px_90px_-16px_rgba(0,0,0,0.75)]'
    : 'bg-[#F2F2F0] border-black/[0.08] shadow-[0_32px_80px_-20px_rgba(17,17,17,0.22)]'

  const cardBg = isDark
    ? 'bg-[#161716] border-white/[0.07]'
    : 'bg-white border-black/[0.06] shadow-[0_2px_12px_rgba(17,17,17,0.03)]'

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5)
    my.set((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5)
  }

  const handleMouseLeave = () => {
    mx.set(0)
    my.set(0)
  }

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-md z-[100]"
            onClick={onClose}
          />

          <div
            className="fixed inset-0 z-[101] flex items-center justify-center p-4 sm:p-6 pointer-events-none"
            style={{ perspective: '1200px' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 24, rotateX: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 18, rotateX: -6 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              role="dialog"
              aria-modal="true"
              aria-label="Parent-Wise Status Breakdown"
              className="pointer-events-auto w-full max-w-4xl max-h-[88vh] flex flex-col"
            >
              <div
                className={`relative rounded-[32px] border overflow-hidden flex flex-col max-h-[88vh] ${shellBg}`}
                style={{ fontFamily: "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif" }}
              >
                {/* Soft organic ambient washes matching Soft Modern Fintech modals */}
                <div
                  className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full blur-3xl"
                  style={{
                    background: isDark
                      ? 'radial-gradient(circle, rgba(221,245,58,0.12) 0%, transparent 70%)'
                      : 'radial-gradient(circle, rgba(221,245,58,0.28) 0%, transparent 70%)',
                  }}
                />
                <div
                  className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full blur-3xl"
                  style={{
                    background: isDark
                      ? 'radial-gradient(circle, rgba(158,176,120,0.1) 0%, transparent 70%)'
                      : 'radial-gradient(circle, rgba(214,156,166,0.2) 0%, transparent 70%)',
                  }}
                />

                {/* Header */}
                <div
                  className={`relative z-10 shrink-0 flex items-center justify-between gap-4 px-6 py-5 border-b ${
                    isDark ? 'border-white/[0.07]' : 'border-black/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <motion.div
                      initial={{ scale: 0.8, rotate: -10 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.08 }}
                      className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'border-white/[0.14] bg-[#1E201E] text-[#DDF53A]'
                          : 'border-black/[0.1] bg-white text-[#111111]'
                      }`}
                    >
                      <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.75} />
                    </motion.div>
                    <div className="min-w-0">
                      <span className={`text-[10px] font-semibold uppercase tracking-[0.18em] block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                        Parent-Wise Matrix
                      </span>
                      <h2 className={`text-xl sm:text-2xl font-semibold tracking-tight truncate ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                        Parent-Wise Status Breakdown
                      </h2>
                      <p className={`text-xs truncate ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                        {projectName} · {taskWiseStatus.rawRowCount} records · {taskWiseStatus.uniqueParents} parents
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums"
                      style={{ backgroundColor: '#DDF53A', color: '#111111' }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#111111]" />
                      {completionPct}% Closed/Done
                    </span>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={onClose}
                      aria-label="Close"
                      className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                        isDark
                          ? 'border-white/[0.1] bg-[#1E201E] text-[#A8A8A0] hover:text-[#F5F5F3]'
                          : 'border-black/[0.08] bg-white text-[#5C5C56] hover:text-[#111111]'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </motion.button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="relative z-10 flex-1 overflow-y-auto p-6 space-y-5">
                  {/* Source File Strip */}
                  {taskWiseStatus.uploadedFileName && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                          isDark
                            ? 'bg-white/[0.05] border-white/[0.08] text-[#B5B5AD]'
                            : 'bg-white border-black/[0.07] text-[#4E4E48]'
                        }`}
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: classicColor('emerald', chartTheme) }} />
                        <span className="truncate max-w-[280px]">{taskWiseStatus.uploadedFileName}</span>
                        {taskWiseStatus.uploadedAt && (
                          <span className={isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}>
                            · {new Date(taskWiseStatus.uploadedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Animated Bento Overview Row */}
                  <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-4">
                    {/* Status Distribution Mix Card */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 }}
                      className={`rounded-[24px] border p-5 flex flex-col justify-between gap-4 ${cardBg}`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <div>
                          <span className={`text-[11px] font-medium block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                            Status Distribution Mix
                          </span>
                          <div className="flex items-baseline gap-2 mt-1">
                            <span className={`text-3xl font-bold tabular-nums tracking-tight ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                              {taskWiseStatus.rawRowCount}
                            </span>
                            <span className={`text-xs ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                              total items
                            </span>
                          </div>
                        </div>
                        <span className={`text-xs font-semibold tabular-nums ${isDark ? 'text-[#9EB078]' : 'text-[#5C6B3F]'}`}>
                          {taskWiseStatus.uniqueParents} parent groups
                        </span>
                      </div>

                      {/* Animated Segmented Bar */}
                      <div className={`h-3 w-full rounded-full overflow-hidden flex gap-0.5 p-0.5 ${isDark ? 'bg-white/[0.06]' : 'bg-[#F2F2F0]'}`}>
                        {taskWiseStatus.overallStatus.map((s, idx) => {
                          if (s.count <= 0) return null
                          const pct = taskWiseStatus.rawRowCount > 0 ? (s.count / taskWiseStatus.rawRowCount) * 100 : 0
                          const color = statusColorMap.get(s.status) || getFintechStatusColor(s.status, idx, chartTheme)
                          return (
                            <motion.div
                              key={s.status}
                              title={`${s.status}: ${s.count}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.max(pct, 2)}%` }}
                              transition={{ duration: 0.7, delay: 0.1 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: color }}
                            />
                          )
                        })}
                      </div>

                      {/* Compact Filter Pills */}
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('all')
                            setActiveTab('parents')
                          }}
                          style={
                            statusFilter === 'all'
                              ? isDark
                                ? { backgroundColor: '#DDF53A', color: '#111111', borderColor: '#DDF53A' }
                                : { backgroundColor: '#111111', color: '#FFFFFF', borderColor: '#111111' }
                              : undefined
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer ${
                            statusFilter === 'all'
                              ? 'font-semibold'
                              : isDark
                                ? 'bg-white/[0.04] border-white/[0.08] text-[#A8A8A0] hover:border-white/[0.2]'
                                : 'bg-[#F7F7F5] border-black/[0.06] text-[#5C5C56] hover:border-black/[0.2]'
                          }`}
                        >
                          All ({taskWiseStatus.rawRowCount})
                        </button>
                        {taskWiseStatus.overallStatus.slice(0, 6).map((s, idx) => {
                          const active = statusFilter === s.status
                          const color = statusColorMap.get(s.status) || getFintechStatusColor(s.status, idx, chartTheme)
                          return (
                            <button
                              key={s.status}
                              type="button"
                              onClick={() => {
                                setStatusFilter(active ? 'all' : s.status)
                                setActiveTab('parents')
                              }}
                              style={
                                active
                                  ? isDark
                                    ? { backgroundColor: '#DDF53A', color: '#111111', borderColor: '#DDF53A' }
                                    : { backgroundColor: '#111111', color: '#FFFFFF', borderColor: '#111111' }
                                  : undefined
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer ${
                                active
                                  ? 'font-semibold'
                                  : isDark
                                    ? 'bg-white/[0.04] border-white/[0.08] text-[#A8A8A0] hover:border-white/[0.2]'
                                    : 'bg-[#F7F7F5] border-black/[0.06] text-[#5C5C56] hover:border-black/[0.2]'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                              <span>{s.status}</span>
                              <span className="font-bold tabular-nums opacity-80">{s.count}</span>
                            </button>
                          )
                        })}
                      </div>
                    </motion.div>

                    {/* Summary Metrics Grid */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.14 }}
                      className={`rounded-[24px] border p-5 grid grid-cols-2 gap-3 ${cardBg}`}
                    >
                      {[
                        {
                          label: 'Records',
                          value: taskWiseStatus.rawRowCount,
                          tone: isDark ? 'text-[#F5F5F3]' : 'text-[#111111]',
                        },
                        {
                          label: 'Unique Parents',
                          value: taskWiseStatus.uniqueParents,
                          tone: isDark ? 'text-[#DDF53A]' : 'text-[#111111]',
                        },
                        {
                          label: 'Statuses',
                          value: taskWiseStatus.uniqueStatuses?.length || 0,
                          tone: isDark ? 'text-[#9EB078]' : 'text-[#5C6B3F]',
                        },
                        {
                          label: 'Blank Parents',
                          value: taskWiseStatus.validation?.blankParentCount || 0,
                          tone: (taskWiseStatus.validation?.blankParentCount || 0) > 0
                            ? isDark ? 'text-[#E48E70]' : 'text-[#C85E47]'
                            : isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]',
                        },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className={`rounded-2xl px-3.5 py-3 border ${
                            isDark ? 'bg-[#1E201E] border-white/[0.06]' : 'bg-[#F7F7F5] border-black/[0.05]'
                          }`}
                        >
                          <span className={`text-[10px] font-medium block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                            {kpi.label}
                          </span>
                          <span className={`text-2xl font-bold tabular-nums tracking-tight mt-0.5 block ${kpi.tone}`}>
                            {kpi.value}
                          </span>
                        </div>
                      ))}
                    </motion.div>
                  </div>

                  {/* Toolbar: Tabs + Search */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className={`inline-flex items-center p-1 rounded-full border self-start ${
                      isDark ? 'bg-[#161716] border-white/[0.08]' : 'bg-white border-black/[0.07]'
                    }`}>
                      {([
                        { id: 'parents' as const, label: 'Parent Matrix', icon: Layers, count: filteredParents.length },
                        { id: 'analytics' as const, label: 'Status Mix & Audit', icon: PieChartIcon },
                      ]).map((tab) => {
                        const Icon = tab.icon
                        const active = activeTab === tab.id
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            style={
                              active
                                ? isDark
                                  ? { backgroundColor: '#DDF53A', color: '#111111' }
                                  : { backgroundColor: '#111111', color: '#FFFFFF' }
                                : undefined
                            }
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                              active
                                ? 'font-semibold'
                                : isDark
                                  ? 'text-[#9E9E96] hover:text-[#F5F5F3]'
                                  : 'text-[#6E6E68] hover:text-[#111111]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{tab.label}</span>
                            {tab.count !== undefined && (
                              <span
                                style={
                                  active
                                    ? isDark
                                      ? { backgroundColor: 'rgba(17,17,17,0.16)', color: '#111111' }
                                      : { backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }
                                    : undefined
                                }
                                className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${
                                  active
                                    ? ''
                                    : isDark ? 'bg-white/[0.08] text-[#B5B5AD]' : 'bg-[#F2F2F0] text-[#5C5C56]'
                                }`}
                              >
                                {tab.count}
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>

                    {activeTab === 'parents' && (
                      <div
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-full border sm:w-64 ${
                          isDark
                            ? 'bg-[#161716] border-white/[0.08] focus-within:border-[#DDF53A]/45'
                            : 'bg-white border-black/[0.08] focus-within:border-[#111111]/40'
                        }`}
                      >
                        <Search className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`} />
                        <input
                          type="text"
                          placeholder="Search parents..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className={`flex-1 bg-transparent text-xs focus:outline-none ${
                            isDark ? 'text-[#F5F5F3] placeholder:text-[#787872]' : 'text-[#111111] placeholder:text-[#8C8C87]'
                          }`}
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className={`p-0.5 rounded-full cursor-pointer ${isDark ? 'text-[#8C8C84] hover:text-white' : 'text-[#7A7A73] hover:text-black'}`}
                            aria-label="Clear search"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tab Panels */}
                  <AnimatePresence mode="wait">
                    {activeTab === 'parents' ? (
                      <motion.div
                        key="tab-parents"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-2.5"
                      >
                        {filteredParents.map((parent, idx) => {
                          const isExpanded = !!expandedParents[parent.parent]
                          return (
                            <motion.div
                              key={parent.parent}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: Math.min(idx * 0.025, 0.25) }}
                              whileHover={{
                                y: -2,
                                scale: 1.005,
                                transition: { type: 'spring', stiffness: 320, damping: 24 },
                              }}
                              className={`rounded-[20px] border overflow-hidden transition-shadow duration-200 ${
                                isDark
                                  ? 'bg-[#161716] border-white/[0.08] hover:border-[#DDF53A]/35 hover:shadow-[0_14px_32px_-12px_rgba(0,0,0,0.65)]'
                                  : 'bg-white border-black/[0.06] hover:border-black/[0.15] hover:shadow-[0_14px_32px_-12px_rgba(17,17,17,0.12)]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleParent(parent.parent)}
                                className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <div
                                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold tabular-nums shrink-0"
                                    style={{
                                      backgroundColor: isExpanded ? '#DDF53A' : (isDark ? '#1E201E' : '#F2F2F0'),
                                      color: isExpanded ? '#111111' : (isDark ? '#F5F5F3' : '#111111'),
                                    }}
                                  >
                                    {parent.total}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <span
                                      className={`text-sm font-semibold block truncate ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}
                                      title={parent.parent}
                                    >
                                      {parent.parent}
                                    </span>
                                    {/* Mini proportional status bar per parent */}
                                    <div className={`mt-1.5 h-1.5 w-full max-w-[220px] rounded-full overflow-hidden flex gap-[1px] ${isDark ? 'bg-white/[0.06]' : 'bg-[#EFEFEA]'}`}>
                                      {taskWiseStatus.uniqueStatuses.map((st, sIdx) => {
                                        const cnt = parent.statusCounts?.[st] || 0
                                        if (cnt <= 0 || parent.total <= 0) return null
                                        const wPct = (cnt / parent.total) * 100
                                        const clr = statusColorMap.get(st) || getFintechStatusColor(st, sIdx, chartTheme)
                                        return (
                                          <div
                                            key={st}
                                            style={{ width: `${wPct}%`, backgroundColor: clr }}
                                            className="h-full first:rounded-l-full last:rounded-r-full"
                                          />
                                        )
                                      })}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 justify-end">
                                  <div className="hidden md:flex items-center gap-1.5">
                                    {taskWiseStatus.uniqueStatuses.slice(0, 4).map((status, sIdx) => {
                                      const count = parent.statusCounts?.[status] || 0
                                      if (count === 0) return null
                                      const clr = statusColorMap.get(status) || getFintechStatusColor(status, sIdx, chartTheme)
                                      return (
                                        <span
                                          key={status}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums border"
                                          style={{
                                            backgroundColor: `${clr}18`,
                                            borderColor: `${clr}38`,
                                            color: isDark ? '#F5F5F3' : '#111111',
                                          }}
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: clr }} />
                                          {status}: {count}
                                        </span>
                                      )
                                    })}
                                  </div>
                                  <motion.span
                                    animate={{ rotate: isExpanded ? 180 : 0 }}
                                    transition={{ duration: 0.2 }}
                                    className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                                      isDark ? 'border-white/[0.08] text-[#8C8C84]' : 'border-black/[0.06] text-[#7A7A73]'
                                    }`}
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </motion.span>
                                </div>
                              </button>

                              <AnimatePresence initial={false}>
                                {isExpanded && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    className="overflow-hidden"
                                  >
                                    <div className={`px-4 pb-4 pt-3 border-t ${isDark ? 'border-white/[0.06] bg-[#131413]' : 'border-black/[0.05] bg-[#FAFAF8]'}`}>
                                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                                        {taskWiseStatus.uniqueStatuses.map((status, sIdx) => {
                                          const count = parent.statusCounts?.[status] || 0
                                          const color = statusColorMap.get(status) || getFintechStatusColor(status, sIdx, chartTheme)
                                          const share = parent.total > 0 ? Math.round((count / parent.total) * 100) : 0
                                          return (
                                            <div
                                              key={status}
                                              className={`p-3 rounded-2xl border transition-colors ${
                                                isDark ? 'bg-[#1A1B1A] border-white/[0.06]' : 'bg-white border-black/[0.05]'
                                              }`}
                                            >
                                              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                                  <span className={`text-[11px] font-medium truncate ${isDark ? 'text-[#A8A8A0]' : 'text-[#6E6E68]'}`}>
                                                    {status}
                                                  </span>
                                                </div>
                                                <span className={`text-[10px] tabular-nums ${isDark ? 'text-[#787872]' : 'text-[#8C8C87]'}`}>
                                                  {share}%
                                                </span>
                                              </div>
                                              <span
                                                className={`text-xl font-bold tabular-nums ${
                                                  count > 0
                                                    ? isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                                                    : isDark ? 'text-white/25' : 'text-black/25'
                                                }`}
                                              >
                                                {count}
                                              </span>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </motion.div>
                          )
                        })}

                        {filteredParents.length === 0 && (
                          <div className={`p-10 text-center rounded-[24px] border border-dashed ${
                            isDark ? 'border-white/[0.1] bg-[#161716]' : 'border-black/[0.1] bg-white'
                          }`}>
                            <Search className={`w-7 h-7 mx-auto mb-2 opacity-40 ${isDark ? 'text-[#A8A8A0]' : 'text-[#6E6E68]'}`} />
                            <p className={`text-xs font-medium ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                              No parent groups match "{searchQuery || statusFilter}".
                            </p>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="tab-analytics"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-4"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Overall Status Doughnut */}
                          <div className={`rounded-[24px] border p-5 ${cardBg}`}>
                            <ClassicCardHeader eyebrow="Distribution" title="Status Share" theme={chartTheme} />
                            <div className="h-[210px] w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie
                                    data={pieData}
                                    dataKey="value"
                                    nameKey="name"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={56}
                                    outerRadius={84}
                                    paddingAngle={3}
                                    strokeWidth={0}
                                  >
                                    {pieData.map((entry, idx) => (
                                      <Cell key={entry.name || idx} fill={entry.hex} />
                                    ))}
                                  </Pie>
                                  <Tooltip content={<PremiumTooltip theme={chartTheme} />} />
                                </PieChart>
                              </ResponsiveContainer>
                            </div>
                            <ClassicTabularLegend
                              theme={chartTheme}
                              items={pieData.map(d => ({
                                label: d.name,
                                value: d.value,
                                percent: taskWiseStatus.rawRowCount > 0 ? Math.round((d.value / taskWiseStatus.rawRowCount) * 100) : 0,
                                color: d.hex,
                              }))}
                            />
                          </div>

                          {/* Top Parents Bar Breakdown + Validation */}
                          <div className="space-y-4">
                            <div className={`rounded-[24px] border p-5 ${cardBg}`}>
                              <ClassicCardHeader eyebrow="Volume" title="Top Parent Groups" theme={chartTheme} />
                              <div className="space-y-3">
                                {taskWiseStatus.parentWiseStatus.slice(0, 5).map((p, idx) => {
                                  const max = Math.max(1, taskWiseStatus.parentWiseStatus[0]?.total || 1)
                                  const wPct = Math.round((p.total / max) * 100)
                                  return (
                                    <div key={p.parent}>
                                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                                        <span className={`font-medium truncate ${isDark ? 'text-[#E5E5DF]' : 'text-[#111111]'}`} title={p.parent}>
                                          {p.parent}
                                        </span>
                                        <span className={`font-bold tabular-nums shrink-0 ${isDark ? 'text-[#DDF53A]' : 'text-[#111111]'}`}>
                                          {p.total}
                                        </span>
                                      </div>
                                      <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.06]' : 'bg-[#F2F2F0]'}`}>
                                        <motion.div
                                          initial={{ width: 0 }}
                                          animate={{ width: `${wPct}%` }}
                                          transition={{ duration: 0.6, delay: idx * 0.06 }}
                                          className="h-full rounded-full"
                                          style={{
                                            backgroundColor: idx === 0 ? '#DDF53A' : classicColor('emerald', chartTheme),
                                          }}
                                        />
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>

                            {taskWiseStatus.validation && (
                              <div className={`${classicSubPanelClass(chartTheme)} p-5`}>
                                <div className="flex items-center gap-2 mb-3">
                                  {taskWiseStatus.validation.totalRecordsMatch ? (
                                    <CheckCircle2 className="w-4 h-4" style={{ color: classicColor('emerald', chartTheme) }} />
                                  ) : (
                                    <AlertTriangle className="w-4 h-4" style={{ color: classicColor('amber', chartTheme) }} />
                                  )}
                                  <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                                    Data Validation
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <ValidationItem
                                    label="Total Records"
                                    value={taskWiseStatus.rawRowCount.toString()}
                                    passed={taskWiseStatus.validation.totalRecordsMatch}
                                    theme={chartTheme}
                                  />
                                  <ValidationItem
                                    label="Status Totals"
                                    value={taskWiseStatus.validation.overallStatusTotalMatch ? 'Match' : 'Mismatch'}
                                    passed={taskWiseStatus.validation.overallStatusTotalMatch}
                                    theme={chartTheme}
                                  />
                                  {taskWiseStatus.parentColumn && (
                                    <ValidationItem
                                      label="Parent Totals"
                                      value={taskWiseStatus.validation.parentWiseTotalMatch ? 'Match' : 'Mismatch'}
                                      passed={taskWiseStatus.validation.parentWiseTotalMatch}
                                      theme={chartTheme}
                                    />
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )

  if (typeof document === 'undefined') return modalContent
  return createPortal(modalContent, document.body)
}

function ValidationItem({
  label,
  value,
  passed,
  theme,
}: {
  label: string
  value: string
  passed: boolean
  theme: ChartThemeId
}) {
  const isDark = theme === 'dark'
  const accent = passed ? classicColor('emerald', theme) : classicColor('rose', theme)
  return (
    <div
      className={`p-3 rounded-2xl border ${
        isDark ? 'bg-[#161716] border-white/[0.06]' : 'bg-white border-black/[0.05]'
      }`}
    >
      <div className="flex items-center gap-1.5 mb-1">
        {passed ? (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
        ) : (
          <X className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
        )}
        <span className={`text-[10px] font-medium truncate ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
          {label}
        </span>
      </div>
      <span className="text-xs font-bold block" style={{ color: accent }}>
        {value}
      </span>
    </div>
  )
}
