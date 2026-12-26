// src/modules/QAWeeklyReport/components/TeamCapacity/TeamCapacityDisplay.tsx
// Soft Modern Fintech Team Capacity Display for Report Preview

import React, { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Users, CheckCircle, Clock, Sparkles, Gauge } from 'lucide-react'
import { AIService } from '@/services/ai/ai-service'
import { useAIAccess } from '@/hooks/useAIAccess'
import { useTheme } from '@/context/ThemeContext'
import {
  classicCardClass,
  ClassicCardHeader,
  ClassicTabularLegend,
  classicColor,
} from '../report-preview/chartTheme'
import type { TeamCapacityData } from '../../types/teamCapacity'
import {
  calculateCapacityStats,
  getCapacityDistribution,
  getMembersWithUtilization,
  getUtilizationColor,
} from '../../types/teamCapacity'

interface TeamCapacityDisplayProps {
  data: TeamCapacityData
  onOpenModal?: () => void
}

export function TeamCapacityDisplay({ data, onOpenModal }: TeamCapacityDisplayProps) {
  const { canGenerate } = useAIAccess()
  const { isDark } = useTheme()
  const chartTheme = isDark ? ('dark' as const) : ('light' as const)
  const canGenerateAI = canGenerate('qa-report')
  const [aiSummary, setAiSummary] = useState<string>('')
  const [loadingAI, setLoadingAI] = useState(false)

  const liveStats = Array.isArray(data?.members) && data.members.length > 0
    ? calculateCapacityStats(data.members)
    : data?.stats
  const liveData: TeamCapacityData | null =
    liveStats && Array.isArray(data?.members)
      ? { ...data, stats: liveStats }
      : null

  const membersWithUtil = useMemo(
    () => (liveData ? getMembersWithUtilization(liveData.members) : []),
    [liveData],
  )

  const avgUtil = liveData?.stats.average_utilization_percent ?? liveData?.stats.estimated_capacity_percent ?? 0

  useEffect(() => {
    if (!liveData) return
    let cancelled = false
    ;(async () => {
      if (!canGenerateAI) {
        setAiSummary(generateFallbackSummary(liveData))
        setLoadingAI(false)
        return
      }
      setLoadingAI(true)
      try {
        const prompt = buildCapacitySummaryPrompt(liveData)
        const response = await AIService.callAI({
          prompt,
          options: {
            systemPrompt:
              'You are a QA manager writing a weekly capacity summary. Use only the facts provided. Never mention leave, absences, time off, or who was on leave. Focus on utilization and logged hours only.',
            module: 'qa-report',
          },
        })
        if (!cancelled) setAiSummary(response.trim())
      } catch {
        if (!cancelled) setAiSummary(generateFallbackSummary(liveData))
      } finally {
        if (!cancelled) setLoadingAI(false)
      }
    })()
    return () => { cancelled = true }
  }, [data, canGenerateAI])

  if (!liveData) {
    return null
  }

  // Remap capacity distribution to coordinated Soft Modern Fintech palette
  const fintechDistPalette = [
    classicColor('emerald', chartTheme),   // Available / Healthy Olive
    classicColor('amber', chartTheme),     // Partial / Warm Ochre
    classicColor('violet', chartTheme),    // Busy / Soft Terracotta
    classicColor('lavender', chartTheme),  // Leave / Dusty Pink
    classicColor('slate', chartTheme),     // Warm Grey
  ]
  const distribution = getCapacityDistribution(liveData.stats).map((d, idx) => ({
    ...d,
    color: fintechDistPalette[idx % fintechDistPalette.length],
  }))

  return (
    <div className="space-y-6">
      {/* Soft Modern Fintech KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KPICard
          theme={chartTheme}
          icon={<Gauge className="w-4 h-4" />}
          label="Avg Team Utilization"
          value={`${avgUtil}%`}
          iconBg="bg-[#DDF53A] border-[#C6DE22]"
          iconColor="#111111"
        />
        <KPICard
          theme={chartTheme}
          icon={<Clock className="w-4 h-4" />}
          label="Total Logged Hours"
          value={`${liveData.stats.total_logged_hours ?? 0}h`}
          iconBg={isDark ? 'bg-[#9EB078]/15 border-[#9EB078]/30' : 'bg-[#EEF2E4] border-[#7C8B5C]/25'}
          iconColor={classicColor('emerald', chartTheme)}
        />
        <KPICard
          theme={chartTheme}
          icon={<Users className="w-4 h-4" />}
          label="Total Team Members"
          value={liveData.stats.total_members}
          iconBg={isDark ? 'bg-[#E2ABB5]/15 border-[#E2ABB5]/30' : 'bg-[#F7EBEE] border-[#D69CA6]/30'}
          iconColor={classicColor('lavender', chartTheme)}
        />
        <KPICard
          theme={chartTheme}
          icon={<CheckCircle className="w-4 h-4" />}
          label="Available This Week"
          value={liveData.stats.available}
          iconBg={isDark ? 'bg-[#9EB078]/15 border-[#9EB078]/30' : 'bg-[#EEF2E4] border-[#7C8B5C]/25'}
          iconColor={classicColor('emerald', chartTheme)}
        />
        <KPICard
          theme={chartTheme}
          icon={<Clock className="w-4 h-4" />}
          label="Total Leave Hours"
          value={`${liveData.stats.total_leave_hours ?? 0}h`}
          iconBg={isDark ? 'bg-[#E48E70]/15 border-[#E48E70]/30' : 'bg-[#FAEDE8] border-[#D47A5B]/25'}
          iconColor={classicColor('violet', chartTheme)}
        />
      </div>

      {/* Main Content Row: Smooth Segmented Donut Chart + Team Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div
          onClick={onOpenModal}
          className={`${onOpenModal ? 'cursor-pointer group' : ''}`}
        >
          <div className={`p-6 h-full flex flex-col justify-between relative ${classicCardClass(chartTheme, !!onOpenModal)}`}>
            <ClassicCardHeader
              eyebrow="Capacity"
              title="Capacity Distribution"
              theme={chartTheme}
              right={
                onOpenModal ? (
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-1 rounded-full opacity-75 group-hover:opacity-100 transition-opacity ${
                      isDark ? 'bg-white/[0.08] text-[#D4D4CE]' : 'bg-[#F2F2F0] text-[#3A3A36]'
                    }`}
                  >
                    Expand
                  </span>
                ) : undefined
              }
            />

            <div className="flex flex-col items-center">
              <div className="relative w-44 h-44 mb-5">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke={isDark ? 'rgba(255,255,255,0.08)' : '#EAEAE6'}
                    strokeWidth="14"
                  />

                  {(() => {
                    let offset = 0
                    const circumference = 2 * Math.PI * 38
                    return distribution.map((d, idx) => {
                      const dashArray = (d.percentage / 100) * circumference
                      const gap = distribution.length > 1 ? 3 : 0
                      const segment = (
                        <motion.circle
                          key={d.status}
                          cx="50"
                          cy="50"
                          r="38"
                          fill="none"
                          stroke={d.color}
                          strokeWidth="14"
                          strokeDasharray={`${Math.max(dashArray - gap, 0)} ${circumference}`}
                          strokeDashoffset={-offset}
                          strokeLinecap="round"
                          initial={{ strokeDasharray: `0 ${circumference}` }}
                          animate={{ strokeDasharray: `${Math.max(dashArray - gap, 0)} ${circumference}` }}
                          transition={{ duration: 0.9, delay: idx * 0.08, ease: 'easeOut' }}
                        />
                      )
                      offset += dashArray
                      return segment
                    })
                  })()}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <div
                    className={`text-3xl font-bold tabular-nums tracking-tight ${
                      isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'
                    }`}
                  >
                    {avgUtil}%
                  </div>
                  <div className={`text-[11px] font-medium ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                    Avg Util
                  </div>
                </div>
              </div>

              <ClassicTabularLegend
                theme={chartTheme}
                items={distribution.map(d => ({
                  label: d.label,
                  value: d.count,
                  percent: d.percentage,
                  color: d.color,
                }))}
              />
            </div>
          </div>
        </div>

        {/* Team Utilization Table */}
        <div className="lg:col-span-2">
          <div className={`p-6 h-full ${classicCardClass(chartTheme)}`}>
            <ClassicCardHeader
              eyebrow="Team Breakdown"
              title="Employee Utilization"
              theme={chartTheme}
            />

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-white/[0.08]' : 'border-black/[0.06]'}`}>
                    <th className={`text-left py-2.5 px-3 font-semibold uppercase tracking-wider text-[10px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                      Employee
                    </th>
                    <th className={`text-right py-2.5 px-3 font-semibold uppercase tracking-wider text-[10px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                      Available Hours
                    </th>
                    <th className={`text-right py-2.5 px-3 font-semibold uppercase tracking-wider text-[10px] ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                      Leave Hours
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {membersWithUtil.map((member, idx) => (
                    <motion.tr
                      key={member.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.025 }}
                      className={`border-b transition-colors ${
                        isDark
                          ? 'border-white/[0.05] hover:bg-white/[0.02]'
                          : 'border-black/[0.05] hover:bg-[#F7F7F5]'
                      }`}
                    >
                      <td className={`py-2.5 px-3 font-medium ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                        {member.name}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-semibold tabular-nums ${isDark ? 'text-[#D4D4CE]' : 'text-[#3A3A36]'}`}>
                        {member.available_hours}h
                      </td>
                      <td
                        className="py-2.5 px-3 text-right font-semibold tabular-nums"
                        style={{
                          color: member.leave_hours > 0 ? classicColor('violet', chartTheme) : '#8C8C84',
                        }}
                      >
                        {member.leave_hours}h
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Fintech Summary Card */}
      <div className={`p-5 ${classicCardClass(chartTheme)}`}>
        <div className="flex items-center gap-2 mb-2.5">
          <span className="w-6 h-6 rounded-lg bg-[#DDF53A] flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-[#111111]" />
          </span>
          <h4 className={`text-sm font-semibold ${isDark ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
            Weekly Capacity Summary
          </h4>
        </div>

        {loadingAI ? (
          <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
            <div
              className="w-3 h-3 border-2 rounded-full animate-spin"
              style={{ borderColor: classicColor('emerald', chartTheme), borderTopColor: 'transparent' }}
            />
            Generating summary...
          </div>
        ) : (
          <p className={`text-sm leading-relaxed ${isDark ? 'text-[#C2C2BA]' : 'text-[#4A4A45]'}`}>
            {aiSummary}
          </p>
        )}
      </div>
    </div>
  )
}

interface KPICardProps {
  theme: 'light' | 'dark'
  icon: React.ReactNode
  label: string
  value: string | number
  iconBg: string
  iconColor: string
  sub?: string
  valueColor?: string
}

function KPICard({ theme, icon, label, value, iconBg, iconColor, sub, valueColor }: KPICardProps) {
  const isDark = theme === 'dark'
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={`p-5 flex flex-col justify-between ${classicCardClass(theme)}`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${iconBg}`}>
          <div style={{ color: iconColor }}>{icon}</div>
        </div>
      </div>

      <div
        className="text-3xl font-bold mb-1 tabular-nums tracking-tight"
        style={{ color: valueColor ?? (isDark ? '#F5F5F3' : '#111111') }}
      >
        {value}
      </div>

      <div className={`text-xs font-medium ${isDark ? 'text-[#A8A8A0]' : 'text-[#6E6E68]'}`}>
        {label}
      </div>
      {sub && (
        <div className={`text-[10px] mt-0.5 truncate ${isDark ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
          {sub}
        </div>
      )}
    </motion.div>
  )
}

function buildCapacitySummaryPrompt(data: TeamCapacityData): string {
  const { stats } = data
  const avgUtil = stats.average_utilization_percent ?? stats.estimated_capacity_percent

  return `Write a concise 2–3 sentence executive summary of QA team capacity for a weekly report.

**Facts (use only these — do not invent):**
- Total Members: ${stats.total_members}
- Total Logged Hours: ${stats.total_logged_hours ?? 'n/a'}h
- Total Available Hours: ${stats.total_available_hours ?? 'n/a'}h
- Average Team Utilization: ${avgUtil}% (Logged ÷ Available × 100)

**Rules:**
- Focus only on team size, logged/available hours, and utilization.
- Do NOT mention leave, absences, time off, or who was on leave.
- Be factual. No recommendations or action items.`
}

function generateFallbackSummary(data: TeamCapacityData): string {
  const { stats } = data
  const total = stats.total_members
  const avgUtil = stats.average_utilization_percent ?? stats.estimated_capacity_percent
  const logged = stats.total_logged_hours

  let summary = `The QA team of ${total} member${total === 1 ? '' : 's'} logged ${logged ?? 'n/a'}h this period, with average utilization at ${avgUtil}%. `

  if (avgUtil >= 95) {
    summary += `Overall testing capacity remained near full utilization.`
  } else if (avgUtil >= 80) {
    summary += `Testing capacity was healthy with some headroom.`
  } else {
    summary += `Utilization was below target and may indicate spare capacity.`
  }

  return summary
}
