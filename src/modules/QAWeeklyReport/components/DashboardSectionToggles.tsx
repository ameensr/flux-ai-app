// src/modules/QAWeeklyReport/components/DashboardSectionToggles.tsx
// Dashboard Display Sections — sculptural minimal visibility control with presets, search, and categories.

import React, { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Shield, Bug, BarChart3, Calendar,
  Search, ChevronDown, ChevronRight, Eye, EyeOff, RotateCcw,
  Users, FileText, TrendingUp, Activity, Briefcase, Target, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useQAReportStore } from '../store'

// ── Section Definitions ───────────────────────────────────────────────────────

export interface DashboardSectionConfig {
  key: string
  label: string
  description: string
  icon: React.ElementType
  category: string
  defaultEnabled: boolean
}

const SECTIONS: DashboardSectionConfig[] = [
  // Executive Overview
  { key: 'show_hero', label: 'Hero Section', description: 'Project title, reporting period, and key metrics', icon: LayoutDashboard, category: 'Executive Overview', defaultEnabled: true },
  { key: 'show_qualityScore', label: 'Quality Score', description: 'Executive quality gauge with health indicator', icon: Shield, category: 'Executive Overview', defaultEnabled: true },
  { key: 'show_kpiCards', label: 'KPI Scorecards', description: 'Support emails, features, fixes, defects', icon: Activity, category: 'Executive Overview', defaultEnabled: true },

  // Release
  { key: 'show_sprintHealth', label: 'Sprint Health', description: 'Sprint validation progress and status cards', icon: Shield, category: 'Release', defaultEnabled: true },
  { key: 'show_releaseReadiness', label: 'Release Readiness Meter', description: 'Radial gauge for deployment approval', icon: Target, category: 'Release', defaultEnabled: true },
  { key: 'show_releaseTable', label: 'Release Testing Table', description: 'Full table of release items with status', icon: FileText, category: 'Release', defaultEnabled: true },
  { key: 'show_releaseBugStatus', label: 'Release Bug Status', description: 'Uploaded defect tracker analytics', icon: Bug, category: 'Release', defaultEnabled: true },
  { key: 'show_taskWiseStatus', label: 'Task-Wise Status Breakdown', description: 'Parent-wise and overall status from uploaded tracker', icon: BarChart3, category: 'Release', defaultEnabled: false },

  // Support
  { key: 'show_supportLog', label: 'Support & Exception Log', description: 'Support tickets table', icon: FileText, category: 'Support', defaultEnabled: true },
  { key: 'show_productionIssues', label: 'Production & QA Health', description: 'Issue categories breakdown table', icon: Bug, category: 'Support', defaultEnabled: true },
  { key: 'show_teamAllocation', label: 'Team Allocation', description: 'Team resource cards with members', icon: Users, category: 'Support', defaultEnabled: true },
  { key: 'show_teamCapacity', label: 'Team Capacity Overview', description: 'Weekly team availability and testing capacity', icon: Activity, category: 'Support', defaultEnabled: true },

  // Defects
  { key: 'show_weeklyCharts', label: 'Weekly Defect Charts', description: 'Pie and bar charts for distributions', icon: BarChart3, category: 'Defects', defaultEnabled: true },

  // Analytics
  { key: 'show_wowComparison', label: 'Week-over-Week Comparison', description: 'KPI cards comparing this vs last week', icon: TrendingUp, category: 'Analytics', defaultEnabled: true },
  { key: 'showHistoricalAnalytics', label: 'Historical Analytics', description: 'Trend charts across saved reports', icon: BarChart3, category: 'Analytics', defaultEnabled: true },

  // Planning
  { key: 'show_nextPriorities', label: 'Next Priorities', description: 'Upcoming week priority cards', icon: Briefcase, category: 'Planning', defaultEnabled: true },
]

const CATEGORIES = ['Executive Overview', 'Release', 'Support', 'Defects', 'Analytics', 'Planning']

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  'Executive Overview': LayoutDashboard,
  'Release': Shield,
  'Support': FileText,
  'Defects': Bug,
  'Analytics': BarChart3,
  'Planning': Calendar,
}

// ── Presets ───────────────────────────────────────────────────────────────────

interface Preset {
  id: string
  label: string
  description: string
  enabled: string[]
}

const PRESETS: Preset[] = [
  {
    id: 'executive',
    label: 'Executive View',
    description: 'High-level metrics for management',
    enabled: ['show_hero', 'show_qualityScore', 'show_kpiCards', 'show_releaseReadiness', 'show_releaseBugStatus', 'show_weeklyCharts', 'show_wowComparison'],
  },
  {
    id: 'client',
    label: 'Client View',
    description: 'Safe for external stakeholders',
    enabled: ['show_hero', 'show_qualityScore', 'show_kpiCards', 'show_sprintHealth', 'show_releaseReadiness', 'show_releaseTable', 'show_releaseBugStatus', 'show_weeklyCharts', 'show_nextPriorities'],
  },
  {
    id: 'internal',
    label: 'Internal QA View',
    description: 'All sections enabled',
    enabled: SECTIONS.map(s => s.key),
  },
]

