// src/modules/QAWeeklyReport/components/CodeFixesModal.tsx
// Interactive 3D Soft Modern Fintech Modal for Support Fix Testing

import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion'
import {
  X,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  User,
  Bug,
  Sparkles,
  PieChart as PieChartIcon,
} from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts'
import {
  PremiumTooltip,
  classicSubPanelClass,
  ClassicCardHeader,
  ClassicTabularLegend,
  ClassicArcGauge,
  classicColor,
} from './report-preview/chartTheme'
import { isResolvedSupportStatus, isInProgressStatus } from '../types'

interface SupportTicket {
  id: string
  taskId: string
  description: string
  assignedQA: string
  status: string
  priority?: string
  remarks?: string
}

interface CodeFixesModalProps {
  isOpen: boolean
  onClose: () => void
  supportTickets: SupportTicket[]
  projectName: string
}

const isOpenStatus = (status: string) => {
  const s = (status || '').toLowerCase()
  return s === 'open' || s === 'new' || s === 'pending'
}

const isBlockedStatus = (status: string) => {
  const s = (status || '').toLowerCase()
  return s === 'blocked' || s === 'on hold' || s === 'waiting'
}

type TicketFilterKey = 'all' | 'resolved' | 'inProgress' | 'open' | 'blocked'
type ModalTab = 'tickets' | 'analytics'

export function CodeFixesModal({
  isOpen,
  onClose,
  supportTickets,
  projectName,
}: CodeFixesModalProps) {
  useBodyScrollLock(isOpen)
  const { isDark } = useTheme()
  const chartTheme = isDark ? ('dark' as const) : ('light' as const)
  const [activeTab, setActiveTab] = useState<ModalTab>('tickets')
  const [statusFilter, setStatusFilter] = useState<TicketFilterKey>('all')

  // Subtle interactive 3D card tilt
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const springX = useSpring(mx, { stiffness: 180, damping: 24 })
  const springY = useSpring(my, { stiffness: 180, damping: 24 })
  const rotateX = useTransform(springY, [-0.5, 0.5], [2.4, -2.4])
  const rotateY = useTransform(springX, [-0.5, 0.5], [-2.4, 2.4])

  useEffect(() => {
    if (!isOpen) return
    setActiveTab('tickets')
    setStatusFilter('all')
    mx.set(0)
    my.set(0)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose, mx, my])

  const stats = useMemo(() => {
    const resolved = supportTickets.filter(t => isResolvedSupportStatus(t.status)).length
    const inProgress = supportTickets.filter(t => isInProgressStatus(t.status)).length
    const open = supportTickets.filter(t => isOpenStatus(t.status)).length
    const blocked = supportTickets.filter(t => isBlockedStatus(t.status)).length
    const other = supportTickets.length - resolved - inProgress - open - blocked
    return { resolved, inProgress, open, blocked, other, total: supportTickets.length }
  }, [supportTickets])

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') return supportTickets
    if (statusFilter === 'resolved') return supportTickets.filter(t => isResolvedSupportStatus(t.status))
    if (statusFilter === 'inProgress') return supportTickets.filter(t => isInProgressStatus(t.status))
    if (statusFilter === 'open') return supportTickets.filter(t => isOpenStatus(t.status))
    return supportTickets.filter(t => isBlockedStatus(t.status))
  }, [supportTickets, statusFilter])

  const assigneeStats = useMemo(() => {
    const map = new Map<string, { total: number; resolved: number; open: number }>()
    supportTickets.forEach(ticket => {
      const assignee = ticket.assignedQA || 'Unassigned'
      const current = map.get(assignee) || { total: 0, resolved: 0, open: 0 }
      current.total++
      if (isResolvedSupportStatus(ticket.status)) current.resolved++
      if (isOpenStatus(ticket.status)) current.open++
      map.set(assignee, current)
    })
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total)
  }, [supportTickets])

  const priorityStats = useMemo(() => {
    const critical = supportTickets.filter(t => t.priority?.toLowerCase() === 'critical').length
    const high = supportTickets.filter(t => t.priority?.toLowerCase() === 'high').length
    const medium = supportTickets.filter(t => t.priority?.toLowerCase() === 'medium').length
    const low = supportTickets.filter(t => t.priority?.toLowerCase() === 'low').length
    return { critical, high, medium, low }
  }, [supportTickets])

  const pieData = [
    { name: 'Completed', value: stats.resolved, hex: classicColor('emerald', chartTheme) },
    { name: 'In Progress', value: stats.inProgress, hex: classicColor('lavender', chartTheme) },
    { name: 'Open', value: stats.open, hex: classicColor('amber', chartTheme) },
    { name: 'Blocked', value: stats.blocked, hex: classicColor('rose', chartTheme) },
    { name: 'Other', value: stats.other, hex: classicColor('slate', chartTheme) },
  ].filter(d => d.value > 0)

  const resolutionRate = stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0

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
              aria-label="Support Fix Testing Details"
              className="pointer-events-auto w-full max-w-4xl max-h-[88vh] flex flex-col"
            >
              <div
                className={`relative rounded-[32px] border overflow-hidden flex flex-col max-h-[88vh] ${shellBg}`}
                style={{ fontFamily: "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif" }}
              >
                {/* Soft olive & terracotta ambient wash */}
                <div
                  className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full blur-3xl"
                  style={{
                    background: isDark
                      ? 'radial-gradient(circle, rgba(158,176,120,0.14) 0%, transparent 70%)'
                      : 'radial-gradient(circle, rgba(124,139,92,0.18) 0%, transparent 70%)',
                  }}
                />
                <div
                  className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full blur-3xl"
                  style={{
                    background: isDark
                      ? 'radial-gradient(circle, rgba(221,245,58,0.1) 0%, transparent 70%)'
                      : 'radial-gradient(circle, rgba(221,245,58,0.22) 0%, transparent 70%)',
                  }}
                />

                {/* Header */}
                <div className={`relative z-10 shrink-0 flex items-center justify-between gap-4 px-6 py-5 border-b ${isDark ? 'border-white/[0.07]' : 'border-black/[0.06]'}`}>
                  <div className="flex items-center gap-3.5 min-w-0">
                    <motion.div
                      initial={{ scale: 0.8, rotate: -10 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.08 }}
                      className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${
                        isDark ? 'border-white/[0.14] bg-[#1E201E] text-[#9EB078]' : 'border-black/[0.1] bg-white text-[#111111]'
                      }`}
                    >
                      <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={1.75} />
                    </motion.div>
                    <div className="min-w-0">
                      <span className={`text-[10px] font-semibold uppercase tracking-[0.18em] block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                        Fix Validation
                      </span>
                      <h2 className={`text-xl sm:text-2xl font-semibold tracking-tight truncate ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                        Support Fix Testing
                      </h2>
                      <p className={`text-xs truncate ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                        {projectName} · {stats.total} tickets logged
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums"
                      style={{ backgroundColor: '#DDF53A', color: '#111111' }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#111111]" />
                      {resolutionRate}% Completed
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
                  {/* Animated Bento Overview Row */}
                  <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-4">
                    {/* Segmented Ticket Resolution Bar Card */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 }}
                      className={`rounded-[24px] border p-5 flex flex-col justify-between gap-4 ${cardBg}`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <div>
                          <span className={`text-[11px] font-medium block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                            Ticket Resolution Mix
                          </span>
                          <div className="flex items-baseline gap-2 mt-1">
                            <span className={`text-4xl font-semibold tracking-tight tabular-nums ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                              {stats.total}
                            </span>
                            <span className={`text-xs ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                              support tickets
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className={`text-lg font-semibold tabular-nums ${isDark ? 'text-[#9EB078]' : 'text-[#4C5A32]'}`}>
                            {stats.resolved}
                          </span>
                          <span className={`text-[11px] block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                            completed
                          </span>
                        </div>
                      </div>

                      {/* Animated Segmented Pill Track */}
                      <div className={`h-3 w-full rounded-full overflow-hidden flex gap-0.5 p-0.5 ${isDark ? 'bg-[#1E201E]' : 'bg-[#EAEAE6]'}`}>
                        {pieData.map((seg, i) => {
                          const pct = stats.total > 0 ? (seg.value / stats.total) * 100 : 0
                          return (
                            <motion.div
                              key={seg.name}
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.7, delay: 0.14 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: seg.hex }}
                              title={`${seg.name}: ${seg.value}`}
                            />
                          )
                        })}
                      </div>

                      <div className="grid grid-cols-4 gap-2 text-center">
                        {[
                          { label: 'Completed', val: stats.resolved, color: classicColor('emerald', chartTheme) },
                          { label: 'In Prog', val: stats.inProgress, color: classicColor('lavender', chartTheme) },
                          { label: 'Open', val: stats.open, color: classicColor('amber', chartTheme) },
                          { label: 'Blocked', val: stats.blocked, color: classicColor('rose', chartTheme) },
                        ].map(item => (
                          <div key={item.label} className={`rounded-xl px-2 py-2 ${isDark ? 'bg-[#1E201E]' : 'bg-[#F7F7F5]'}`}>
                            <div className="flex items-center justify-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                              <span className={`text-[10px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>{item.label}</span>
                            </div>
                            <span className={`text-sm font-semibold tabular-nums mt-0.5 block ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                              {item.val}
                            </span>
                          </div>
                        ))}
                      </div>
                    </motion.div>

                    {/* Compact Completion Arc Gauge Card */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.14 }}
                      className={`rounded-[24px] border p-5 flex items-center justify-between gap-4 ${cardBg}`}
                    >
                      <div className="min-w-0">
                        <span className={`text-[11px] font-medium block ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                          Velocity
                        </span>
                        <h3 className={`text-base font-semibold tracking-tight mt-0.5 ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                          Completion
                        </h3>
                        <p className={`text-xs mt-1.5 leading-snug ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                          {priorityStats.critical + priorityStats.high} high/critical priority
                        </p>
                      </div>
                      <ClassicArcGauge
                        value={resolutionRate}
                        max={100}
                        centerLabel={`${resolutionRate}%`}
                        centerSublabel="Done"
                        color={resolutionRate >= 80 ? (isDark ? '#DDF53A' : '#7C8B5C') : classicColor('amber', chartTheme)}
                        theme={chartTheme}
                        size={130}
                        strokeWidth={12}
                        animateKey={`cf-modal-gauge-${resolutionRate}`}
                      />
                    </motion.div>
                  </div>

                  {/* Animated Tab Switcher (Tickets List vs Analytics) */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className={`inline-flex items-center p-1 rounded-full border ${isDark ? 'bg-[#161716] border-white/[0.08]' : 'bg-white border-black/[0.06]'}`}>
                      {([
                        { id: 'tickets', label: 'Support Tickets', icon: Bug },
                        { id: 'analytics', label: 'Distribution & QA', icon: PieChartIcon },
                      ] as const).map(tab => {
                        const active = activeTab === tab.id
                        const TabIcon = tab.icon
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className="relative px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                            style={{
                              color: active
                                ? '#111111'
                                : isDark ? '#A8A8A0' : '#5C5C56',
                            }}
                          >
                            {active && (
                              <motion.span
                                layoutId="cf-modal-tab-pill"
                                transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                                className="absolute inset-0 rounded-full"
                                style={{ backgroundColor: '#DDF53A' }}
                              />
                            )}
                            <TabIcon className="w-3.5 h-3.5 relative z-10" />
                            <span className="relative z-10 font-semibold">{tab.label}</span>
                          </button>
                        )
                      })}
                    </div>

                    {activeTab === 'tickets' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {([
                          { id: 'all', label: `All (${stats.total})` },
                          { id: 'resolved', label: `Completed (${stats.resolved})` },
                          { id: 'inProgress', label: `In Progress (${stats.inProgress})` },
                          { id: 'open', label: `Open (${stats.open})` },
                          { id: 'blocked', label: `Blocked (${stats.blocked})` },
                        ] as const).map(f => {
                          const isSel = statusFilter === f.id
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setStatusFilter(f.id)}
                              style={
                                isSel
                                  ? isDark
                                    ? { backgroundColor: '#F5F5F3', color: '#111111' }
                                    : { backgroundColor: '#111111', color: '#FFFFFF' }
                                  : undefined
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                                isSel
                                  ? 'font-semibold'
                                  : isDark
                                    ? 'bg-[#161716] text-[#8C8C84] hover:text-[#F5F5F3] border border-white/[0.06]'
                                    : 'bg-white text-[#5C5C56] hover:text-[#111111] border border-black/[0.06]'
                              }`}
                            >
                              {f.label}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Tab Content */}
                  <AnimatePresence mode="wait">
                    {activeTab === 'tickets' ? (
                      <motion.div
                        key="tab-tickets"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className={`rounded-[24px] border p-4 ${cardBg}`}
                      >
                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                          {filteredTickets.length === 0 ? (
                            <p className={`text-xs text-center py-10 ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                              No support tickets match this filter.
                            </p>
                          ) : (
                            filteredTickets.map((ticket, idx) => {
                              const statusStyle = isResolvedSupportStatus(ticket.status)
                                ? { icon: CheckCircle2, color: classicColor('emerald', chartTheme), chipBg: isDark ? 'rgba(158,176,120,0.16)' : '#EEF2E4' }
                                : isInProgressStatus(ticket.status)
                                  ? { icon: Clock, color: classicColor('lavender', chartTheme), chipBg: isDark ? 'rgba(226,171,181,0.16)' : '#F7EBEE' }
                                  : isOpenStatus(ticket.status)
                                    ? { icon: AlertTriangle, color: classicColor('amber', chartTheme), chipBg: isDark ? 'rgba(230,174,117,0.16)' : '#FBF2E8' }
                                    : isBlockedStatus(ticket.status)
                                      ? { icon: XCircle, color: classicColor('rose', chartTheme), chipBg: isDark ? 'rgba(226,122,100,0.16)' : '#FBEAE6' }
                                      : { icon: Clock, color: classicColor('slate', chartTheme), chipBg: isDark ? 'rgba(255,255,255,0.06)' : '#EFEFEA' }

                              const StatusIcon = statusStyle.icon

                              return (
                                <motion.div
                                  key={ticket.id}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: Math.min(idx * 0.025, 0.25) }}
                                  whileHover={{ x: 3 }}
                                  className={`p-3.5 rounded-2xl border transition-colors ${
                                    isDark
                                      ? 'bg-[#1E201E] border-white/[0.06] hover:border-white/[0.14]'
                                      : 'bg-[#FAF9F7] border-black/[0.05] hover:border-black/[0.12]'
                                  }`}
                                >
                                  <div className="flex items-start gap-3">
                                    <div
                                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                                      style={{ backgroundColor: statusStyle.chipBg, color: statusStyle.color }}
                                    >
                                      <StatusIcon className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between gap-2 mb-1">
                                        <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                                          isDark ? 'bg-white/[0.06] text-[#DDF53A]' : 'bg-[#EFEFEA] text-[#111111]'
                                        }`}>
                                          {ticket.taskId || 'TICKET'}
                                        </span>
                                        <span
                                          className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full"
                                          style={{ backgroundColor: statusStyle.chipBg, color: statusStyle.color }}
                                        >
                                          {ticket.status}
                                        </span>
                                      </div>
                                      <p className={`text-xs font-semibold truncate ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                                        {ticket.description}
                                      </p>
                                      <div className={`flex items-center gap-3 mt-1 text-[11px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                                        <span className="inline-flex items-center gap-1">
                                          <User className="w-3 h-3" />
                                          {ticket.assignedQA || 'Unassigned'}
                                        </span>
                                        {ticket.priority && <span>· {ticket.priority}</span>}
                                      </div>
                                      {ticket.remarks && (
                                        <p className={`text-[11px] mt-1.5 line-clamp-2 ${isDark ? 'text-[#A8A8A0]' : 'text-[#5C5C56]'}`}>
                                          {ticket.remarks}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </motion.div>
                              )
                            })
                          )}
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="tab-analytics"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="grid grid-cols-1 lg:grid-cols-2 gap-5"
                      >
                        <div className={`p-5 ${classicSubPanelClass(chartTheme)}`}>
                          <ClassicCardHeader eyebrow="Breakdown" title="Status Distribution" theme={chartTheme} />
                          <div className="relative h-48 flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={pieData}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={48}
                                  outerRadius={72}
                                  paddingAngle={4}
                                  cornerRadius={8}
                                  stroke="none"
                                  dataKey="value"
                                  animationBegin={60}
                                  animationDuration={750}
                                >
                                  {pieData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.hex} />
                                  ))}
                                </Pie>
                                <Tooltip content={<PremiumTooltip theme={chartTheme} />} />
                              </PieChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                              <span className={`text-2xl font-semibold tabular-nums ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                                {stats.total}
                              </span>
                              <span className={`text-[10px] font-medium ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                                Tickets
                              </span>
                            </div>
                          </div>
                          <div className="mt-2">
                            <ClassicTabularLegend
                              theme={chartTheme}
                              items={pieData.map(item => ({
                                label: item.name,
                                value: item.value,
                                percent: stats.total > 0 ? (item.value / stats.total) * 100 : 0,
                                color: item.hex,
                              }))}
                            />
                          </div>
                        </div>

                        <div className={`p-5 ${classicSubPanelClass(chartTheme)}`}>
                          <ClassicCardHeader eyebrow="Ownership" title="QA Engineers" theme={chartTheme} />
                          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                            {assigneeStats.length === 0 ? (
                              <p className={`text-xs text-center py-8 ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                                No assignees found
                              </p>
                            ) : (
                              assigneeStats.map((engineer, idx) => {
                                const rate = engineer.total > 0 ? Math.round((engineer.resolved / engineer.total) * 100) : 0
                                return (
                                  <div
                                    key={engineer.name}
                                    className={`p-3 rounded-2xl border ${
                                      isDark ? 'bg-[#161716] border-white/[0.06]' : 'bg-white border-black/[0.05]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-3 mb-2">
                                      <div
                                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                                        style={{ backgroundColor: '#DDF53A', color: '#111111' }}
                                      >
                                        {engineer.name.charAt(0).toUpperCase()}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className={`text-xs font-semibold truncate ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                                          {engineer.name}
                                        </p>
                                        <p className={`text-[10px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                                          {engineer.total} tickets · {rate}% completed
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums">
                                        <span style={{ color: classicColor('emerald', chartTheme) }}>{engineer.resolved}</span>
                                        <span className="text-[#8C8C84]">/</span>
                                        <span style={{ color: classicColor('amber', chartTheme) }}>{engineer.open}</span>
                                      </div>
                                    </div>
                                    <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.07]' : 'bg-[#EAEAE6]'}`}>
                                      <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${rate}%` }}
                                        transition={{ duration: 0.7, delay: idx * 0.05 }}
                                        className="h-full rounded-full"
                                        style={{ backgroundColor: classicColor('emerald', chartTheme) }}
                                      />
                                    </div>
                                  </div>
                                )
                              })
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Fintech Insight Footer */}
                  <div className={`rounded-[20px] border p-4 flex items-start gap-3 ${cardBg}`}>
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: '#DDF53A', color: '#111111' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <h4 className={`text-xs font-semibold ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                        Support Fix Testing Insight
                      </h4>
                      <p className={`text-xs leading-relaxed mt-0.5 ${isDark ? 'text-[#A8A8A0]' : 'text-[#5C5C56]'}`}>
                        {stats.total === 0
                          ? 'No support tickets have been logged for this report yet.'
                          : resolutionRate >= 90
                            ? `Excellent throughput: ${stats.resolved} of ${stats.total} tickets completed (${resolutionRate}% completion rate).`
                            : resolutionRate >= 70
                              ? `${resolutionRate}% completion rate; ${stats.open + stats.blocked} tickets remain open or blocked.`
                              : `${stats.open + stats.blocked} tickets require attention (${resolutionRate}% complete; ${priorityStats.critical + priorityStats.high} high-priority items).`}
                      </p>
                    </div>
                  </div>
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