// ── Default section state ─────────────────────────────────────────────────────

export function getDefaultSectionVisibility(): Record<string, boolean> {
  const map: Record<string, boolean> = {}
  for (const s of SECTIONS) map[s.key] = s.defaultEnabled
  return map
}

export function getSectionVisibility(form: any): Record<string, boolean> {
  const defaults = getDefaultSectionVisibility()
  const stored = form.dashboardSections || {}
  return { ...defaults, ...stored }
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DashboardSectionToggles() {
  const { form, setForm } = useQAReportStore()
  const [search, setSearch] = useState('')
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {}
    CATEGORIES.forEach(c => { m[c] = true })
    return m
  })

  const visibility = getSectionVisibility(form)

  const updateSection = (key: string, enabled: boolean) => {
    const current = form.dashboardSections || {}
    setForm({ dashboardSections: { ...current, [key]: enabled } } as any)
  }

  const applyPreset = (preset: Preset) => {
    const map: Record<string, boolean> = {}
    for (const s of SECTIONS) map[s.key] = preset.enabled.includes(s.key)
    setForm({ dashboardSections: map } as any)
  }

  const enableAll = () => {
    const map: Record<string, boolean> = {}
    for (const s of SECTIONS) map[s.key] = true
    setForm({ dashboardSections: map } as any)
  }

  const disableAll = () => {
    const map: Record<string, boolean> = {}
    for (const s of SECTIONS) map[s.key] = false
    setForm({ dashboardSections: map } as any)
  }

  const resetDefaults = () => {
    setForm({ dashboardSections: getDefaultSectionVisibility() } as any)
  }

  const toggleCategory = (cat: string) => {
    setExpandedCats(prev => ({ ...prev, [cat]: !prev[cat] }))
  }

  const enabledCount = SECTIONS.filter(s => visibility[s.key]).length
  const activePct = SECTIONS.length ? Math.round((enabledCount / SECTIONS.length) * 100) : 0

  const activePresetId = useMemo(() => {
    for (const preset of PRESETS) {
      const matches = SECTIONS.every(s => Boolean(visibility[s.key]) === preset.enabled.includes(s.key))
      if (matches) return preset.id
    }
    return null
  }, [visibility])

  const filteredSections = useMemo(() => {
    if (!search.trim()) return SECTIONS
    const q = search.toLowerCase()
    return SECTIONS.filter(s =>
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    )
  }, [search])

  const filteredCategories = useMemo(() => {
    return CATEGORIES.filter(cat => filteredSections.some(s => s.category === cat))
  }, [filteredSections])

  return (
    <section
      aria-label="Dashboard Display Sections"
      className="relative overflow-hidden rounded-[26px] border border-[#E5EAF0] dark:border-white/[0.08] bg-gradient-to-br from-white via-[#F9FBFD] to-[#EEF3F9]/85 dark:from-[#1D3152]/95 dark:via-[#111E34]/95 dark:to-[#0A1120]/98 px-5 py-5 sm:px-6 sm:py-5 shadow-[0_14px_34px_-16px_rgba(20,43,74,0.12)] dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.65)] flex flex-col gap-4"
    >
      {/* Subtle corner glow orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#7898BA]/[0.12] blur-2xl dark:bg-[#6E9AD0]/[0.24]"
      />

      {/* Minimal Editorial Header */}
      <div className="relative flex flex-col gap-3 pb-3.5 border-b border-[#E5EAF0]/90 dark:border-white/[0.07]">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8492] dark:text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7898BA]" />
              Executive Layout · Visibility
            </span>
            <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-white">
              Dashboard Display Sections
            </h3>
            <p className="text-[11.5px] mt-0.5 text-[#64748B] dark:text-slate-400">
              Choose which sections are visible in the Executive Dashboard.
            </p>
          </div>

          <div className="text-right leading-none shrink-0">
            <span className="block text-[24px] font-light tracking-[-0.03em] tabular-nums text-[#142B4A] dark:text-white">
              {enabledCount}<span className="text-[#94A3B8] dark:text-slate-500 text-[16px]">/{SECTIONS.length}</span>
            </span>
            <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#94A3B8] dark:text-slate-500">
              Active
            </span>
          </div>
        </div>

        <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#EEF2F6] dark:bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#142B4A] to-[#7898BA] dark:from-[#7898BA] dark:to-[#B7CEE5] transition-all duration-300"
            style={{ width: `${activePct}%` }}
          />
        </div>
      </div>

      {/* Presets + Search Bar */}
      <div className="relative flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map(preset => {
              const isActive = activePresetId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  title={preset.description}
                  className={cn(
                    'px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border',
                    isActive
                      ? 'bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#0B111E] border-transparent shadow-xs'
                      : 'border-[#E5EAF0] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-[#475569] dark:text-slate-300 hover:border-[#7898BA] hover:text-[#111827] dark:hover:text-white'
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={enableAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/75 dark:bg-white/[0.03] text-[10.5px] font-medium text-[#64748B] dark:text-slate-400 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white transition-colors cursor-pointer"
            >
              <Eye className="w-3 h-3" /> All On
            </button>
            <button
              type="button"
              onClick={disableAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/75 dark:bg-white/[0.03] text-[10.5px] font-medium text-[#64748B] dark:text-slate-400 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white transition-colors cursor-pointer"
            >
              <EyeOff className="w-3 h-3" /> All Off
            </button>
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/75 dark:bg-white/[0.03] text-[10.5px] font-medium text-[#64748B] dark:text-slate-400 hover:border-[#7898BA] hover:text-[#142B4A] dark:hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        </div>

        {/* Minimal Pill Search */}
        <div className="relative flex items-center rounded-full border border-[#E5EAF0] dark:border-white/10 bg-white/85 dark:bg-[#0B111E]/60 px-3.5 py-1.5 focus-within:border-[#7898BA] transition-colors">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 mr-2" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter display sections…"
            className="w-full bg-transparent text-[12px] text-[#111827] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear section filter"
              className="ml-1 p-0.5 rounded-full text-[#94A3B8] hover:text-[#142B4A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Hairline-Divided Categories & Minimal Switches */}
      <div className="relative space-y-2 max-h-[420px] overflow-y-auto pr-1">
        {filteredCategories.length === 0 && (
          <div className="py-8 text-center text-xs text-[#94A3B8] dark:text-slate-500">
            No sections matching &ldquo;{search}&rdquo;
          </div>
        )}

        {filteredCategories.map(cat => {
          const CatIcon = CATEGORY_ICONS[cat] || LayoutDashboard
          const isExpanded = expandedCats[cat]
          const catSections = filteredSections.filter(s => s.category === cat)
          const catEnabledCount = catSections.filter(s => visibility[s.key]).length

          return (
            <div
              key={cat}
              className="rounded-2xl border border-[#E5EAF0]/90 dark:border-white/[0.07] bg-white/65 dark:bg-[#0B111E]/40 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleCategory(cat)}
                className="w-full flex items-center justify-between py-2.5 px-3.5 text-left hover:bg-[#F6F8FB]/90 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  {isExpanded
                    ? <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                    : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />}
                  <CatIcon className="w-3.5 h-3.5 text-[#142B4A] dark:text-[#9EB8D4]" />
                  <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#111827] dark:text-slate-100">
                    {cat}
                  </span>
                </div>
                <span className={cn(
                  'text-[10.5px] font-semibold tabular-nums',
                  catEnabledCount === catSections.length
                    ? 'text-[#142B4A] dark:text-[#9EB8D4]'
                    : 'text-[#94A3B8] dark:text-slate-500'
                )}>
                  {catEnabledCount}/{catSections.length}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-t border-[#EEF2F6] dark:border-white/[0.05]"
                  >
                    <div className="divide-y divide-[#EEF2F6]/80 dark:divide-white/[0.04]">
                      {catSections.map(section => {
                        const enabled = visibility[section.key]
                        return (
                          <div
                            key={section.key}
                            className="group flex items-center justify-between gap-3 py-2.5 px-3.5 hover:bg-[#F8FAFC] dark:hover:bg-white/[0.025] transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={cn(
                                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors',
                                  enabled
                                    ? 'bg-[#142B4A]/[0.07] text-[#142B4A] dark:bg-[#7898BA]/15 dark:text-[#9EB8D4]'
                                    : 'bg-[#F2F5F8] text-[#94A3B8] dark:bg-white/[0.04] dark:text-slate-500'
                                )}
                              >
                                <section.icon className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <span
                                  className={cn(
                                    'text-[12px] font-medium block truncate transition-colors',
                                    enabled
                                      ? 'text-[#111827] dark:text-white'
                                      : 'text-[#64748B] dark:text-slate-400'
                                  )}
                                >
                                  {section.label}
                                </span>
                                <span className="text-[10.5px] block truncate text-[#94A3B8] dark:text-slate-500">
                                  {section.description}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => updateSection(section.key, !enabled)}
                              className={cn(
                                'relative w-9 h-5 rounded-full shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] cursor-pointer',
                                enabled
                                  ? 'bg-[#142B4A] dark:bg-[#7898BA]'
                                  : 'bg-[#DCE3EC] dark:bg-white/[0.12]'
                              )}
                              role="switch"
                              aria-checked={enabled}
                              aria-label={section.label}
                            >
                              <span
                                className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-200"
                                style={{ transform: enabled ? 'translateX(16px)' : 'translateX(0)' }}
                              />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
    </section>
  )
}
