import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import type { Variants } from 'framer-motion'
import DOMPurify from 'dompurify'
import {
  TrendingUp, TrendingDown, Mail, Zap, Wrench, Shield, Check,
  AlertTriangle, HelpCircle, Activity, Maximize2,
  Minimize2, RefreshCw, X, ChevronRight, ChevronLeft, Sun, Moon,
  BookOpen, Star, Sparkles, FileText, LayoutGrid, Users, History, CheckCheck,
  ArrowRightLeft, ArrowUp, ArrowDown, Equal, GitCompare, Palette, Lock, Unlock,
  Code2, ChevronDown, ChevronUp, Info, CalendarDays, UserRound, Target, BarChart3
} from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { BRAND } from '@/lib/brand'
import { ROUTES } from '@/lib/routes'
import { calculateQAScore } from '../utils/qualityCalculator'
import { buildReportMarkdown, buildReportHTML, downloadTextFile, slugifyName } from '../utils/reportExport'
import { ExecutiveKPISection } from './ExecutiveKPISection'
import { ReportHero } from './report-preview/ReportHero'
import { ReportNavigator, type ReportNavItem } from './report-preview/ReportNavigator'
import { ReportActionBar } from './report-preview/ReportActionBar'
import { SmoothDotCursor } from './report-preview/SmoothDotCursor'
import { StatusBadge } from './report-preview/StatusBadge'
import { ReportTableShell, reportTableHeadClass, reportTableRowClass } from './report-preview/ReportTableShell'
import { ReportSkeleton } from './report-preview/ReportSkeleton'
import { ReportRail } from './report-preview/ReportRail'
import { RankedProgressList } from './report-preview/RankedProgressList'
import { ContinuousQATriage } from './ContinuousQATriage'
import { ImmersiveBackground } from './report-preview/ImmersiveBackground'
import { DashboardLaunchOverlay } from './DashboardLaunchOverlay'
import { hydrateSchemaFromLegacy, orderedVisibleColumns, type QAReportTableColumn } from '../qaReportColumnSchema'
import { useColumnConfigStore } from '@/modules/DailyUpdateReport/columnConfigStore'

// Display preferences (Dashboard Display Sections toggles, historical/timeline visibility,
// column visibility) are intentionally excluded from `createFormSnapshot()`'s content
// comparison — toggling them shouldn't force a re-save. But that also means a report
// launched via an existing saved `reportId` (matched purely on content) would otherwise load
// that report's *stale* saved preferences and silently discard whatever the user just toggled
// in the editor. Re-apply the live, browser-local preferences on top of any loaded report so
// toggles always take effect immediately in the preview, regardless of save state.
function withLiveDisplayPrefs<T extends Record<string, any>>(form: T): T {
  try {
    const raw = localStorage.getItem('current-qa-report-data')
    if (!raw) return form
    const live = JSON.parse(raw)
    return {
      ...form,
      dashboardSections: live.dashboardSections ?? form.dashboardSections,
      showHistoricalAnalytics: live.showHistoricalAnalytics ?? form.showHistoricalAnalytics,
      showTimeline: live.showTimeline ?? form.showTimeline,
      visibleSupportColumns: live.visibleSupportColumns ?? form.visibleSupportColumns,
      visibleReleaseColumns: live.visibleReleaseColumns ?? form.visibleReleaseColumns,
      supportColumnSchema: live.supportColumnSchema ?? form.supportColumnSchema,
      releaseColumnSchema: live.releaseColumnSchema ?? form.releaseColumnSchema,
    }
  } catch {
    return form
  }
}
// Free-form bug status strings (sourced from the uploaded Release Bug Status sheet) mapped to a
// small, consistent color palette for the ranked progress list — keyword heuristics first, then
// a deterministic fallback so unseen labels still get a stable (not gray) color.
const BUG_STATUS_PALETTE = ['bg-[#7C8B5C]', 'bg-[#D47A5B]', 'bg-[#D69CA6]', 'bg-[#8C8C87]', 'bg-[#9EB078]']
function bugStatusColorClass(status: string, index = 0): string {
  const s = (status || '').toLowerCase()
  if (['resolved', 'closed', 'completed', 'done', 'fixed'].some(v => s.includes(v))) return 'bg-[#7C8B5C]'
  if (['blocked', 'reopen', 'fail'].some(v => s.includes(v))) return 'bg-[#C85E47]'
  if (['pending', 'hold', 'deferred'].some(v => s.includes(v))) return 'bg-[#D4925A]'
  if (['active', 'open', 'progress', 'new'].some(v => s.includes(v))) return 'bg-[#D69CA6]'
  return BUG_STATUS_PALETTE[index % BUG_STATUS_PALETTE.length]
}

const getCustomStyles = (theme: 'light' | 'dark') => `
  @keyframes float {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-12px) rotate(4deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  @keyframes float-reverse {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(12px) rotate(-4deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  @keyframes pulse-glow {
    0% { opacity: 0.12; transform: scale(1); }
    50% { opacity: 0.22; transform: scale(1.08); }
    100% { opacity: 0.12; transform: scale(1); }
  }
  @keyframes float-glow {
    0% { transform: translate(0px, 0px) scale(1); opacity: 0.35; }
    33% { transform: translate(30px, -50px) scale(1.1); opacity: 0.55; }
    66% { transform: translate(-20px, 20px) scale(0.9); opacity: 0.25; }
    100% { transform: translate(0px, 0px) scale(1); opacity: 0.35; }
  }
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  @keyframes border-glow {
    0%, 100% { opacity: 0.5; }
    50% { opacity: 1; }
  }
  .animate-float-glow {
    animation: float-glow 20s ease-in-out infinite;
  }
  @keyframes scroll-dot {
    0% { opacity: 0; transform: translateY(0); }
    20% { opacity: 1; }
    80% { opacity: 1; }
    100% { opacity: 0; transform: translateY(10px); }
  }
  @keyframes shine {
    0% { left: -100%; }
    100% { left: 100%; }
  }
  @keyframes spin-slow {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  .animate-float {
    animation: float 6s ease-in-out infinite;
  }
  .animate-float-reverse {
    animation: float-reverse 7s ease-in-out infinite;
  }
  .animate-spin-slow {
    animation: spin-slow 35s linear infinite;
  }
  .animate-pulse-glow {
    animation: pulse-glow 8s ease-in-out infinite;
  }

  /* ── Team Resource Allocation — living gradient layers ─────────────────── */
  @keyframes team-aurora {
    0%   { transform: translate3d(-8%, -6%, 0) scale(1);   opacity: 0.45; }
    33%  { transform: translate3d(7%, 5%, 0) scale(1.18);  opacity: 0.85; }
    66%  { transform: translate3d(-5%, 8%, 0) scale(1.04); opacity: 0.6; }
    100% { transform: translate3d(-8%, -6%, 0) scale(1);   opacity: 0.45; }
  }
  @keyframes team-rail-pan {
    0%   { background-position: 50% 0%; }
    50%  { background-position: 50% 100%; }
    100% { background-position: 50% 0%; }
  }
  @keyframes team-sheen {
    0%       { transform: translateX(-150%) skewX(-16deg); opacity: 0; }
    6%       { opacity: 1; }
    38%      { opacity: 0.5; }
    45%,100% { transform: translateX(250%) skewX(-16deg); opacity: 0; }
  }
  .team-card-aurora {
    animation: team-aurora 17s ease-in-out infinite;
    will-change: transform, opacity;
  }
  .team-card-rail {
    background-size: 100% 250%;
    animation: team-rail-pan 9s ease-in-out infinite;
  }
  .team-card-sheen {
    animation: team-sheen 12s ease-in-out infinite;
    animation-delay: var(--sheen-delay, 0s);
    will-change: transform, opacity;
  }
  @media (prefers-reduced-motion: reduce) {
    .animate-float,
    .animate-float-reverse,
    .animate-float-glow,
    .animate-spin-slow,
    .animate-pulse-glow,
    .team-card-aurora,
    .team-card-rail,
    .team-card-sheen {
      animation: none !important;
    }
    .team-card-sheen { opacity: 0 !important; }
  }
  @media print {
    .team-card-aurora,
    .team-card-sheen {
      display: none !important;
    }
  }

  /* Premium Glassmorphic Card System */
  .glass-card {
    background: ${theme === 'dark' 
      ? 'linear-gradient(135deg, rgba(22, 28, 45, 0.72) 0%, rgba(12, 16, 28, 0.62) 100%)'
      : 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(246, 248, 253, 0.86) 100%)'};
    backdrop-filter: blur(24px) saturate(190%);
    -webkit-backdrop-filter: blur(24px) saturate(190%);
    border: 1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(226,232,240,0.85)'};
    box-shadow: ${theme === 'dark'
      ? '0 10px 36px rgba(0,0,0,0.36), inset 0 1px 0 rgba(255,255,255,0.08)'
      : '0 10px 32px rgba(15,23,42,0.06), inset 0 1px 0 rgba(255,255,255,0.95)'};
  }

  .glass-card-elevated {
    background: ${theme === 'dark'
      ? 'linear-gradient(135deg, rgba(26, 34, 56, 0.78) 0%, rgba(15, 20, 36, 0.68) 100%)'
      : 'linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 255, 0.9) 100%)'};
    backdrop-filter: blur(28px) saturate(200%);
    -webkit-backdrop-filter: blur(28px) saturate(200%);
    border: 1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(226,232,240,0.95)'};
    box-shadow: ${theme === 'dark'
      ? '0 16px 48px rgba(0,0,0,0.45), 0 4px 16px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.12)'
      : '0 14px 44px rgba(15,23,42,0.08), 0 4px 16px rgba(15,23,42,0.04), inset 0 1px 0 rgba(255,255,255,1)'};
  }

  .glass-card-subtle {
    background: ${theme === 'dark'
      ? 'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.015) 100%)'
      : 'linear-gradient(135deg, rgba(255,255,255,0.8) 0%, rgba(246,248,252,0.65) 100%)'};
    backdrop-filter: blur(16px) saturate(160%);
    -webkit-backdrop-filter: blur(16px) saturate(160%);
    border: 1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(226,232,240,0.65)'};
    box-shadow: ${theme === 'dark'
      ? '0 6px 24px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.04)'
      : '0 6px 24px rgba(15,23,42,0.04), inset 0 1px 0 rgba(255,255,255,0.8)'};
  }

  /* Glassmorphic hover effects */
  .glass-card:hover, .glass-card-elevated:hover, .glass-card-subtle:hover {
    border-color: ${theme === 'dark' ? 'rgba(99,102,241,0.35)' : 'rgba(99,102,241,0.35)'};
    box-shadow: ${theme === 'dark'
      ? '0 16px 48px rgba(0,0,0,0.48), 0 0 24px rgba(99,102,241,0.14), inset 0 1px 0 rgba(255,255,255,0.14)'
      : '0 16px 48px rgba(15,23,42,0.09), 0 0 24px rgba(99,102,241,0.08), inset 0 1px 0 rgba(255,255,255,1)'};
  }

  /* Premium inner glow for interactive elements */
  .glass-glow {
    position: relative;
  }
  .glass-glow::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    padding: 1px;
    background: linear-gradient(135deg, rgba(212,175,55,0.3), transparent 50%, rgba(59,130,246,0.2));
    -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    opacity: 0;
    transition: opacity 0.3s ease;
    pointer-events: none;
  }
  .glass-glow:hover::before {
    opacity: 1;
  }

  /* Noise texture overlay for premium feel */
  .glass-noise::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E");
    opacity: ${theme === 'dark' ? '0.03' : '0.02'};
    pointer-events: none;
    mix-blend-mode: overlay;
  }

  /* Card language pass — matching the reference dashboard's "cards float on soft shadow rather than hard borders" pattern. */
  .qaly-report-root .rounded-2xl, 
  .qaly-report-root .rounded-3xl, 
  .qaly-report-root .rounded-\\[24px\\], 
  .qaly-report-root .rounded-\\[28px\\] {
    box-shadow: ${theme === 'light'
      ? '0 4px 20px rgba(15,23,42,0.04), 0 16px 40px rgba(15,23,42,0.04)'
      : '0 4px 20px rgba(0,0,0,0.2), 0 16px 40px rgba(0,0,0,0.15)'} !important;
  }

  .glassmorphic-card {
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
  }
  @media print {
    @page {
      size: landscape;
      margin: 12mm 10mm;
    }

    body, html, #root, .min-h-screen {
      overflow: visible !important;
      height: auto !important;
      /* WYSIWYG: "Print to PDF" reproduces the live dashboard. The global print
         reset in index.css stands down while .qaly-print-live is set on <html>
         (see runPrint), so the live palette survives into the PDF. */
      background: ${theme === 'dark' ? '#070a13' : '#f8fafc'} !important;
      color: ${theme === 'dark' ? '#f8fafc' : '#0f172a'} !important;
    }

    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      text-shadow: none !important;
    }

    /* Hide interactive-only chrome — the report content itself keeps its live
       styling (colors, gradients, layout) so the PDF matches what's on screen. */
    .print\:hidden, button, header, nav, select, .fixed.bottom-4 {
      display: none !important;
    }

    /* backdrop-filter renders inconsistently (or not at all) across print engines,
       so swap it off — the cards themselves already carry mostly-opaque gradient
       backgrounds, so they keep the same look without needing the blur. */
    .qaly-report-root [class*="backdrop-blur"],
    .qaly-report-root .glassmorphic-card {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }

    /* Anchor for the absolutely-positioned ambient backdrop below. */
    .qaly-report-root {
      position: relative !important;
    }

    /* The animated ImmersiveBackground canvas cannot rasterize, so paint a
       static replica of the same ambient gradient — otherwise the translucent
       cards would sit on blank paper instead of the live backdrop. Absolute,
       not fixed: a fixed backdrop is painted on the first sheet only, leaving
       every later page without one. */
    .qaly-report-root::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      background: ${theme === 'dark'
        ? 'radial-gradient(ellipse 90% 65% at 12% -5%, rgba(83,100,185,0.17), transparent 70%), radial-gradient(ellipse 60% 55% at 95% 30%, rgba(27,91,126,0.12), transparent 75%), linear-gradient(155deg, #080c18, #0c1425 52%, #080e1b)'
        : 'radial-gradient(ellipse 85% 60% at 12% -5%, rgba(117,141,237,0.13), transparent 70%), radial-gradient(ellipse 55% 50% at 100% 35%, rgba(212,175,55,0.08), transparent 72%), linear-gradient(155deg, #f9fbff, #edf2f9 52%, #f6f9fd)'
      } !important;
    }

    /* Team Capacity Overview is the only section built on GlassCard, whose
       surface is var(--card-bg) — 4% white in dark theme. It reads as a card
       only because of the backdrop behind it, and print engines paint a
       backdrop on the first sheet far more reliably than on later ones. Give
       these surfaces an opaque colour so the card never disappears and take
       its near-white text with it, leaving only the blue accents visible. */
    .qaly-report-root .glass-panel {
      background: ${theme === 'dark' ? '#151c2b' : '#ffffff'} !important;
      border-color: ${theme === 'dark' ? 'rgba(148,163,184,0.20)' : 'rgba(15,23,42,0.12)'} !important;
    }

    /* Prevent cards and charts from splitting across pages */
    section, .grid > div, .flex-col > div, table, tr {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }

    h1, h2, h3, h4, h5, h6 {
      page-break-after: avoid !important;
      break-after: avoid !important;
      color: ${theme === 'dark' ? '#ffffff' : '#0f172a'} !important;
    }
  }

  /* ── Smooth Dot Cursor ──────────────────────────────────────────────────── */
  .qaly-report-preview-scope.custom-cursor-active,
  .qaly-report-preview-scope.custom-cursor-active * {
    cursor: none !important;
  }

  .qaly-smooth-dot-cursor {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 999999;
    pointer-events: none !important;
    user-select: none;
    contain: layout style;
    will-change: transform, opacity;
    transform: translate3d(-100px, -100px, 0) translate(-50%, -50%);
    transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .qaly-smooth-dot-cursor .qaly-cursor-aura {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 26px;
    height: 26px;
    transform: translate(-50%, -50%) scale(0.8);
    border-radius: 50%;
    pointer-events: none;
    opacity: 0.35;
    transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1),
                opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .qaly-smooth-dot-cursor[data-moving="true"] .qaly-cursor-aura {
    transform: translate(-50%, -50%) scale(1.35);
    opacity: 0.8;
  }

  .qaly-smooth-dot-cursor.theme-dark .qaly-cursor-aura {
    background: radial-gradient(circle, rgba(56, 189, 248, 0.55) 0%, rgba(37, 99, 235, 0.28) 42%, transparent 70%);
    filter: blur(1.5px);
  }

  .qaly-smooth-dot-cursor.theme-dark .qaly-cursor-dot {
    background: radial-gradient(circle at 35% 35%, #60a5fa 0%, #2563eb 65%, #1d4ed8 100%);
    box-shadow:
      0 0 6px 1.5px rgba(56, 189, 248, 0.7),
      0 0 16px 3px rgba(37, 99, 235, 0.45),
      0 2px 6px rgba(0, 0, 0, 0.7);
  }

  .qaly-smooth-dot-cursor.theme-dark[data-moving="true"] .qaly-cursor-dot {
    box-shadow:
      0 0 10px 2.5px rgba(96, 165, 250, 0.95),
      0 0 24px 6px rgba(37, 99, 235, 0.7),
      0 3px 10px rgba(0, 0, 0, 0.85);
  }

  .qaly-smooth-dot-cursor.theme-light .qaly-cursor-aura {
    background: radial-gradient(circle, rgba(37, 99, 235, 0.42) 0%, rgba(30, 64, 175, 0.18) 45%, transparent 70%);
    filter: blur(1.5px);
  }

  .qaly-smooth-dot-cursor.theme-light .qaly-cursor-dot {
    background: radial-gradient(circle at 35% 35%, #38bdf8 0%, #2563eb 70%, #1e40af 100%);
    box-shadow:
      0 0 0 1.2px rgba(255, 255, 255, 0.95),
      0 2px 7px rgba(30, 64, 175, 0.35),
      0 0 12px rgba(56, 189, 248, 0.3);
  }

  .qaly-smooth-dot-cursor.theme-light[data-moving="true"] .qaly-cursor-dot {
    box-shadow:
      0 0 0 1.5px rgba(255, 255, 255, 1),
      0 4px 14px rgba(30, 64, 175, 0.45),
      0 0 18px rgba(37, 99, 235, 0.55);
  }

  .qaly-cursor-dot {
    position: relative;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    pointer-events: none;
    transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1),
                box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                background-color 0.2s ease;
  }

  .qaly-smooth-dot-cursor[data-interactive="true"] .qaly-cursor-dot {
    transform: scale(1.3);
  }

  .qaly-smooth-dot-cursor[data-interactive="true"] .qaly-cursor-aura {
    transform: translate(-50%, -50%) scale(1.45);
    opacity: 0.85;
  }

  .qaly-smooth-dot-cursor[data-pressed="true"] .qaly-cursor-dot {
    transform: scale(0.85);
  }

  @media (pointer: coarse) {
    .qaly-smooth-dot-cursor {
      display: none !important;
    }
  }

  .recharts-tooltip-wrapper {
    z-index: 9999 !important;
    pointer-events: none !important;
    outline: none !important;
  }

  @media print {
    .qaly-smooth-dot-cursor {
      display: none !important;
    }
  }
`
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar,
  XAxis, YAxis, Tooltip, Legend, LineChart, Line, AreaChart, Area,
  ComposedChart, CartesianGrid
} from 'recharts'
import { toast } from '@/hooks/use-toast'
import { AI_DISABLED_BY_ADMIN, AI_PERMISSION_DENIED, useAIAccess } from '@/hooks/useAIAccess'
import { AIService } from '@/services/ai/ai-service'
import { useQAReportStore } from '../store'
import { ensureFormData, isPassStatus, isFailStatus, isBlockedStatus, isResolvedSupportStatus, isInProgressStatus, isNotStartedStatus } from '../types'
import { getSectionVisibility } from './DashboardSectionToggles'
import type { QAReportForm, SupportTicket, ReleaseItem, HistoricalDefect } from '../types'
import { useTheme } from '@/context/ThemeContext'
import { TeamCapacityDisplay } from './TeamCapacity'
import { DefectStatusModal } from './DefectStatusModal'
import { WorkDistributionModal } from './WorkDistributionModal'
import { ProductionIssuesModal } from './ProductionIssuesModal'
import { SupportEmailsModal } from './SupportEmailsModal'
import { ReleaseReadinessModal } from './ReleaseReadinessModal'
import { TeamCapacityModal } from './TeamCapacityModal'
import { ExecutiveQualityScoreModal } from './ExecutiveQualityScoreModal'
import { ReleaseScopeModal } from './ReleaseScopeModal'
import { ReleaseFeaturesModal } from './ReleaseFeaturesModal'
import { CodeFixesModal } from './CodeFixesModal'
import { TaskWiseStatusModal } from './TaskWiseStatusModal'
import { resolveChartAnimation, GlowAreaGradient, StackedAreaGradient, BarFillGradient, axisPreset, PremiumTooltip, BAR_RADIUS, classicCardClass, ClassicCardHeader, ClassicTabularLegend, ClassicArcGauge, gridPreset, classicColor } from './report-preview/chartTheme'

// Report preview has its own isolated theme system — independent of the global dark/light toggle.
type ReportThemeId = 'light' | 'dark'

// No mock/dummy data — historical analytics use only the user's real saved reports

// ── KPI Sparkline Helpers (Soft Modern Fintech blurred area curve) ───────────
interface SparklineProps {
  data: number[]
  color: string
  className?: string
}
const MiniSparkline: React.FC<SparklineProps> = ({ data, color, className }) => {
  const gradId = React.useId().replace(/:/g, '')
  const chartData = data.map((v, i) => ({ val: v, name: i.toString() }))
  return (
    <div className={className || "w-20 h-10"}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id={`spark-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="val" stroke={color} strokeWidth={2} fill={`url(#spark-${gradId})`} dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Interactive Count Up Numbers ─────────────────────────────────────────────
interface CountUpProps {
  end: number
  suffix?: string
  decimals?: number
}
const CountUpNumber: React.FC<CountUpProps> = ({ end, suffix = '', decimals = 0 }) => {
  const [isPrinting, setIsPrinting] = useState(false)
  const [count, setCount] = useState(0)

  useEffect(() => {
    const mediaQueryList = window.matchMedia('print')
    const handlePrintChange = (mql: MediaQueryListEvent | MediaQueryList) => {
      setIsPrinting(mql.matches)
    }

    mediaQueryList.addEventListener('change', handlePrintChange)
    if (mediaQueryList.matches) {
      setIsPrinting(true)
    }

    const handleBeforePrint = () => setIsPrinting(true)
    const handleAfterPrint = () => setIsPrinting(false)
    window.addEventListener('beforeprint', handleBeforePrint)
    window.addEventListener('afterprint', handleAfterPrint)

    return () => {
      mediaQueryList.removeEventListener('change', handlePrintChange)
      window.removeEventListener('beforeprint', handleBeforePrint)
      window.removeEventListener('afterprint', handleAfterPrint)
    }
  }, [])

  useEffect(() => {
    if (isPrinting) {
      setCount(end)
      return
    }
    let startTimestamp: number | null = null
    const duration = 1200 // ms
    let frameId: number
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp
      const progress = Math.min((timestamp - startTimestamp) / duration, 1)
      // Silky decelerating ease-out cubic curve
      const ease = 1 - Math.pow(1 - progress, 3)
      setCount(ease * end)
      if (progress < 1) {
        frameId = window.requestAnimationFrame(step)
      } else {
        setCount(end)
      }
    }
    frameId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(frameId)
  }, [end, isPrinting])

  return <span>{isPrinting ? end.toFixed(decimals) : count.toFixed(decimals)}{suffix}</span>
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05
    }
  }
}

const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 28, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.55,
      ease: [0.16, 1, 0.3, 1]
    }
  }
}

const ReportPreviewDashboardContent: React.FC = () => {
  const { savedReports, saveReport, fetchReports } = useQAReportStore()
  const { aiEnabled, canGenerate, notifyIfRestricted } = useAIAccess()
  const canGenerateAI = canGenerate('qa-report')
  const [searchParams] = useSearchParams()
  const reportIdFromUrl = searchParams.get('reportId')
  const projectIdFromUrl = searchParams.get('projectId')
  const launchedFromForm = searchParams.get('launch') === '1'
  const [reportIdResolved, setReportIdResolved] = useState(!reportIdFromUrl)

  // Subscribed (not `.getState()`) so this component re-renders once the
  // Daily Update column config finishes loading — needed to resolve
  // display names for "Create New" custom columns below.
  const dupSupportColumnsForLabels = useColumnConfigStore(s => s.supportColumns)
  const dupReleaseColumnsForLabels = useColumnConfigStore(s => s.releaseColumns)

  // Any dynamic columns created via "Create New" during Import from DUP —
  // without this, those columns' values (correctly saved in each ticket's/
  // item's `customFields`, and rendered in both the /qa-report table editor
  // and the markdown Preview) were silently absent from this dashboard,
  // which only ever rendered the fixed base columns below. Keyed by the
  // DUP column's stable internal_key so a later rename never breaks this.
  const buildCustomFieldEntries = (rows: Array<{ customFields?: Record<string, any> }>, dupColumns: typeof dupSupportColumnsForLabels) => {
    const keys: string[] = []
    const labels: Record<string, string> = {}
    rows.forEach(r => {
      if (!r.customFields) return
      Object.keys(r.customFields).forEach(k => {
        if (!keys.includes(k)) {
          keys.push(k)
          labels[k] = dupColumns.find(c => c.internal_key === k)?.display_name || k
        }
      })
    })
    return { keys, labels }
  }

  const resolvePreviewColumns = (
    tableKey: 'support' | 'release',
    schema: QAReportTableColumn[] | undefined,
    legacyVisibility: Record<string, boolean> | undefined,
    rows: Array<{ customFields?: Record<string, any> }>,
    dupColumns: typeof dupSupportColumnsForLabels,
  ) => {
    const { keys, labels } = buildCustomFieldEntries(rows, dupColumns)
    // Prefer labels already stored on the schema (Create New renamed labels)
    const customLabels = { ...labels }
    for (const col of schema || []) {
      if (col.kind === 'custom') customLabels[col.id] = col.label
    }
    const hydrated = hydrateSchemaFromLegacy(tableKey, schema, legacyVisibility, customLabels)
    return orderedVisibleColumns(hydrated)
  }

  // Dot-Matrix loading animation: counts to 100% on every load/refresh, then reveals dashboard
  const [showLaunchTriage, setShowLaunchTriage] = useState(true)
  const [dashboardRevealed, setDashboardRevealed] = useState(false)

  // Fluid animations active on every loading and refresh (respecting user OS reduced motion preference)
  const chartAnimationEnabled = resolveChartAnimation()
  const [renderKey, setRenderKey] = useState(0)

  useEffect(() => {
    // Increment render key on mount to guarantee fresh animated SVG draw-in on every load / refresh
    setRenderKey(prev => prev + 1)
  }, [])

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.05
      }
    }
  }

  const sectionVariants: Variants = {
    hidden: { opacity: 0, y: 28, scale: 0.985 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.55,
        ease: [0.16, 1, 0.3, 1]
      }
    }
  }

  const activeHistory = savedReports.map(r => ({
    ...r,
    form: ensureFormData(r.form)
  }))

  // WoW comparison only uses Final reports (excludes drafts)
  const finalReportsOnly = activeHistory.filter(r => r.status === 'Final')
  const draftReportCount = activeHistory.length - finalReportsOnly.length

  const [data, setData] = useState<QAReportForm>(() => {
    const raw = localStorage.getItem('current-qa-report-data')
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        // Validate that we have the minimum required data
        if (!parsed.projectId || !parsed.projectName) {
          console.warn('Dashboard loaded with incomplete data - missing project information')
        }
        return ensureFormData(parsed)
      } catch (error) {
        console.error('Failed to parse report data from localStorage:', error)
      }
    }
    return ensureFormData(null)
  })
  // isLoaded starts true immediately if we have localStorage data (fast path for Launch Executive Dashboard), or is set after fetch
  const [isLoaded, setIsLoaded] = useState(() => !!localStorage.getItem('current-qa-report-data'))
  const isLoadedRef = useRef(isLoaded)
  isLoadedRef.current = isLoaded
  // Report metadata (generated timestamp / draft-final status) — sourced from the saved report record,
  // never fabricated. Absent for reports launched directly from the form before saving.
  const [reportMeta, setReportMeta] = useState<{ generatedDate?: string; status?: 'Draft' | 'Final'; createdBy?: string }>({})
  const vis = getSectionVisibility(data)
  // Helper: returns null if section is disabled
  const gated = (key: string, content: React.ReactNode) => vis[key] !== false ? content : null

  const stripLaunchParam = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      if (!params.has('launch')) return
      params.delete('launch')
      const qs = params.toString()
      window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`)
    } catch {
      // ignore
    }
  }, [])

  const handleLaunchTriageComplete = useCallback(() => {
    const reveal = () => {
      if (!isLoadedRef.current) {
        window.setTimeout(reveal, 30)
        return
      }
      stripLaunchParam()
      setDashboardRevealed(true)
      window.scrollTo({ top: 0, behavior: 'instant' })
      setShowLaunchTriage(false)
    }
    reveal()
  }, [stripLaunchParam])

  // Nav items mirror the actual rendered section order — a section only appears here if
  // its corresponding vis flag (or underlying data) means it will actually be rendered.
  const reportNavItems: ReportNavItem[] = useMemo(() => [
    { id: 'overview', label: 'Overview', show: vis.show_hero !== false },
    { id: 'kpis', label: 'KPIs', show: vis.show_kpiCards !== false },
    { id: 'sprintHealth', label: 'Sprint', show: vis.show_sprintHealth !== false || vis.show_releaseReadiness !== false },
    { id: 'releaseTesting', label: 'Release', show: vis.show_releaseTable !== false },
    { id: 'releaseBugStatus', label: 'Bugs', show: !!data.releaseBugStatus && vis.show_releaseBugStatus !== false },
    { id: 'supportLog', label: 'Support', show: vis.show_supportLog !== false },
    { id: 'defects', label: 'Defects', show: vis.show_defectAnalysis !== false },
    { id: 'comparison', label: 'WoW', show: vis.show_wowComparison !== false },
    { id: 'historyDashboard', label: 'History', show: data.showHistoricalAnalytics !== false && vis.showHistoricalAnalytics !== false },
    { id: 'charts', label: 'Charts', show: vis.show_weeklyCharts !== false },
    { id: 'team', label: 'Team', show: vis.show_teamAllocation !== false },
    { id: 'roadmap', label: 'Priorities', show: vis.show_nextPriorities !== false }
  ], [vis, data.releaseBugStatus, data.showHistoricalAnalytics])
  const { theme: globalTheme, toggleTheme } = useTheme()
  const theme = globalTheme === 'light' ? 'light' : 'dark'
  const [smoothCursorEnabled, setSmoothCursorEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    const saved = localStorage.getItem('qaly-report-smooth-cursor')
    return saved !== null ? saved === 'true' : true
  })

  const toggleSmoothCursor = useCallback(() => {
    setSmoothCursorEnabled(prev => {
      const next = !prev
      localStorage.setItem('qaly-report-smooth-cursor', String(next))
      return next
    })
  }, [])
  // No longer user-toggleable (the "Motion" control was removed from the top bar) — ambient
  // background motion just follows whatever preference was last saved, defaulting to on.
  const enableParticles = localStorage.getItem('qaly-enable-particles') !== 'false'
  const [isHealthBarFilled, setIsHealthBarFilled] = useState(false)
  const [clientMode, setClientMode] = useState<boolean>(localStorage.getItem('qaly-client-mode') === 'true')
  const [expandedTimelineWeeks, setExpandedTimelineWeeks] = useState<Record<string, boolean>>({})
  const [timelineFilter, setTimelineFilter] = useState<'weekly' | 'sprint' | 'monthly' | 'quarterly'>('weekly')
  const [compareMode, setCompareMode] = useState<boolean>(false)
  const [compareReportA, setCompareReportA] = useState<string>('')
  const [compareReportB, setCompareReportB] = useState<string>('')
  const [isPresentation, setIsPresentation] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [showDefectModal, setShowDefectModal] = useState(false)
  const [showWorkDistributionModal, setShowWorkDistributionModal] = useState(false)
  const [showProductionIssuesModal, setShowProductionIssuesModal] = useState(false)
  const [showSupportEmailsModal, setShowSupportEmailsModal] = useState(false)
  const [showReleaseReadinessModal, setShowReleaseReadinessModal] = useState(false)
  const [showTeamCapacityModal, setShowTeamCapacityModal] = useState(false)
  const [showQualityScoreModal, setShowQualityScoreModal] = useState(false)
  const [showReleaseScopeModal, setShowReleaseScopeModal] = useState(false)
  const [showReleaseFeaturesModal, setShowReleaseFeaturesModal] = useState(false)
  const [showCodeFixesModal, setShowCodeFixesModal] = useState(false)
  const [showTaskWiseStatusModal, setShowTaskWiseStatusModal] = useState(false)

  // Pause expensive ambient canvas while any modal / launch overlay is open
  const particlesPaused =
    showLaunchTriage ||
    showDefectModal ||
    showWorkDistributionModal ||
    showProductionIssuesModal ||
    showSupportEmailsModal ||
    showReleaseReadinessModal ||
    showTeamCapacityModal ||
    showQualityScoreModal ||
    showReleaseScopeModal ||
    showReleaseFeaturesModal ||
    showCodeFixesModal ||
    showTaskWiseStatusModal

  const releasePreviewColumns = useMemo(
    () =>
      resolvePreviewColumns(
        'release',
        data.releaseColumnSchema,
        data.visibleReleaseColumns,
        data.releaseItems,
        dupReleaseColumnsForLabels,
      ),
    // resolvePreviewColumns closes over stable helpers in this render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.releaseColumnSchema, data.visibleReleaseColumns, data.releaseItems, dupReleaseColumnsForLabels],
  )

  const supportPreviewColumns = useMemo(
    () =>
      resolvePreviewColumns(
        'support',
        data.supportColumnSchema,
        data.visibleSupportColumns,
        data.supportTickets,
        dupSupportColumnsForLabels,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.supportColumnSchema, data.visibleSupportColumns, data.supportTickets, dupSupportColumnsForLabels],
  )

  const releaseScopeVisibleColumns = useMemo(() => {
    if (data.releaseColumnSchema?.length) {
      return Object.fromEntries(data.releaseColumnSchema.map(c => [c.id, c.visible !== false]))
    }
    if (data.visibleReleaseColumns) return data.visibleReleaseColumns
    const map: Record<string, boolean> = {}
    for (const c of releasePreviewColumns) map[c.id] = true
    return map
  }, [data.releaseColumnSchema, data.visibleReleaseColumns, releasePreviewColumns])
  const [hoveredKPI, setHoveredKPI] = useState<string | null>(null)
  const [expandedKPICategories, setExpandedKPICategories] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('qaly-expanded-kpi-categories')
    return saved ? JSON.parse(saved) : {}
  })
  const [aiSummary, setAiSummary] = useState({
    achievements: [
      'Successfully validated the core checkout flows, bringing mobile friction down by 14% month-over-month.',
      'Passed release criteria for 3 out of 4 major items, keeping automation tests at 76%.',
      'Resolved checkout failure exception logs with zero SLAs breached.'
    ],
    risks: [
      'User Profile redesign failed testing due to API schema mismatches, pushing target release by one week.',
      'Staff bottlenecks: Elena is over-allocated on both Safari check-out issues and password support.',
      'MTD analysis shows a slight rise in database schema exceptions.'
    ],
    trends: [
      'Open defects decreased from 15 to 9 (-40%), continuing a downward trend for three consecutive weeks.',
      'Automation coverage increased +4% since last week, heading towards the Q2 goal of 80%.',
      'Average ticket resolution time dropped from 24 hours to 18 hours.'
    ],
    recommendations: [
      'Isolate checkout staging environments to prevent configuration drifts.',
      'Delegate standard ticket reviews to Marcus/Elena to offload critical regression flows.',
      'Enforce API integration test validation checks prior to merging backend sprint patches.'
    ]
  })
  const [isGeneratingAI, setIsGeneratingAI] = useState(false)
  const [activeSection, setActiveSection] = useState('overview')
  const [scrollBounds, setScrollBounds] = useState<{ canScrollUp: boolean; canScrollDown: boolean }>({
    canScrollUp: false,
    canScrollDown: true
  })

  const sectionsRef = {
    overview: useRef<HTMLDivElement>(null),
    kpis: useRef<HTMLDivElement>(null),
    sprintHealth: useRef<HTMLDivElement>(null),
    releaseTesting: useRef<HTMLDivElement>(null),
    releaseBugStatus: useRef<HTMLDivElement>(null),
    supportLog: useRef<HTMLDivElement>(null),
    defects: useRef<HTMLDivElement>(null),
    charts: useRef<HTMLDivElement>(null),
    aiSummary: useRef<HTMLDivElement>(null),
    comparison: useRef<HTMLDivElement>(null),
    historyDashboard: useRef<HTMLDivElement>(null),
    details: useRef<HTMLDivElement>(null),
    team: useRef<HTMLDivElement>(null),
    roadmap: useRef<HTMLDivElement>(null)
  }

  // Load report data: prefer URL reportId → Supabase fetch, fallback to localStorage
  useEffect(() => {
    if (reportIdFromUrl) {
      // Try to find in already-loaded savedReports first
      const found = savedReports.find(r => r.id === reportIdFromUrl)
      if (found) {
        setData(ensureFormData(withLiveDisplayPrefs({
          ...found.form,
          projectId: found.form.projectId || found.projectId,
          projectName: found.form.projectName || found.project,
        })))
        setReportMeta({ generatedDate: found.generatedDate, status: found.status, createdBy: found.createdBy })
        setIsLoaded(true)
        setReportIdResolved(true)
        return
      }
      // Not in cache yet — fetch from Supabase directly
      import('@/lib/supabase').then(({ supabase }) => {
        supabase
          .from('weekly_reports')
          .select('*')
          .eq('id', reportIdFromUrl)
          .single()
          .then(({ data: row, error }) => {
            if (!error && row) {
              setData(ensureFormData(withLiveDisplayPrefs({ ...row.form_data, projectId: row.project_id, projectName: row.project })))
              setReportMeta({ generatedDate: row.generated_date, status: row.status, createdBy: row.created_by })
            } else {
              // Fallback to localStorage if Supabase fetch fails
              const raw = localStorage.getItem('current-qa-report-data')
              if (raw) { try { setData(ensureFormData(JSON.parse(raw))) } catch { } }
            }
            setIsLoaded(true)
            setReportIdResolved(true)
          })
      })
    } else if (!isLoaded) {
      // No reportId in URL — use savedReports or localStorage
      if (activeHistory.length > 0) {
        const latest = activeHistory[0]
        setData(ensureFormData({
          ...latest.form,
          projectId: latest.form.projectId || latest.projectId,
          projectName: latest.form.projectName || latest.project,
        }))
        setReportMeta({ generatedDate: latest.generatedDate, status: latest.status, createdBy: latest.createdBy })
      }
      setIsLoaded(true)
      setReportIdResolved(true)
    } else {
      setReportIdResolved(true)
    }
  }, [reportIdFromUrl, savedReports, isLoaded])




  // ── Calculation Utilities ──────────────────────────────────────────────────
  // Release Pass Rate — same pass matcher as /qa-report Release table & quality score
  // (Pass / Passed / Completed / Success, case-insensitive). Exact `=== 'Pass'`
  // missed live DUP statuses and showed 0% incorrectly.
  const releaseCount = data.releaseItems.length
  const releasePassed = data.releaseItems.filter(i => isPassStatus(i?.status)).length
  const releaseFailed = data.releaseItems.filter(i => isFailStatus(i?.status)).length
  const releaseBlocked = data.releaseItems.filter(i => isBlockedStatus(i?.status)).length
  const passRate = releaseCount ? Math.round((releasePassed / releaseCount) * 100) : 0

  // Defect Closure — prefer uploaded Release Bug Status (live sheet metrics);
  // fall back to manual Defects — Last Week fields from the form.
  const bugMetrics = data.releaseBugStatus?.metrics
  const activeDefectsTotal = bugMetrics?.totalBugs || data.defectsLastWeek.reported
  const defectClosureRate = bugMetrics && bugMetrics.totalBugs > 0
    ? Math.round(bugMetrics.closurePercentage)
    : (data.defectsLastWeek.reported
      ? Math.round((data.defectsLastWeek.closed / data.defectsLastWeek.reported) * 100)
      : 0)

  // ── Executive Quality Score Calculation ──
  const qualityStats = calculateQAScore(data)

  // ── Theme Gallery configurations (Soft Modern Fintech) ──
  const getThemeStyles = () => {
    if (theme === 'light') {
      return {
        bg: 'bg-[#F2F2F0] text-[#111111]',
        card: 'bg-white border border-black/[0.06] rounded-[24px] transition-all duration-200',
        accent: 'text-[#111111]',
        accentBg: 'bg-[#DDF53A] text-[#111111] hover:bg-[#d2ea2e] font-semibold rounded-xl transition-all',
        border: 'border-black/[0.06]',
        glow: 'shadow-[0_2px_16px_rgba(17,17,17,0.03)]',
        font: 'font-sans',
        chartColors: ['#7C8B5C', '#D47A5B', '#D69CA6', '#DDF53A', '#8C8C87'],
        softCard: 'bg-white border border-black/[0.06] rounded-[24px] transition-all duration-200',
        gradientWarm: 'bg-gradient-to-br from-[#D47A5B] to-[#D69CA6]',
        gradientCool: 'bg-gradient-to-br from-[#7C8B5C] to-[#DDF53A]'
      }
    } else {
      return {
        bg: 'bg-[#0E0F0E] text-[#F5F5F3]',
        card: 'bg-[#161716] border border-white/[0.07] rounded-[24px] transition-all duration-200',
        accent: 'text-[#DDF53A]',
        accentBg: 'bg-[#DDF53A] text-[#111111] hover:bg-[#d2ea2e] font-semibold rounded-xl transition-all',
        border: 'border-white/[0.07]',
        glow: 'shadow-[0_6px_24px_rgba(0,0,0,0.28)]',
        font: 'font-sans',
        chartColors: ['#9EB078', '#E48E70', '#E2ABB5', '#DDF53A', '#9E9E96'],
        softCard: 'bg-[#161716] border border-white/[0.07] rounded-[24px] transition-all duration-200',
        gradientWarm: 'bg-gradient-to-br from-[#C85E47] to-[#D69CA6]',
        gradientCool: 'bg-gradient-to-br from-[#7C8B5C] to-[#9EB078]'
      }
    }
  }

  const tS = getThemeStyles()

  // ── Sprint Health calculations (from Release Testing Status only) ──
  const totalCases = data.releaseItems.length
  const passedCases = releasePassed
  const failedCases = releaseFailed
  const blockedCases = releaseBlocked
  const inProgressCases = data.releaseItems.filter(i => isInProgressStatus(i?.status)).length
  const notStartedCases = data.releaseItems.filter(i => isNotStartedStatus(i?.status)).length

  const sprintHealthScore = totalCases > 0 ? Math.round((passedCases / totalCases) * 100) : 100

  // ── Release Readiness Meter calculations ──
  // Use Release Bug Status data if available, otherwise fall back to manual defects
  const releaseBugData = data.releaseBugStatus?.metrics
  /**
   * Open bugs = every bug that is not Closed (total - completed), i.e. the
   * `openBugs` the parser already derives, and the same number shown by the
   * "Open" KPI card and the Defect Status modal.
   *
   * Deferred and invalid bugs are included: this is deliberately the strict
   * "anything not closed" reading, so a large rejected/duplicate pile will
   * lower readiness. Subtract `invalidBugs` here if that is ever unwanted.
   *
   * Previously this used `activeBugs`, which silently excluded "resolved /
   * ready for QA" work that is fixed but not yet verified, flattering the
   * readiness score.
   */
  const openBugsCount = releaseBugData
    ? (releaseBugData.openBugs ?? Math.max(0, (releaseBugData.totalBugs ?? 0) - (releaseBugData.completedBugs ?? 0)))
    : data.defectsLastWeek.open

  /** Same rule applied to a historical report, for sparklines. */
  const openBugsOf = (f: QAReportForm): number => {
    const m = f.releaseBugStatus?.metrics
    return m
      ? (m.openBugs ?? Math.max(0, (m.totalBugs ?? 0) - (m.completedBugs ?? 0)))
      : f.defectsLastWeek?.open ?? 0
  }
  const closureRate = releaseBugData?.closurePercentage ??
    (data.defectsLastWeek.reported > 0 ? (data.defectsLastWeek.closed / data.defectsLastWeek.reported) * 100 : 100)

  const passPctFactor = totalCases > 0 ? passedCases / totalCases : 1.0
  // Open Bugs Factor: logarithmic scale for better distribution
  const openBugsFactor = openBugsCount === 0 ? 1.0 : Math.max(0, (100 - (Math.log10(openBugsCount + 1) * 40)) / 100)

  // Simplified formula: Pass Rate (60%) + Open Bugs Factor (40%)
  const releaseReadinessScore = Math.max(0, Math.min(100, Math.round(
    (passPctFactor * 60) + (openBugsFactor * 40)
  )))

  // ── WoW Comparison Calculations ──
  // Only compare against Final reports (excludes drafts)
  const getPreviousReport = (): QAReportForm | null => {
    const curIndex = finalReportsOnly.findIndex(r => r.form.weekStart === data.weekStart)
    if (curIndex !== -1 && curIndex + 1 < finalReportsOnly.length) {
      return finalReportsOnly[curIndex + 1].form
    }
    if (curIndex === -1 && finalReportsOnly.length > 0) {
      return finalReportsOnly[0].form
    }
    return null
  }

  const prevReport = getPreviousReport()

  const getMetricComparison = (
    name: string,
    thisVal: number,
    lastVal: number | undefined,
    type: 'lower-better' | 'higher-better' | 'neutral'
  ) => {
    const hasLast = lastVal !== undefined
    const diff = hasLast ? thisVal - (lastVal || 0) : 0

    let percentStr = 'New'
    let percentNum = 0
    let trend: 'improved' | 'regression' | 'neutral' | 'no-change' = 'no-change'
    let trendSymbol = '▬'
    let badgeText = 'No Change'

    if (hasLast) {
      if (lastVal === 0 && thisVal === 0) {
        percentStr = 'No Change'
        trend = 'no-change'
        badgeText = '▬ No Change'
      } else if (lastVal === 0) {
        percentStr = 'New'
        trend = type === 'lower-better' ? 'regression' : type === 'higher-better' ? 'improved' : 'neutral'
        trendSymbol = '▲'
        badgeText = `▲ New`
      } else {
        const pct = Math.round((diff / lastVal) * 100)
        percentNum = Math.abs(pct)

        if (pct === 0) {
          trend = 'no-change'
          badgeText = '▬ No Change'
        } else {
          trendSymbol = pct > 0 ? '▲' : '▼'
          percentStr = `${Math.abs(pct)}%`

          if (type === 'lower-better') {
            trend = pct < 0 ? 'improved' : 'regression'
            badgeText = `${trendSymbol} ${percentStr} ${pct < 0 ? 'Improved' : 'Increased'}`
          } else if (type === 'higher-better') {
            trend = pct > 0 ? 'improved' : 'regression'
            badgeText = `${trendSymbol} ${percentStr} ${pct > 0 ? 'Improved' : 'Reduced'}`
          } else {
            trend = 'neutral'
            badgeText = `${trendSymbol} ${percentStr} ${pct > 0 ? 'Increased' : 'Reduced'}`
          }
        }
      }
    }

    return {
      name,
      thisVal,
      lastVal: hasLast ? lastVal : '—',
      percentStr,
      percentNum,
      trend,
      trendSymbol,
      badgeText,
      hasLast
    }
  }

  const comparisons = [
    getMetricComparison('Support Tickets', data.supportTickets?.length || 0, prevReport?.supportTickets?.length || 0, 'lower-better'),
    getMetricComparison('Defects', data.defectsLastWeek.reported, prevReport?.defectsLastWeek.reported, 'lower-better'),
    getMetricComparison('Total Production Issues', data.lastWeek.productionIssues, prevReport?.lastWeek.productionIssues, 'lower-better'),
    getMetricComparison('Escaped Defects', data.lastWeek.escapedDefects, prevReport?.lastWeek.escapedDefects, 'lower-better'),
    getMetricComparison('Features Completed', data.newFeatures, prevReport?.newFeatures, 'higher-better'),
    getMetricComparison('Testing Completed', data.releaseItems.length, prevReport?.releaseItems.length, 'higher-better')
  ]

  const generateWowSummary = (comps: any[]): string => {
    const improvements = comps.filter(c => c.trend === 'improved' && c.trendSymbol === '▼').map(c => `${c.name.toLowerCase()} decreased by ${c.percentStr}`)
    const featureImps = comps.filter(c => c.trend === 'improved' && c.trendSymbol === '▲').map(c => `${c.name.toLowerCase()} increased by ${c.percentStr}`)
    const regressions = comps.filter(c => c.trend === 'regression' && c.trendSymbol === '▲').map(c => `${c.name.toLowerCase()} increased by ${c.percentStr}`)
    const featureRegs = comps.filter(c => c.trend === 'regression' && c.trendSymbol === '▼').map(c => `${c.name.toLowerCase()} reduced by ${c.percentStr}`)

    const impParts = [...improvements, ...featureImps]
    const regParts = [...regressions, ...featureRegs]

    let text = ''
    if (impParts.length > 0) {
      text += `Support tickets and defect validation showed improvement: ${impParts.join(', ')}. `
    }
    if (regParts.length > 0) {
      text += `${impParts.length > 0 ? 'However, there ' : 'There '} are indicators requiring focus: ${regParts.join(', ')}. `
    }
    const stable = comps.filter(c => c.trend === 'no-change')
    if (stable.length > 0) {
      text += `Metrics for ${stable.map(s => s.name.toLowerCase()).join(' and ')} remained stable compared to the previous week.`
    }
    return text || 'All core weekly QA metrics remained stable and unchanged from the previous cycle.'
  }

  // ── Snapshot Comparison calculations ──
  const getComparisonWinner = (reportA: QAReportForm, reportB: QAReportForm) => {
    const passRateA = reportA.releaseItems.length ? reportA.releaseItems.filter(i => isPassStatus(i?.status)).length / reportA.releaseItems.length : 1.0
    const passRateB = reportB.releaseItems.length ? reportB.releaseItems.filter(i => isPassStatus(i?.status)).length / reportB.releaseItems.length : 1.0

    if (passRateB > passRateA) return `${reportB.reportTitle || 'Report B'} (Higher Release Pass Rate)`
    if (passRateA > passRateB) return `${reportA.reportTitle || 'Report A'} (Higher Release Pass Rate)`
    return 'Tie'
  }

  const getBiggestImprovement = (reportA: QAReportForm, reportB: QAReportForm) => {
    const changes = [
      { name: 'Support Tickets', change: ((reportB.supportEmails - reportA.supportEmails) / (reportA.supportEmails || 1)) * 100, type: 'lower' },
      { name: 'Defects Reported', change: ((reportB.defectsLastWeek.reported - reportA.defectsLastWeek.reported) / (reportA.defectsLastWeek.reported || 1)) * 100, type: 'lower' },
      { name: 'Features Completed', change: ((reportB.newFeatures - reportA.newFeatures) / (reportA.newFeatures || 1)) * 100, type: 'higher' }
    ]

    const sorted = changes.map(c => {
      const positiveValue = c.type === 'lower' ? -c.change : c.change
      return { ...c, positiveValue }
    }).sort((a, b) => b.positiveValue - a.positiveValue)

    if (sorted[0] && sorted[0].positiveValue > 0) {
      return `${sorted[0].name} (${Math.round(sorted[0].positiveValue)}% Improved)`
    }
    return 'None'
  }

  // ── Confetti "Popper" Particle system on health score > 90% ──
  // Simulates two physical party-popper cannons firing from the bottom corners:
  // a fast upward burst that arcs under gravity, with air-drag deceleration,
  // per-axis 3D tumble (rotateX/Y/Z) so strips catch the "light" as they flip,
  // and a gentle side-to-side flutter as pieces settle — plus a soft fade-out
  // near the floor instead of an abrupt pop-out-of-existence.
  interface ConfettiPiece {
    x: number
    y: number
    vx: number
    vy: number
    gravity: number
    drag: number
    rotX: number
    rotY: number
    rotZ: number
    rotXSpeed: number
    rotYSpeed: number
    rotZSpeed: number
    wobblePhase: number
    wobbleSpeed: number
    wobbleAmp: number
    color: string
    width: number
    height: number
    shape: 'strip' | 'square' | 'circle'
    delay: number
    age: number
    opacity: number
  }

  const [confetti, setConfetti] = useState<ConfettiPiece[]>([])

  const spawnConfettiBurst = () => {
    const colors = ['#d4af37', '#facc15', '#fef08a', '#f5f5f5', '#eab308']
    const shapes: ConfettiPiece['shape'][] = ['strip', 'strip', 'square', 'circle']
    const w = window.innerWidth
    const h = window.innerHeight

    const makeCannon = (originX: number, baseAngleDeg: number, count: number): ConfettiPiece[] =>
      Array.from({ length: count }, () => {
        const spreadDeg = (Math.random() - 0.5) * 55
        const angle = ((baseAngleDeg + spreadDeg) * Math.PI) / 180
        const speed = 9 + Math.random() * 10
        const shape = shapes[Math.floor(Math.random() * shapes.length)]
        const isStrip = shape === 'strip'
        return {
          x: originX,
          y: h + 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 0.32 + Math.random() * 0.1,
          drag: 0.986 + Math.random() * 0.008,
          rotX: Math.random() * 360,
          rotY: Math.random() * 360,
          rotZ: Math.random() * 360,
          rotXSpeed: (Math.random() - 0.5) * 22,
          rotYSpeed: (Math.random() - 0.5) * 22,
          rotZSpeed: (Math.random() - 0.5) * 14,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.08 + Math.random() * 0.1,
          wobbleAmp: 0.6 + Math.random() * 1.2,
          color: colors[Math.floor(Math.random() * colors.length)],
          width: isStrip ? 4 + Math.random() * 3 : 6 + Math.random() * 4,
          height: isStrip ? 10 + Math.random() * 8 : shape === 'circle' ? 6 + Math.random() * 4 : 6 + Math.random() * 4,
          shape,
          delay: Math.floor(Math.random() * 10),
          age: 0,
          opacity: 1
        }
      })

    // Two cannons fire from the bottom corners, arcing up and inward across the screen.
    const leftCannon = makeCannon(w * 0.08, -62, 90)
    const rightCannon = makeCannon(w * 0.92, -118, 90)
    setConfetti([...leftCannon, ...rightCannon])
  }

  useEffect(() => {
    if (qualityStats.score >= 90) {
      spawnConfettiBurst()
      toast({ title: 'Quality Goal Achieved! 🏆', description: 'QA Health score has exceeded 90% this week.' })
    }
  }, [qualityStats.score])

  useEffect(() => {
    if (confetti.length === 0) return
    let animationFrameId: number
    const floor = window.innerHeight
    const fadeZone = 140

    const updateConfetti = () => {
      setConfetti(prev => {
        const next = prev
          .map(p => {
            if (p.delay > 0) return { ...p, delay: p.delay - 1 }
            const vy = (p.vy + p.gravity)
            const vx = p.vx * p.drag
            const wobblePhase = p.wobblePhase + p.wobbleSpeed
            const x = p.x + vx + Math.sin(wobblePhase) * p.wobbleAmp
            const y = p.y + vy
            const distanceToFloor = floor - y
            const opacity = distanceToFloor < fadeZone ? Math.max(0, distanceToFloor / fadeZone) : 1
            return {
              ...p,
              x,
              y,
              vx,
              vy,
              wobblePhase,
              rotX: p.rotX + p.rotXSpeed,
              rotY: p.rotY + p.rotYSpeed,
              rotZ: p.rotZ + p.rotZSpeed,
              age: p.age + 1,
              opacity
            }
          })
          .filter(p => p.y < floor + 20 && p.opacity > 0.01)
        if (next.length > 0) {
          animationFrameId = requestAnimationFrame(updateConfetti)
        }
        return next
      })
    }
    animationFrameId = requestAnimationFrame(updateConfetti)
    return () => cancelAnimationFrame(animationFrameId)
  }, [confetti.length])

  // ── Mount: fetch remote reports ──
  useEffect(() => {
    if (data?.projectId) {
      fetchReports(data.projectId)
    } else {
      fetchReports()
    }
  }, [data?.projectId])

  // Resolves display names for any "Create New" custom columns (added during
  // Import from DUP) so this dashboard can label them correctly instead of
  // falling back to their raw internal_key — scoped to this report's own
  // project so a differently-scoped column config left over in the shared
  // store from another project/page doesn't produce a wrong label.
  useEffect(() => {
    const columnConfigStore = useColumnConfigStore.getState()
    columnConfigStore.fetchColumnConfigs('support', data?.projectId || null)
    columnConfigStore.fetchColumnConfigs('release', data?.projectId || null)
  }, [data?.projectId])

  // Write theme classes
  useEffect(() => {
    localStorage.setItem('qaly-report-theme', theme)
    if (theme === 'light') {
      document.documentElement.classList.add('light')
    } else {
      document.documentElement.classList.remove('light')
    }
  }, [theme])

  // Scroll spy & scroll bounds tracking — rAF-throttled to avoid setState storms while scrolling
  useEffect(() => {
    let raf = 0
    const handleScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const scrollY = window.scrollY
        const scrollHeight = document.documentElement.scrollHeight
        const clientHeight = window.innerHeight

        const canUp = scrollY > 20
        const canDown = scrollY + clientHeight < scrollHeight - 20
        setScrollBounds(prev => (prev.canScrollUp === canUp && prev.canScrollDown === canDown ? prev : { canScrollUp: canUp, canScrollDown: canDown }))

        const scrollPos = scrollY + 200
        const visibleNavIds = new Set(reportNavItems.filter(i => i.show !== false).map(i => i.id))
        let matched: string | null = null
        let bestTop = -Infinity
        for (const [key, ref] of Object.entries(sectionsRef)) {
          if (!visibleNavIds.has(key) || !ref.current) continue
          const offsetHeight = ref.current.offsetHeight
          if (offsetHeight <= 0) continue
          const docTop = ref.current.getBoundingClientRect().top + scrollY
          if (docTop <= scrollPos && docTop > bestTop) {
            bestTop = docTop
            matched = key
          }
        }
        if (matched) {
          setActiveSection(prev => (prev === matched ? prev : matched!))
        }
      })
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll, { passive: true })
    handleScroll()
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [sectionsRef, reportNavItems])

  const scrollToSection = useCallback((section: string) => {
    const targetRef = (sectionsRef as any)[section]
    if (targetRef && targetRef.current) {
      const top = targetRef.current.getBoundingClientRect().top + window.scrollY - 90
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
      setActiveSection(section)
    }
  }, [sectionsRef])

  const presentationSections = useMemo(() => {
    const valid = reportNavItems.filter(item => item.show !== false)
    return valid.length > 0 ? valid : [{ id: 'overview', label: 'Overview', show: true }]
  }, [reportNavItems])

  // Collects all section pixel positions and document boundaries (top=0 and bottom=maxScroll)
  const getSectionOffsets = useCallback(() => {
    const offsets: Array<{ id: string; top: number }> = []
    offsets.push({ id: 'top', top: 0 })
    for (const sec of presentationSections) {
      const ref = (sectionsRef as any)[sec.id]
      if (ref && ref.current) {
        const rect = ref.current.getBoundingClientRect()
        const docTop = Math.max(0, rect.top + window.scrollY - 85)
        offsets.push({ id: sec.id, top: Math.round(docTop) })
      }
    }
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    offsets.push({ id: 'bottom', top: maxScroll })
    const sorted = offsets.sort((a, b) => a.top - b.top)
    const unique: Array<{ id: string; top: number }> = []
    for (const item of sorted) {
      if (unique.length === 0 || item.top - unique[unique.length - 1].top > 50) {
        unique.push(item)
      } else if (item.id === 'bottom') {
        unique[unique.length - 1] = item
      }
    }
    return unique
  }, [presentationSections, sectionsRef])

  const handleNextSection = useCallback(() => {
    const currentY = window.scrollY
    const offsets = getSectionOffsets()
    // Find next offset further down than current scroll position (+35px threshold)
    const nextTarget = offsets.find(o => o.top > currentY + 35)
    if (nextTarget) {
      window.scrollTo({ top: nextTarget.top, behavior: 'smooth' })
      if (nextTarget.id !== 'top' && nextTarget.id !== 'bottom') {
        setActiveSection(nextTarget.id)
      }
    } else {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: maxScroll, behavior: 'smooth' })
    }
  }, [getSectionOffsets])

  const handlePrevSection = useCallback(() => {
    const currentY = window.scrollY
    const offsets = getSectionOffsets()
    // Find targets above current position (-35px threshold)
    const prevTargets = offsets.filter(o => o.top < currentY - 35)
    if (prevTargets.length > 0) {
      const prevTarget = prevTargets[prevTargets.length - 1]
      window.scrollTo({ top: prevTarget.top, behavior: 'smooth' })
      if (prevTarget.id !== 'top' && prevTarget.id !== 'bottom') {
        setActiveSection(prevTarget.id)
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      setActiveSection('overview')
    }
  }, [getSectionOffsets])

  const exitPresentation = useCallback(() => {
    const isFs = !!(
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement
    )
    if (isFs) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => { })
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen()
      }
    }
    setIsPresentation(false)
  }, [])

  const enterPresentation = useCallback(() => {
    const el = document.documentElement
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => { })
    } else if ((el as any).webkitRequestFullscreen) {
      (el as any).webkitRequestFullscreen()
    }
    setIsPresentation(true)
    scrollToSection('overview')
  }, [scrollToSection])

  const togglePresentation = useCallback(() => {
    if (!isPresentation) {
      enterPresentation()
    } else {
      exitPresentation()
    }
  }, [isPresentation, enterPresentation, exitPresentation])

  // Sync presentation state when user exits fullscreen (e.g. by pressing Esc in browser)
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      )
      if (!isFs && isPresentation) {
        setIsPresentation(false)
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    document.addEventListener('mozfullscreenchange', handleFullscreenChange)
    document.addEventListener('MSFullscreenChange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange)
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange)
    }
  }, [isPresentation])

  // Keyboard navigation for Presentation (Esc, Arrow keys, Space)
  useEffect(() => {
    if (!isPresentation) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        exitPresentation()
        return
      }

      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault()
        handleNextSection()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        handlePrevSection()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPresentation, exitPresentation, handleNextSection, handlePrevSection])

  const toggleKPICategory = (categoryId: string) => {
    const newState = {
      ...expandedKPICategories,
      [categoryId]: !expandedKPICategories[categoryId]
    }
    setExpandedKPICategories(newState)
    localStorage.setItem('qaly-expanded-kpi-categories', JSON.stringify(newState))
  }

  // ── Generates dynamically refined summaries (Comparing history) ───────────
  const handleAIGenerate = async () => {
    if (!aiEnabled) {
      toast({ title: 'AI Disabled', description: AI_DISABLED_BY_ADMIN, variant: 'destructive' })
      return
    }
    if (notifyIfRestricted()) return
    if (!canGenerateAI) {
      toast({ title: 'Permission Denied', description: AI_PERMISSION_DENIED, variant: 'destructive' })
      return
    }
    setIsGeneratingAI(true)
    try {
      const prevSummaries = activeHistory.slice(-5).map(r => ({
        week: r.week,
        emails: r.form.supportEmails,
        features: r.form.newFeatures,
        fixes: r.form.codeFixes,
        defects: r.form.defectsLastWeek
      }))

      const statsPrompt = `
Generate a professional weekly QA executive summary for project "${data.projectName}".
Compare current week's performance against the last 5 saved reports in our database.
Historical summary records: ${JSON.stringify(prevSummaries)}
Current week metrics:
- Week Start: ${data.weekStart}, End: ${data.weekEnd}
- Support Emails: ${data.supportEmails}
- New Features: ${data.newFeatures}
- Code Fixes: ${data.codeFixes}
- Defects Raised: ${JSON.stringify(data.defectsLastWeek)}
- Release Testing Items pass rate: ${data.releaseItems.filter(r => r?.status === 'Pass').length}/${data.releaseItems.length} passed.

Write a custom dynamic executive review indicating actual trends (e.g. increase or decrease of defect rates or ticket backlogs).
Return ONLY a valid JSON object matching this structure:
{
  "achievements": ["achievement 1 comparing previous weeks", "achievement 2", "achievement 3"],
  "risks": ["risk 1 based on backlog trends", "risk 2", "risk 3"],
  "trends": ["trend 1 with trend percentages", "trend 2", "trend 3"],
  "recommendations": ["recommendation 1 based on historical metrics", "recommendation 2", "recommendation 3"]
}
Do not return markdown wraps, only raw JSON text.
`
      const rawResponse = await AIService.callAI({
        prompt: statsPrompt,
        options: {
          module: 'qa-report',
          systemPrompt: 'You are an elite QA Director. Review the historical data and format a structured response as JSON.'
        }
      })
      const cleaned = rawResponse.replace(/^```[\w]*\n?|\n?```$/g, '').trim()
      const parsed = JSON.parse(cleaned)
      if (parsed.achievements && parsed.risks && parsed.trends) {
        setAiSummary(parsed)
        toast({ title: 'AI Refined!', description: 'Executive summary customized based on historical analysis.' })
      } else {
        throw new Error('Incomplete JSON schema returned')
      }
    } catch (e: unknown) {
      console.warn('AI summary generation failed. Using default.', String(e instanceof Error ? e.message : e ?? '').replace(/[\r\n]/g, ' '))
      toast({
        title: 'Refinement Offline',
        description: 'Using pre-calculated QA analytics summary.',
        variant: 'destructive'
      })
    } finally {
      setIsGeneratingAI(false)
    }
  }

  // ── Historical Progress Metrics (Sparkline arrays) ──
  const getHistoricalValues = (extractor: (f: QAReportForm) => number): number[] => {
    return activeHistory.slice(-5).map(h => extractor(h.form))
  }

  // ── Weekly Progress Timeline calculations ──
  const timelineData = data.customTimeline && data.customTimeline.length > 0
    ? data.customTimeline
    : activeHistory.slice(-5).map((h, i, arr) => {
      let emailChange = '➜'
      if (i > 0) {
        const prev = arr[i - 1].form.supportEmails
        const diff = h.form.supportEmails - prev
        if (diff > 0) emailChange = `▲ +${Math.round((diff / (prev || 1)) * 100)}%`
        else if (diff < 0) emailChange = `▼ ${Math.round((diff / (prev || 1)) * 100)}%`
      }

      return {
        id: h.id,
        week: h.week || `${h.form.weekStart} – ${h.form.weekEnd}`,
        emails: h.form.supportEmails,
        features: h.form.newFeatures,
        fixes: h.form.codeFixes,
        openDefects: h.form.defectsLastWeek.open,
        closedDefects: h.form.defectsLastWeek.closed,
        healthScore: calculateQAScore(h.form).score,
        emailChange,
        rawForm: h.form
      }
    })

  // ── Historical Analytics Charts Data ──
  // Mirrors Week-over-Week: Final reports only, so unsaved drafts never distort
  // the trend lines. A draft therefore does not appear in its own charts.
  const historicalChartsData = finalReportsOnly.map(h => {
    const passCount = h.form.releaseItems.filter((i: any) => isPassStatus(i?.status)).length
    const failCount = h.form.releaseItems.filter((i: any) => isFailStatus(i?.status)).length
    const blockedCount = h.form.releaseItems.filter((i: any) => isBlockedStatus(i?.status)).length

    return {
      name: h.week?.split('–')[0]?.trim() || h.form.weekStart,
      emails: h.form.supportEmails,
      features: h.form.newFeatures,
      fixes: h.form.codeFixes,
      reportedDefects: h.form.defectsLastWeek.reported,
      closedDefects: h.form.defectsLastWeek.closed,
      healthScore: calculateQAScore(h.form).score,
      productionIssuesProd: h.form.lastWeek.productionIssues ?? 0,
      fixesForValidationProd: h.form.lastWeek.fixesForValidation ?? 0,
      escapedDefectsProd: h.form.lastWeek.escapedDefects ?? 0,
      supportProd: h.form.lastWeek.support,
      teamSize: h.form.newFeatureTeam.length + h.form.supportTeam.length + h.form.automationTeam.length,
      passFeatures: passCount,
      failFeatures: failCount,
      blockedFeatures: blockedCount
    }
  })


  // ── Table Adapters ──
  const prodIssuesData = [
    { category: 'Total Production Issues', lastWeek: data.lastWeek.productionIssues ?? 0, mtd: data.monthToDate.productionIssues ?? 0 },
    { category: 'Fixes for Validation', lastWeek: data.lastWeek.fixesForValidation ?? 0, mtd: data.monthToDate.fixesForValidation ?? 0 },
    { category: 'Escaped Defects', lastWeek: data.lastWeek.escapedDefects ?? 0, mtd: data.monthToDate.escapedDefects ?? 0 },
  ]

  // Work Distribution - using actual data from tables
  const supportTicketsCount = data.supportTickets?.length || 0
  const newFeaturesCount = data.releaseItems?.length || 0
  const totalWorkUnits = supportTicketsCount + newFeaturesCount

  const workDistributionData = [
    { name: 'Support Tickets Fix', value: supportTicketsCount, hex: classicColor('violet', theme) },
    { name: 'New Features', value: newFeaturesCount, hex: classicColor('blue', theme) }
  ]

  // Use Release Bug Status data if available, then Task-Wise Status, otherwise fall back to manual entry
  const releaseBugMetrics = data.releaseBugStatus?.metrics
  const taskWiseOverallStatus = data.taskWiseStatus?.overallStatus
  
  // Soft Modern Fintech status colors
  const getDefectStatusColor = (status: string, idx: number): string => {
    const s = (status || '').toLowerCase()
    if (['closed', 'done', 'completed', 'resolved', 'verified'].some(v => s.includes(v))) return classicColor('emerald', theme)
    if (['open', 'new', 'active'].some(v => s.includes(v))) return classicColor('lavender', theme)
    if (['in progress', 'in-progress', 'wip'].some(v => s.includes(v))) return classicColor('amber', theme)
    if (['blocked', 'failed', 'rejected'].some(v => s.includes(v))) return classicColor('rose', theme)
    if (['deferred', 'on hold', 'pending'].some(v => s.includes(v))) return classicColor('amber', theme)
    if (['fixed', 'ready'].some(v => s.includes(v))) return classicColor('blue', theme)
    const palette = [
      classicColor('emerald', theme),
      classicColor('violet', theme),
      classicColor('lavender', theme),
      classicColor('amber', theme),
      classicColor('slate', theme),
    ]
    return palette[idx % palette.length]
  }
  
  const defectStatusData = releaseBugMetrics ? [
    { name: 'Active Defects', value: releaseBugMetrics.activeBugs, hex: classicColor('rose', theme) },
    { name: 'Resolved (Ready for QA)', value: releaseBugMetrics.resolvedBugs, hex: classicColor('amber', theme) },
    { name: 'Closed', value: releaseBugMetrics.completedBugs, hex: classicColor('emerald', theme) },
    ...(releaseBugMetrics.deferredBugs > 0 ? [{ name: 'Deferred', value: releaseBugMetrics.deferredBugs, hex: classicColor('violet', theme) }] : []),
    ...(releaseBugMetrics.invalidBugs > 0 ? [{ name: 'Invalid/Won\'t Fix', value: releaseBugMetrics.invalidBugs, hex: classicColor('slate', theme) }] : [])
  ] : taskWiseOverallStatus?.length ? taskWiseOverallStatus.map((item: any, idx: number) => ({
    name: item.status,
    value: item.count,
    hex: getDefectStatusColor(item.status, idx)
  })) : [
    { name: 'Open Defects', value: data.defectsLastWeek.open, hex: classicColor('rose', theme) },
    { name: 'Fixed Defects', value: data.defectsLastWeek.fixed, hex: classicColor('amber', theme) },
    { name: 'Closed Defects', value: data.defectsLastWeek.closed, hex: classicColor('emerald', theme) }
  ]

  const totalDefects = useMemo(() => {
    return defectStatusData.reduce((acc: number, curr: any) => acc + (Number(curr.value) || 0), 0)
  }, [defectStatusData])

  // Extract all team members from "Team Resource Allocation" (Feature, Support, Automation, and Capacity)
  const allTeamMembers = useMemo(() => {
    const list: string[] = []
    if (Array.isArray(data.newFeatureTeam)) list.push(...data.newFeatureTeam)
    if (Array.isArray(data.supportTeam)) list.push(...data.supportTeam)
    if (Array.isArray(data.automationTeam)) list.push(...data.automationTeam)
    if ((data as any).teamCapacity?.records && Array.isArray((data as any).teamCapacity.records)) {
      (data as any).teamCapacity.records.forEach((r: any) => {
        if (r?.employeeName) list.push(r.employeeName)
      })
    }
    const cleanList = list.map(n => String(n || '').trim()).filter(Boolean)
    return Array.from(new Set(cleanList))
  }, [data.newFeatureTeam, data.supportTeam, data.automationTeam, (data as any).teamCapacity])

  // ── Exports ──
  const exportFileBase = `${slugifyName(data.projectName || 'qa-report')}-${data.weekStart || 'report'}`

  const downloadMarkdown = () => {
    try {
      const md = buildReportMarkdown(data, reportMeta)
      downloadTextFile(`${exportFileBase}.md`, 'text/markdown', md)
      toast({ title: 'Markdown Exported', description: 'Full report downloaded as a Markdown file.' })
    } catch (err) {
      console.error('Markdown export failed:', err)
      toast({
        variant: 'destructive',
        title: 'Export Failed',
        description: 'Could not build the Markdown file. Please try again.',
      })
    }
  }

  const downloadHTML = () => {
    try {
      const html = buildReportHTML(data, reportMeta)
      downloadTextFile(`${exportFileBase}.html`, 'text/html', html)
      toast({ title: 'HTML Exported', description: 'Standalone report page downloaded — open it in any browser.' })
    } catch (err) {
      console.error('HTML export failed:', err)
      toast({
        variant: 'destructive',
        title: 'Export Failed',
        description: 'Could not build the HTML page. Please try again.',
      })
    }
  }

  /**
   * "Print to PDF" — a WYSIWYG print of the live dashboard.
   *
   * `qaly-print-live` on <html> switches off the global print reset in
   * index.css (which flattens the app to white paper with dark ink for ordinary
   * pages), so this dashboard's own print stylesheet governs and the PDF matches
   * what is on screen. The low-ink alternative is "Print Friendly Report".
   *
   * Also closes the export menu and any open modal first, since a modal overlay
   * would otherwise be captured in the output.
   */
  const runPrint = () => {
    setShowExportMenu(false)
    setShowDefectModal(false)
    setShowWorkDistributionModal(false)
    setShowProductionIssuesModal(false)
    setShowSupportEmailsModal(false)
    setShowReleaseReadinessModal(false)
    setShowTeamCapacityModal(false)
    setShowQualityScoreModal(false)
    setShowReleaseScopeModal(false)
    setShowReleaseFeaturesModal(false)
    setShowCodeFixesModal(false)

    const PRINT_LIVE_CLASS = 'qaly-print-live'
    document.documentElement.classList.add(PRINT_LIVE_CLASS)

    let cleaned = false
    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      document.documentElement.classList.remove(PRINT_LIVE_CLASS)
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    // Safety net for engines that never fire `afterprint`. Generous, because the
    // user may sit in the print dialog picking a destination for a while.
    window.setTimeout(cleanup, 120000)

    // Let React commit the closed menu/modals and the class land before printing.
    window.setTimeout(() => {
      try {
        window.print()
      } catch (err) {
        console.error('Print failed:', err)
        cleanup()
        toast({
          variant: 'destructive',
          title: 'Print Unavailable',
          description: 'Your browser blocked printing. Use the browser menu → Print instead.',
        })
      }
    }, 350)
  }

  // Keeps the on-screen colour treatment, on a white page with dark ink.
  const handlePrint = () => runPrint()

  /**
   * "Print Friendly Report" — opens the report as a clean, self-contained
   * light-ink document in a new tab, matching the "Print-Friendly View" pattern
   * used by /daily-report. The user can read it, print it, or save it as PDF
   * from there; nothing about the live dashboard is altered.
   */
  const handlePrintFriendly = () => {
    setShowExportMenu(false)

    let printWindow: Window | null = null
    try {
      printWindow = window.open('', '_blank')
    } catch (err) {
      console.error('Print-friendly window blocked:', err)
    }

    if (!printWindow) {
      toast({
        variant: 'destructive',
        title: 'Popup Blocked',
        description: 'Allow popups for this site to open the print-friendly report, or use Export → HTML Page.',
      })
      return
    }

    try {
      printWindow.document.write(buildReportHTML(data, reportMeta))
      printWindow.document.close()
      printWindow.focus()
      toast({
        title: 'Print-Friendly Report Ready',
        description: 'Opened in a new tab — use the Print button there to print or save as PDF.',
      })
    } catch (err) {
      console.error('Print-friendly render failed:', err)
      try { printWindow.close() } catch { /* already gone */ }
      toast({
        variant: 'destructive',
        title: 'Could Not Open Report',
        description: 'Building the print-friendly view failed. Try Export → HTML Page instead.',
      })
    }
  }

  if (!isLoaded && !showLaunchTriage) {
    return (
      <div className={`qaly-report-preview-scope relative min-h-screen ${smoothCursorEnabled ? 'custom-cursor-active' : ''}`}>
        <SmoothDotCursor enabled={smoothCursorEnabled} theme={theme} />
        <ReportSkeleton theme={theme} />
      </div>
    )
  }

  if (isLoaded && !data.weekStart && !showLaunchTriage) {
    return (
      <div className={`qaly-report-preview-scope relative min-h-screen ${smoothCursorEnabled ? 'custom-cursor-active' : ''}`}>
        <SmoothDotCursor enabled={smoothCursorEnabled} theme={theme} />
        <div className={`min-h-screen flex flex-col items-center justify-center p-6 text-center font-montreal transition-colors duration-300 ${theme === 'dark' ? 'bg-[#070a13] text-white' : 'bg-[#f8fafc] text-slate-900'}`}>
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-6 ${theme === 'dark' ? 'bg-white/5' : 'bg-black/5'}`}>
            <FileText className="w-8 h-8 text-accent-gold" />
          </div>
          <h1 className="text-2xl font-bold font-clash mb-2">No Saved Report Found</h1>
          <p className={`text-sm max-w-sm mb-6 leading-relaxed ${theme === 'dark' ? 'text-white/45' : 'text-slate-500'}`}>
            Create or save a report to launch the Executive Dashboard.
          </p>
          <button onClick={() => window.close()} className="px-6 py-2.5 bg-accent-gold text-black font-extrabold text-xs uppercase tracking-widest rounded-xl hover:bg-yellow-500 transition-colors">
            Go Back to Form
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`qaly-report-preview-scope relative min-h-screen ${smoothCursorEnabled && !showLaunchTriage ? 'custom-cursor-active' : ''}`}>
      <SmoothDotCursor enabled={smoothCursorEnabled && !showLaunchTriage} theme={theme} />
      <DashboardLaunchOverlay
        open={showLaunchTriage}
        projectId={projectIdFromUrl || data.projectId || undefined}
        projectConfigPending={!isLoaded || !reportIdResolved}
        projectName={data.projectName}
        meetingWith={data.meetingWith}
        teamMembers={allTeamMembers}
        supportEmailsCount={typeof data.supportEmails === 'number' ? data.supportEmails : (data.supportTickets?.length || 0)}
        newFeaturesCount={typeof data.newFeatures === 'number' ? data.newFeatures : (data.releaseItems?.length || 0)}
        weekStart={data.weekStart}
        weekEnd={data.weekEnd}
        heroScreen={{
          projectName: data.projectName,
          reportTitle: data.reportTitle,
          subtitle: data.subtitle,
          weekStart: data.weekStart,
          weekEnd: data.weekEnd,
          reportStatus: reportMeta.status,
          supportEmails: data.supportEmails,
          newFeatures: data.newFeatures,
          codeFixes: data.codeFixes,
          qualityScore: qualityStats.score,
          qualityLabel: qualityStats.label,
        }}
        onComplete={handleLaunchTriageComplete}
      >
        {(!isLoaded || !data.weekStart) && showLaunchTriage && (
          <div className={`min-h-screen ${theme === 'dark' ? 'bg-[#070a13]' : 'bg-[#f8fafc]'}`} />
        )}
        {isLoaded && !!data.weekStart && (
          <>
            {/*
              Reveal uses opacity/translate only — avoid filter/scale on this root.
              Those create a containing block that breaks position:fixed modals
              (Release Scope, Defect Status, etc.) and their entrance animations.
            */}
            <motion.div
              className={`qaly-report-root min-h-screen ${tS.font} ${tS.bg} transition-colors duration-300 relative overflow-hidden pb-20 print:overflow-visible`}
              style={{
                background: theme === 'dark' ? '#0E0F0E' : '#F2F2F0',
                fontFamily: "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif",
              }}
              initial={{ opacity: 0, y: 12 }}
              animate={
                (dashboardRevealed || showLaunchTriage)
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: 8 }
              }
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* ── React Confetti "Popper" Layer ── */}
      {confetti.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" style={{ perspective: 600 }}>
          {confetti.map((c, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: c.width,
                height: c.height,
                background: c.color,
                borderRadius: c.shape === 'circle' ? '50%' : 1,
                opacity: c.delay > 0 ? 0 : c.opacity,
                boxShadow: `0 0 3px ${c.color}55`,
                transformStyle: 'preserve-3d',
                transform: `translate3d(${c.x}px, ${c.y}px, 0) rotateX(${c.rotX}deg) rotateY(${c.rotY}deg) rotateZ(${c.rotZ}deg)`,
                willChange: 'transform, opacity'
              }}
            />
          ))}
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(getCustomStyles(theme), { FORCE_BODY: true }) }} />

      {/* ── Immersive Background — subtle warm organic fintech tint ── */}
      <ImmersiveBackground theme={theme} enabled={enableParticles} paused={particlesPaused} />

      {/* ── Floating Nav Bar — Soft Modern Fintech capsule ── */}
      <AnimatePresence>
        {!isPresentation && (
          <motion.header
            key="floating-nav-bar"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed top-3 sm:top-4 inset-x-0 z-40 print:hidden pointer-events-none transition-all duration-300"
          >
            <div
              aria-hidden="true"
              className="absolute -top-4 inset-x-0 h-32 pointer-events-none"
              style={{
                background: theme === 'dark'
                  ? 'linear-gradient(to bottom, rgba(14,15,14,.92) 0%, rgba(14,15,14,.65) 55%, transparent 100%)'
                  : 'linear-gradient(to bottom, rgba(242,242,240,.94) 0%, rgba(242,242,240,.72) 55%, transparent 100%)',
              }}
            />
            <div className="relative w-full max-w-[1600px] mx-auto px-3 sm:px-6">
              <div
                className={`pointer-events-auto relative isolate rounded-full p-1.5 sm:p-2 transition-all duration-200 backdrop-blur-xl ${
                  theme === 'dark'
                    ? 'bg-[#161716]/95 border border-white/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
                    : 'bg-white/95 border border-black/[0.06] shadow-[0_8px_24px_rgba(17,17,17,0.06)]'
                }`}
              >

                <div className="flex items-center justify-between gap-2 sm:gap-4 px-2 sm:px-3">
                  {/* Logo */}
                  <div className="flex items-center gap-3 shrink-0">
                    <Logo size="sm" animate={false} />
                  </div>

                  {/* Section Navigator Capsule Segment */}
                  <div className="flex-1 min-w-0 max-w-[860px] mx-auto px-1">
                    <ReportNavigator theme={theme} items={reportNavItems} activeSection={activeSection} onNavigate={scrollToSection} />
                  </div>

                  {/* Action Bar */}
                  <div className="shrink-0">
                    <ReportActionBar
                      theme={theme}
                      cursorEnabled={smoothCursorEnabled}
                      onToggleCursor={toggleSmoothCursor}
                      clientMode={clientMode}
                      onToggleClientMode={() => {
                        const next = !clientMode
                        setClientMode(next)
                        localStorage.setItem('qaly-client-mode', String(next))
                        toast({
                          title: next ? 'Client Mode Active' : 'Client Mode Disabled',
                          description: next ? 'Confidential developer notes and internal bug metrics hidden.' : 'Restored full view.'
                        })
                      }}
                      onPresent={togglePresentation}
                      showExportMenu={showExportMenu}
                      onToggleExportMenu={() => setShowExportMenu(v => !v)}
                      onPrint={() => { handlePrint(); setShowExportMenu(false) }}
                      onPrintFriendly={handlePrintFriendly}
                      onDownloadHTML={() => { downloadHTML(); setShowExportMenu(false) }}
                      onDownloadMarkdown={() => { downloadMarkdown(); setShowExportMenu(false) }}
                      onClose={() => window.close()}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* ── Presentation Navigation Overlay Capsule (Ultra-Premium Vertical Frosted Glass) ── */}
      <AnimatePresence>
        {isPresentation && (
          <motion.div
            key="presentation-nav-capsule"
            initial={{ opacity: 0, x: 20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.95 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className={`fixed bottom-6 right-5 sm:bottom-8 sm:right-6 z-50 flex flex-col items-center gap-1.5 p-1.5 rounded-full backdrop-blur-2xl transition-all duration-300 print:hidden ${
              theme === 'dark'
                ? 'bg-[#090D1A]/50 border border-white/[0.15] shadow-[0_16px_40px_-6px_rgba(0,0,0,0.5),0_0_24px_rgba(99,102,241,0.15),inset_0_1px_1px_rgba(255,255,255,0.15)] text-white'
                : 'bg-white/45 border border-white/70 shadow-[0_14px_36px_-6px_rgba(15,23,42,0.12),0_2px_8px_rgba(0,0,0,0.04),inset_0_1px_2px_rgba(255,255,255,0.9)] text-slate-800'
            }`}
          >
            {/* Top Specular Glow */}
            <div className="absolute inset-x-2 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-indigo-400/40 to-transparent pointer-events-none rounded-full" />

            {/* Scroll Up Button */}
            <button
              type="button"
              onClick={handlePrevSection}
              disabled={!scrollBounds.canScrollUp}
              title="Scroll Up (Arrow Up / Arrow Left)"
              aria-label="Scroll Up"
              className={`flex items-center justify-center w-8 h-8 rounded-full transition-all duration-200 backdrop-blur-md disabled:opacity-20 disabled:pointer-events-none ${
                theme === 'dark'
                  ? 'bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/[0.1] hover:border-white/[0.2] text-white/85 hover:text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]'
                  : 'bg-white/50 hover:bg-white/80 active:bg-white/95 border border-white/75 hover:border-white text-slate-700 hover:text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_1px_3px_rgba(0,0,0,0.04)]'
              }`}
            >
              <ChevronUp className="w-4 h-4" />
            </button>

            {/* Scroll Down Button */}
            <button
              type="button"
              onClick={handleNextSection}
              disabled={!scrollBounds.canScrollDown}
              title="Scroll Down (Arrow Down / Space / Arrow Right)"
              aria-label="Scroll Down"
              className={`flex items-center justify-center w-8 h-8 rounded-full transition-all duration-200 backdrop-blur-md disabled:opacity-20 disabled:pointer-events-none ${
                theme === 'dark'
                  ? 'bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/[0.1] hover:border-white/[0.2] text-white/85 hover:text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]'
                  : 'bg-white/50 hover:bg-white/80 active:bg-white/95 border border-white/75 hover:border-white text-slate-700 hover:text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_1px_3px_rgba(0,0,0,0.04)]'
              }`}
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {/* Horizontal Hairline Divider */}
            <div className={`w-4 h-[1px] my-0.5 shrink-0 ${theme === 'dark' ? 'bg-white/15' : 'bg-slate-300/50'}`} />

            {/* Theme Toggle Button in Presentation Mode */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className={`flex items-center justify-center w-8 h-8 rounded-full transition-all duration-200 shrink-0 backdrop-blur-md ${
                theme === 'dark'
                  ? 'bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/[0.1] text-amber-300 hover:text-amber-200 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]'
                  : 'bg-white/50 hover:bg-white/80 active:bg-white/95 border border-white/75 text-slate-700 hover:text-indigo-600 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_1px_3px_rgba(0,0,0,0.04)]'
              }`}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {/* Exit Presentation (Esc) Button */}
            <button
              type="button"
              onClick={exitPresentation}
              title="Exit presentation (Esc)"
              aria-label="Exit presentation"
              className={`flex items-center justify-center w-8 h-8 rounded-full transition-all duration-200 shrink-0 backdrop-blur-md ${
                theme === 'dark'
                  ? 'bg-red-500/15 hover:bg-red-500/25 active:bg-red-500/35 border border-red-500/25 hover:border-red-500/40 text-red-400 hover:text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.15)]'
                  : 'bg-red-500/10 hover:bg-red-500/20 active:bg-red-500/30 border border-red-500/20 hover:border-red-500/35 text-red-600 hover:text-red-700 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]'
              }`}
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 relative z-10 pt-20 sm:pt-24 flex flex-col gap-10 sm:gap-12"
      >

        {/* ══════════════════════════════════════════════════════════
            EXECUTIVE SUMMARY
        ══════════════════════════════════════════════════════════ */}

        {/* ── SECTION 1: HERO & KPI CARDS ── */}
        <div className="w-full" style={{ display: vis.show_hero === false ? 'none' : undefined }}>
          <ReportHero
            sectionRef={sectionsRef.overview}
            visible={true}
            sectionVariants={sectionVariants}
            theme={theme}
            projectName={data.projectName}
            reportTitle={data.reportTitle}
            subtitle={data.subtitle}
            weekStart={data.weekStart}
            weekEnd={data.weekEnd}
            reportMeta={reportMeta}
            supportEmails={data.supportEmails}
            newFeatures={data.newFeatures}
            codeFixes={data.codeFixes}
            releaseTotal={releaseCount}
            releasePassed={releasePassed}
            supportTicketsTotal={supportTicketsCount}
            supportResolved={data.supportTickets?.filter(t => isResolvedSupportStatus(t?.status)).length || 0}
            prodIssuesLastWeek={data.lastWeek.productionIssues}
            qualityStats={qualityStats}
            CountUpNumber={CountUpNumber}
            onOpenQualityModal={() => setShowQualityScoreModal(true)}
            onScrollNext={() => scrollToSection('kpis')}
            onNavigateToSection={scrollToSection}
            onOpenSupportEmailsModal={() => setShowSupportEmailsModal(true)}
            onOpenReleaseFeaturesModal={() => setShowReleaseFeaturesModal(true)}
            onOpenCodeFixesModal={() => setShowCodeFixesModal(true)}
            showQualityScore={vis.show_qualityScore !== false}
          />
        </div>

        {/* ══════════════════════════════════════════════════════════
            KPI OVERVIEW
        ══════════════════════════════════════════════════════════ */}

        {/* ── SECTION 2: KPI SCORECARDS ── */}
        <motion.section
          variants={sectionVariants}
          ref={sectionsRef.kpis}
          className="flex flex-col gap-5"
          style={{ display: vis.show_kpiCards === false ? 'none' : undefined }}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-[#DDF53A] flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#111111]" />
            </span>
            <h2 className={`text-2xl font-semibold tracking-tight ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>Key Performance Indicators</h2>
          </div>

          {(() => {
            // Calculate KPIs from Release Bug Status, Release Testing Status, and Support & Exception Log
            // Use the same status matchers as hero Release Pass Rate / Release table (Pass/Passed/Completed/Success).
            const releaseBugMetrics = data.releaseBugStatus?.metrics
            const releaseTestingPassed = data.releaseItems?.filter(i => isPassStatus(i?.status)).length || 0
            const releaseTestingFailed = data.releaseItems?.filter(i => isFailStatus(i?.status)).length || 0
            const releaseTestingBlocked = data.releaseItems?.filter(i => isBlockedStatus(i?.status)).length || 0
            const releaseTestingInProgress = data.releaseItems?.filter(i => isInProgressStatus(i?.status)).length || 0
            const releaseTestingTotal = data.releaseItems?.length || 0
            const supportTicketsTotal = data.supportTickets?.length || 0
            const supportHigh = data.supportTickets?.filter(t => {
              const p = String(t?.priority || '').toLowerCase()
              return p === 'high' || p === 'critical'
            }).length || 0
            const supportResolved = data.supportTickets?.filter(t => isResolvedSupportStatus(t?.status)).length || 0

            // Prepare KPI metrics with categories for Executive KPI Section
            const kpiMetrics = [
              // PRIMARY METRICS (Always Visible - Top Priority)
              {
                label: 'Release Testing Progress',
                val: releaseTestingTotal > 0 ? Math.round((releaseTestingPassed / releaseTestingTotal) * 100) : 0,
                suffix: '%',
                icon: Star,
                color: 'text-accent-gold',
                desc: `${releaseTestingPassed}/${releaseTestingTotal} features validated`,
                sparklineData: getHistoricalValues(f => {
                  const total = f.releaseItems?.length || 0
                  const passed = f.releaseItems?.filter((i: any) => isPassStatus(i?.status)).length || 0
                  return total > 0 ? Math.round((passed / total) * 100) : 0
                }),
                tooltip: 'Are we ready to release? • Target: 90%+',
                category: 'primary' as const
              },
              {
                label: 'Open Bugs',
                val: openBugsCount,
                icon: AlertTriangle,
                color: 'text-red-400',
                desc: releaseBugMetrics ? `${releaseBugMetrics.totalBugs} total bugs` : 'Unresolved defects',
                sparklineData: getHistoricalValues(openBugsOf),
                pulse: openBugsCount > 5,
                tooltip: 'What unresolved product risk exists?',
                category: 'primary' as const
              },
              {
                label: 'Support Tickets',
                val: supportTicketsTotal,
                icon: Mail,
                color: 'text-blue-400',
                desc: `${supportResolved} resolved`,
                sparklineData: getHistoricalValues(f => f.supportTickets?.length || 0),
                tooltip: 'Is production/customer support under control?',
                category: 'primary' as const
              },

              // RELEASE HEALTH CATEGORY
              ...(releaseBugMetrics ? [
                {
                  label: 'Total Bugs',
                  val: releaseBugMetrics.totalBugs,
                  icon: AlertTriangle,
                  color: 'text-blue-400',
                  desc: 'Release bug count',
                  sparklineData: getHistoricalValues(f => f.releaseBugStatus?.metrics?.totalBugs || 0),
                  tooltip: 'All tracked bugs for this release',
                  category: 'releaseHealth' as const
                },
                {
                  label: 'Closed Bugs',
                  val: releaseBugMetrics.completedBugs,
                  icon: CheckCheck,
                  color: 'text-green-400',
                  desc: 'Bugs verified and closed',
                  sparklineData: getHistoricalValues(f => f.releaseBugStatus?.metrics?.completedBugs || 0),
                  tooltip: 'Completed bugs means the bugs are tested and closed',
                  category: 'releaseHealth' as const
                },
                {
                  label: 'Bug Closure Rate',
                  val: Math.round(releaseBugMetrics.closurePercentage * 100) / 100,
                  suffix: '%',
                  icon: TrendingUp,
                  color: 'text-accent-gold',
                  desc: 'Bug resolution efficiency',
                  sparklineData: getHistoricalValues(f => Math.round((f.releaseBugStatus?.metrics?.closurePercentage || 0) * 100) / 100),
                  tooltip: 'Resolution efficiency • Higher is better',
                  category: 'releaseHealth' as const
                }
              ] : []),

              // TESTING QUALITY CATEGORY
              {
                label: 'Tests Passed',
                val: releaseTestingPassed,
                icon: Check,
                color: 'text-green-400',
                desc: 'Release tests passed',
                sparklineData: getHistoricalValues(f => f.releaseItems?.filter((i: any) => isPassStatus(i?.status)).length || 0),
                tooltip: 'Successfully validated test cases',
                category: 'testingQuality' as const
              },
              {
                label: 'Testing In Progress',
                val: releaseTestingInProgress,
                icon: RefreshCw,
                color: 'text-blue-400',
                desc: 'From Release Testing Status · In Progress',
                sparklineData: getHistoricalValues(f => f.releaseItems?.filter((i: any) => isInProgressStatus(i?.status)).length || 0),
                tooltip: 'Release items currently being tested',
                category: 'testingQuality' as const
              },
              {
                label: 'Tests Failed',
                val: releaseTestingFailed,
                icon: X,
                color: 'text-red-400',
                desc: 'Release tests failed',
                sparklineData: getHistoricalValues(f => f.releaseItems?.filter((i: any) => isFailStatus(i?.status)).length || 0),
                pulse: releaseTestingFailed > 3,
                tooltip: 'Tests requiring fixes before release',
                category: 'testingQuality' as const
              },
              {
                label: 'Tests Blocked',
                val: releaseTestingBlocked,
                icon: Shield,
                color: 'text-orange-400',
                desc: 'Release tests blocked',
                sparklineData: getHistoricalValues(f => f.releaseItems?.filter((i: any) => isBlockedStatus(i?.status)).length || 0),
                tooltip: 'Blocked by dependencies or environment',
                category: 'testingQuality' as const
              },

              // SUPPORT OPERATIONS CATEGORY
              {
                label: 'Total Support Tickets',
                val: supportTicketsTotal,
                icon: Mail,
                color: 'text-blue-400',
                desc: 'All tickets from Support Log',
                sparklineData: getHistoricalValues(f => f.supportTickets?.length || 0),
                tooltip: 'Total support tickets logged',
                category: 'supportOps' as const
              },
              {
                label: 'Resolved Tickets',
                val: supportResolved,
                icon: CheckCheck,
                color: 'text-green-400',
                desc: 'From Support & Exception Log · Status',
                sparklineData: getHistoricalValues(f => f.supportTickets?.filter((t: any) => isResolvedSupportStatus(t?.status)).length || 0),
                tooltip: 'Tickets whose Status is Resolved, Closed, or an equivalent done/pass state',
                category: 'supportOps' as const
              },

              // TEAM & RESOURCES CATEGORY
              {
                label: 'Team Size',
                val: data.newFeatureTeam.length + data.supportTeam.length + data.automationTeam.length,
                icon: Users,
                color: 'text-teal-400',
                desc: 'Active QA team members',
                sparklineData: getHistoricalValues(f => f.newFeatureTeam.length + f.supportTeam.length + f.automationTeam.length),
                isInternal: true,
                tooltip: 'Active QA engineers across all teams',
                category: 'teamResources' as const
              }
            ]

            // Render using new Executive KPI Section component
            return (
              <ExecutiveKPISection
                kpiMetrics={kpiMetrics.filter(kpi => !clientMode || !kpi.isInternal)}
                expandedCategories={expandedKPICategories}
                onToggleCategory={toggleKPICategory}
                hoveredKPI={hoveredKPI}
                onHoverKPI={setHoveredKPI}
                theme={theme}
                CountUpNumber={CountUpNumber}
                MiniSparkline={MiniSparkline}
              />
            )
          })()}
        </motion.section>

        {/* ══════════════════════════════════════════════════════════
            SPRINT HEALTH
        ══════════════════════════════════════════════════════════ */}

        {/* ── SECTION 3: SPRINT HEALTH & RELEASE READINESS ── */}
        <motion.div
          variants={sectionVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          style={{ display: vis.show_sprintHealth === false && vis.show_releaseReadiness === false ? 'none' : undefined }}
        >
          {/* ── Sprint Health Dashboard (Soft Modern Fintech) ── */}
          <div ref={sectionsRef.sprintHealth} style={{ display: vis.show_sprintHealth === false ? 'none' : undefined }} className={`p-6 flex flex-col justify-between gap-5 relative overflow-hidden ${classicCardClass(theme)} ${vis.show_releaseReadiness === false ? 'lg:col-span-2' : ''}`}>
            <ClassicCardHeader
              eyebrow="Sprint Validation Status"
              title="Sprint Status Overview"
              theme={theme}
              right={
                <span className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                  sprintHealthScore >= 90
                    ? 'bg-[#DDF53A] text-[#111111]'
                    : sprintHealthScore >= 70
                      ? theme === 'dark' ? 'bg-[#E6AE75]/20 text-[#F2C391]' : 'bg-[#FBF2E8] text-[#8B5A28]'
                      : theme === 'dark' ? 'bg-[#E27A64]/20 text-[#F09A86]' : 'bg-[#FBEAE6] text-[#9E3D28]'
                }`}>
                  {sprintHealthScore}% Healthy
                </span>
              }
            />

            {/* Soft Progress Bar */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-xs font-medium">
                <span className={theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}>Sprint Progress</span>
                <span className={`tabular-nums font-semibold ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                  {sprintHealthScore}% Passed
                </span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-white/[0.08]' : 'bg-[#EAEAE6]'}`}>
                <motion.div
                  key={`health-${renderKey}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${sprintHealthScore}%` }}
                  transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                  onAnimationComplete={() => setIsHealthBarFilled(true)}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor:
                      sprintHealthScore >= 90
                        ? theme === 'dark' ? '#DDF53A' : '#7C8B5C'
                        : sprintHealthScore >= 70
                          ? classicColor('amber', theme)
                          : classicColor('rose', theme),
                  }}
                />
              </div>
            </div>

            {/* Sprint Status Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-1">
              {[
                { label: 'Passed', val: passedCases, dot: '#7C8B5C', box: theme === 'dark' ? 'bg-[#1E201E] border-white/[0.06] text-[#F5F5F3]' : 'bg-[#F7F7F5] border-black/[0.05] text-[#111111]' },
                { label: 'Failed', val: failedCases, dot: '#C85E47', box: theme === 'dark' ? 'bg-[#1E201E] border-white/[0.06] text-[#F5F5F3]' : 'bg-[#F7F7F5] border-black/[0.05] text-[#111111]' },
                { label: 'Blocked', val: blockedCases, dot: '#D47A5B', box: theme === 'dark' ? 'bg-[#1E201E] border-white/[0.06] text-[#F5F5F3]' : 'bg-[#F7F7F5] border-black/[0.05] text-[#111111]' },
                { label: 'In Progress', val: inProgressCases, dot: '#D69CA6', box: theme === 'dark' ? 'bg-[#1E201E] border-white/[0.06] text-[#F5F5F3]' : 'bg-[#F7F7F5] border-black/[0.05] text-[#111111]' },
                { label: 'Not Started', val: notStartedCases, dot: '#8C8C87', box: theme === 'dark' ? 'bg-[#1E201E] border-white/[0.06] text-[#D4D4CE]' : 'bg-[#F7F7F5] border-black/[0.05] text-[#5C5C56]' }
              ].map(item => (
                <div key={item.label} className={`p-3.5 rounded-2xl border ${item.box} flex flex-col justify-between`}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.dot }} />
                    <span className={`text-[10px] uppercase font-medium tracking-wider truncate ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>{item.label}</span>
                  </div>
                  <span className="text-2xl font-bold mt-2 tabular-nums tracking-tight">
                    <CountUpNumber end={item.val} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Release Readiness Meter (Soft Modern Fintech Arc Gauge) - Interactive Modal */}
          <div
            onClick={() => setShowReleaseReadinessModal(true)}
            style={{ display: vis.show_releaseReadiness === false ? 'none' : undefined }}
            className={`p-6 flex flex-col justify-between gap-4 cursor-pointer group relative overflow-hidden ${classicCardClass(theme, true)} ${vis.show_sprintHealth === false ? 'lg:col-span-2' : ''}`}>
            <ClassicCardHeader
              eyebrow="Deployment Approval Index"
              title="Release Readiness Meter"
              theme={theme}
              right={
                <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full opacity-75 group-hover:opacity-100 transition-opacity ${
                  theme === 'dark' ? 'bg-white/[0.08] text-[#D4D4CE]' : 'bg-[#F2F2F0] text-[#3A3A36]'
                }`}>
                  Expand
                </span>
              }
            />

            <div className="flex items-center justify-center gap-8 py-1 flex-wrap">
              <ClassicArcGauge
                value={releaseReadinessScore}
                max={100}
                centerLabel={`${releaseReadinessScore}%`}
                centerSublabel="Ready"
                color={
                  releaseReadinessScore >= 85
                    ? theme === 'dark' ? '#DDF53A' : '#7C8B5C'
                    : releaseReadinessScore >= 70
                      ? classicColor('amber', theme)
                      : classicColor('rose', theme)
                }
                theme={theme}
                size={176}
                strokeWidth={14}
                animateKey={`readiness-${renderKey}`}
              />

              {/* Score breakdown metrics list */}
              <div className="flex-1 flex flex-col gap-2.5 min-w-[160px]">
                <div className={`flex items-center justify-between text-xs pb-2 border-b ${theme === 'dark' ? 'border-white/[0.06]' : 'border-black/[0.05]'}`}>
                  <span className={theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}>Release Pass Rate</span>
                  <span className={`font-semibold tabular-nums ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                    {totalCases > 0 ? Math.round((passedCases / totalCases) * 100) : 100}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className={theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}>Open Bugs</span>
                  <span className={`font-semibold tabular-nums ${openBugsCount > 0 ? (theme === 'dark' ? 'text-[#E48E70]' : 'text-[#C85E47]') : (theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]')}`}>
                    {openBugsCount}
                  </span>
                </div>

                <div className={`mt-2 px-3 py-2 rounded-full text-center text-[11px] font-semibold ${
                  releaseReadinessScore >= 85
                    ? 'bg-[#DDF53A] text-[#111111]'
                    : releaseReadinessScore >= 70
                      ? theme === 'dark' ? 'bg-[#E6AE75]/20 text-[#F2C391]' : 'bg-[#FBF2E8] text-[#8B5A28]'
                      : theme === 'dark' ? 'bg-[#E27A64]/20 text-[#F09A86]' : 'bg-[#FBEAE6] text-[#9E3D28]'
                }`}>
                  {releaseReadinessScore >= 85 ? 'Ready for Production' : releaseReadinessScore >= 70 ? 'Needs Attention' : 'Not Ready'}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════
            RELEASE TESTING STATUS
        ════════════════════════════════════════════════════════════ */}

        {/* ── SECTION 4: RELEASE TESTING TABLE ── */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          ref={sectionsRef.releaseTesting}
          className="flex flex-col gap-5"
          style={{ display: vis.show_releaseTable === false ? 'none' : undefined }}
        >
          <div className="flex items-center gap-2">
            <CheckCheck className="w-5 h-5 text-accent-gold" />
            <h2 className="text-2xl font-extrabold font-clash">Release Testing Status</h2>
          </div>
          <ReportTableShell theme={theme}>
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10">
                <tr className={reportTableHeadClass(theme)}>
                  {releasePreviewColumns.map(col => (
                    <th key={col.id} className={`py-3.5 px-5 ${col.id === 'status' || col.id === 'priority' ? 'text-center' : ''}`}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.releaseItems.map((item, idx) => {
                  const visibleColumnsList = releasePreviewColumns
                  return (
                    <motion.tr
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: idx * 0.04, duration: 0.3 }}
                      className={reportTableRowClass(theme, idx)}
                    >
                      {visibleColumnsList.map(col => {
                        if (col.kind === 'custom') {
                          return <td key={col.id} className={`py-3.5 px-5 text-text-secondary ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>{item.customFields?.[col.id] ?? ''}</td>
                        }
                        if (col.id === 'taskId') {
                          return <td key={col.id} className="py-3.5 px-5 font-mono font-bold text-accent-gold">{item.taskId}</td>
                        }
                        if (col.id === 'featureName') {
                          return <td key={col.id} className={`py-3.5 px-5 font-semibold ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>{item.featureName}</td>
                        }
                        if (col.id === 'assignee') {
                          return <td key={col.id} className="py-3.5 px-5 text-text-secondary">{item.assignee}</td>
                        }
                        if (col.id === 'status') {
                          return (
                            <td key={col.id} className="py-3.5 px-5 text-center">
                              <StatusBadge status={item.status} theme={theme} />
                            </td>
                          )
                        }
                        if (col.id === 'priority') {
                          return (
                            <td key={col.id} className="py-3.5 px-5 text-center">
                              <span className={`text-[10px] font-bold ${item.priority === 'Critical' ? 'text-red-400' : item.priority === 'High' ? 'text-orange-400' : 'text-text-muted'}`}>{item.priority}</span>
                            </td>
                          )
                        }
                        if (col.id === 'remarks') {
                          return <td key={col.id} className={`py-3.5 px-5 text-text-secondary ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>{item.remarks}</td>
                        }
                        return null
                      })}
                    </motion.tr>
                  )
                })}
                {data.releaseItems.length === 0 && (
                  <tr><td colSpan={Math.max(1, releasePreviewColumns.length)} className="py-10 text-center text-xs text-text-muted">No release testing items configured yet.</td></tr>
                )}
              </tbody>
            </table>
          </ReportTableShell>
        </motion.section>

        {/* ════════════════════════════════════════════════════════════
            RELEASE BUG STATUS (from uploaded Excel)
        ════════════════════════════════════════════════════════════ */}

        {data.releaseBugStatus && vis.show_releaseBugStatus !== false && (
          <motion.section
            variants={sectionVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            ref={sectionsRef.releaseBugStatus}
            className="flex flex-col gap-5"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-accent-gold" />
              <h2 className="text-2xl font-extrabold font-clash">Release Bug Status</h2>
            </div>

            {/* Release Health */}
            <div className={`flex items-center gap-4 p-5 ${classicCardClass(theme)}`}>
              <span className="text-3xl">{data.releaseBugStatus.releaseHealth.emoji}</span>
              <div>
                <span className={`text-lg font-extrabold ${data.releaseBugStatus.releaseHealth.color}`}>{data.releaseBugStatus.releaseHealth.label}</span>
                <span className={`text-xs block ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Health Score: {data.releaseBugStatus.releaseHealth.score}% · {data.releaseBugStatus.metrics.totalBugs} Total Defects</span>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {[
                { label: 'Total Bugs', val: data.releaseBugStatus.metrics.totalBugs, color: theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]' },
                { label: 'Closed', val: data.releaseBugStatus.metrics.completedBugs, color: theme === 'dark' ? 'text-[#9EB078]' : 'text-[#5C6B3F]' },
                { label: 'Fixed', val: data.releaseBugStatus.metrics.resolvedBugs, color: theme === 'dark' ? 'text-[#E2ABB5]' : 'text-[#844B56]' },
                { label: 'Open', val: data.releaseBugStatus.metrics.totalBugs - data.releaseBugStatus.metrics.completedBugs, color: theme === 'dark' ? 'text-[#E48E70]' : 'text-[#C85E47]' },
                { label: 'Closure %', val: `${data.releaseBugStatus.metrics.closurePercentage.toFixed(1)}%`, color: theme === 'dark' ? 'text-[#DDF53A]' : 'text-[#111111]' },
              ].map(kpi => (
                <div key={kpi.label} className={`p-5 ${classicCardClass(theme)}`}>
                  <span className={`text-[11px] font-medium block mb-1.5 ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>{kpi.label}</span>
                  <span className={`text-3xl font-bold tabular-nums tracking-tight ${kpi.color}`}>{kpi.val}</span>
                </div>
              ))}
            </div>

            {/* Status Distribution — Classic Viewer horizontal progress bars */}
            <div className={`p-6 ${classicCardClass(theme)}`}>
              <ClassicCardHeader
                eyebrow="Release Defects"
                title="Bug Status Distribution"
                theme={theme}
              />
              <RankedProgressList
                theme={theme}
                items={data.releaseBugStatus.statusDistribution.map((row: any, idx: number) => ({
                  label: row.status,
                  count: row.count,
                  percent: data.releaseBugStatus.metrics.totalBugs > 0 ? (row.count / data.releaseBugStatus.metrics.totalBugs) * 100 : 0,
                  colorClass: bugStatusColorClass(row.status, idx)
                }))}
              />
            </div>

            {/* AI Summary */}
            <div className={`p-5 rounded-2xl border relative overflow-hidden backdrop-blur-2xl ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 shadow-sm'}`}>
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-black uppercase tracking-widest text-indigo-400">Bug Analysis Summary</span>
              </div>
              <p className={`text-sm leading-relaxed ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>
                {data.releaseBugStatus.aiSummary}
              </p>
            </div>
          </motion.section>
        )}

        {/* ════════════════════════════════════════════════════════════
            TASK-WISE STATUS (from uploaded Excel)
        ════════════════════════════════════════════════════════════ */}

        {data.taskWiseStatus && vis.show_taskWiseStatus !== false && (
          <motion.section
            variants={sectionVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            className="flex flex-col gap-5"
          >
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-accent-gold" />
              <h2 className="text-2xl font-extrabold font-clash">Task-Wise Status</h2>
              <span className={`ml-2 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-600 border-blue-200'}`}>
                {data.taskWiseStatus.rawRowCount} Records
              </span>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Records', val: data.taskWiseStatus.rawRowCount, color: 'text-blue-400', icon: '📊' },
                { label: 'Unique Parents', val: data.taskWiseStatus.uniqueParents, color: 'text-purple-400', icon: '🗂️' },
                { label: 'Unique Statuses', val: data.taskWiseStatus.uniqueStatuses?.length || 0, color: 'text-emerald-400', icon: '🏷️' },
                { label: 'Blank Parents', val: data.taskWiseStatus.validation?.blankParentCount || 0, color: 'text-amber-400', icon: '⚠️' },
              ].map(kpi => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className={`p-5 rounded-2xl border relative overflow-hidden group transition-all duration-300 ${theme === 'dark' ? 'bg-gradient-to-br from-white/[0.02] to-white/[0.01] border-white/5 hover:border-white/10' : 'bg-gradient-to-br from-white to-slate-50 border-slate-200 hover:shadow-lg'}`}
                >
                  <span className="absolute top-3 right-3 text-2xl opacity-20 group-hover:opacity-40 transition-opacity">{kpi.icon}</span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-text-muted block mb-1">{kpi.label}</span>
                  <span className={`text-3xl font-black ${kpi.color}`}>
                    <CountUpNumber end={kpi.val} />
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Overall Status Summary - Only show if Release Bug Status is NOT visible to avoid duplication */}
            {data.taskWiseStatus.overallStatus?.length > 0 && !(data.releaseBugStatus && vis.show_releaseBugStatus !== false) && (
              <div className={`p-6 rounded-2xl border relative overflow-hidden backdrop-blur-2xl transition-all duration-300 ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 shadow-sm'}`}>
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-black uppercase tracking-widest text-indigo-400">Overall Status Summary</span>
                </div>
                <RankedProgressList
                  theme={theme}
                  items={data.taskWiseStatus.overallStatus.map((row: any, idx: number) => ({
                    label: row.status,
                    count: row.count,
                    percent: data.taskWiseStatus.rawRowCount > 0 ? (row.count / data.taskWiseStatus.rawRowCount) * 100 : 0,
                    colorClass: bugStatusColorClass(row.status, idx)
                  }))}
                />
              </div>
            )}

            {/* Parent-Wise Status Table - Clickable */}
            {data.taskWiseStatus.parentWiseStatus?.length > 0 && data.taskWiseStatus.uniqueStatuses?.length > 0 && (
              <div 
                onClick={() => setShowTaskWiseStatusModal(true)}
                className={`rounded-2xl border relative overflow-hidden backdrop-blur-2xl cursor-pointer group transition-all duration-300 ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10 hover:border-indigo-400/30' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 hover:border-indigo-400/40 hover:shadow-xl'}`}
              >
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                {/* Hover Glow Effect */}
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl" />

                {/* Click Indicator */}
                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-accent-gold/10 border border-accent-gold/20">
                    <span className="text-[9px] font-bold text-accent-gold uppercase tracking-wider">Click to Expand</span>
                    <svg className="w-3 h-3 text-accent-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </div>
                </div>

                <div className={`px-6 py-4 border-b relative z-10 ${theme === 'dark' ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-accent-gold" />
                    <span className="text-xs font-black uppercase tracking-widest text-accent-gold">Parent-Wise Status Breakdown</span>
                    <span className={`ml-auto px-2 py-0.5 rounded-lg text-[10px] font-bold ${theme === 'dark' ? 'bg-white/5 text-white/50' : 'bg-slate-100 text-slate-500'}`}>
                      {data.taskWiseStatus.parentWiseStatus.length} Parents
                    </span>
                  </div>
                </div>
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto relative z-10">
                  <table className="w-full text-xs">
                    <thead className={`sticky top-0 z-10 ${theme === 'dark' ? 'bg-[#0d1117]' : 'bg-slate-50'}`}>
                      <tr className={theme === 'dark' ? 'border-b border-white/5' : 'border-b border-slate-200'}>
                        <th className={`text-left py-3 px-4 font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white/60' : 'text-slate-500'}`}>Parent</th>
                        <th className={`text-right py-3 px-4 font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white/60' : 'text-slate-500'}`}>Total</th>
                        {data.taskWiseStatus.uniqueStatuses.slice(0, 5).map((status: string) => (
                          <th key={status} className={`text-right py-3 px-4 font-bold uppercase tracking-wider whitespace-nowrap ${theme === 'dark' ? 'text-white/50' : 'text-slate-400'}`}>
                            {status}
                          </th>
                        ))}
                        {data.taskWiseStatus.uniqueStatuses.length > 5 && (
                          <th className={`text-right py-3 px-4 font-bold uppercase tracking-wider ${theme === 'dark' ? 'text-white/50' : 'text-slate-400'}`}>...</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {data.taskWiseStatus.parentWiseStatus.slice(0, 5).map((row: any, idx: number) => (
                        <motion.tr
                          key={row.parent}
                          initial={{ opacity: 0, x: -10 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                          className={`${theme === 'dark' ? 'border-b border-white/[0.03]' : 'border-b border-slate-100'} transition-colors`}
                        >
                          <td className={`py-3 px-4 font-semibold max-w-[200px] truncate ${theme === 'dark' ? 'text-white/90' : 'text-slate-800'}`} title={row.parent}>
                            {row.parent}
                          </td>
                          <td className={`py-3 px-4 text-right font-black ${theme === 'dark' ? 'text-accent-gold' : 'text-amber-600'}`}>
                            {row.total}
                          </td>
                          {data.taskWiseStatus.uniqueStatuses.slice(0, 5).map((status: string) => {
                            const count = row.statusCounts?.[status] || 0
                            return (
                              <td key={status} className={`py-3 px-4 text-right ${count > 0 ? (theme === 'dark' ? 'text-white/80' : 'text-slate-700') : (theme === 'dark' ? 'text-white/20' : 'text-slate-300')}`}>
                                {count || '—'}
                              </td>
                            )
                          })}
                          {data.taskWiseStatus.uniqueStatuses.length > 5 && (
                            <td className={`py-3 px-4 text-right ${theme === 'dark' ? 'text-white/40' : 'text-slate-400'}`}>...</td>
                          )}
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                  {data.taskWiseStatus.parentWiseStatus.length > 5 && (
                    <div className={`py-3 px-4 text-center text-xs font-medium ${theme === 'dark' ? 'text-white/40 bg-white/[0.02]' : 'text-slate-400 bg-slate-50'}`}>
                      + {data.taskWiseStatus.parentWiseStatus.length - 5} more parents • Click to view all
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Validation Summary */}
            {data.taskWiseStatus.validation && (
              <div className={`p-5 rounded-2xl border ${data.taskWiseStatus.validation.totalRecordsMatch && data.taskWiseStatus.validation.overallStatusTotalMatch ? (theme === 'dark' ? 'bg-green-500/5 border-green-500/20' : 'bg-green-50 border-green-200') : (theme === 'dark' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50 border-amber-200')}`}>
                <div className="flex items-center gap-2 mb-3">
                  {data.taskWiseStatus.validation.totalRecordsMatch && data.taskWiseStatus.validation.overallStatusTotalMatch ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  )}
                  <span className={`text-xs font-black uppercase tracking-widest ${data.taskWiseStatus.validation.totalRecordsMatch ? 'text-green-400' : 'text-amber-400'}`}>
                    Validation Summary
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-center gap-2">
                    {data.taskWiseStatus.validation.totalRecordsMatch ? (
                      <Check className="w-3.5 h-3.5 text-green-400" />
                    ) : (
                      <X className="w-3.5 h-3.5 text-red-400" />
                    )}
                    <span className={`text-xs ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>Total records: {data.taskWiseStatus.rawRowCount}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {data.taskWiseStatus.validation.overallStatusTotalMatch ? (
                      <Check className="w-3.5 h-3.5 text-green-400" />
                    ) : (
                      <X className="w-3.5 h-3.5 text-red-400" />
                    )}
                    <span className={`text-xs ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>Status totals match</span>
                  </div>
                  {data.taskWiseStatus.parentColumn && (
                    <div className="flex items-center gap-2">
                      {data.taskWiseStatus.validation.parentWiseTotalMatch ? (
                        <Check className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-red-400" />
                      )}
                      <span className={`text-xs ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>Parent totals match</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.section>
        )}

        {/* ════════════════════════════════════════════════════════════
            SUPPORT & EXCEPTION LOG
        ════════════════════════════════════════════════════════════ */}

        {/* ── SECTION 5: SUPPORT LOG TABLE ── */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          ref={sectionsRef.supportLog}
          className="flex flex-col gap-5"
          style={{ display: vis.show_supportLog === false ? 'none' : undefined }}
        >
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-accent-gold" />
            <h2 className="text-2xl font-extrabold font-clash">Support & Exception Log</h2>
          </div>
          <ReportTableShell theme={theme}>
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10">
                <tr className={reportTableHeadClass(theme)}>
                  {supportPreviewColumns.map(col => (
                    <th key={col.id} className="py-3.5 px-5">{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.supportTickets.map((ticket, idx) => {
                  const visibleColumnsList = supportPreviewColumns
                  return (
                    <motion.tr
                      key={ticket.id}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: idx * 0.04, duration: 0.3 }}
                      className={reportTableRowClass(theme, idx)}
                    >
                      {visibleColumnsList.map(col => {
                        if (col.kind === 'custom') {
                          return <td key={col.id} className={`py-3.5 px-5 text-text-secondary ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>{ticket.customFields?.[col.id] ?? ''}</td>
                        }
                        if (col.id === 'taskId') {
                          return <td key={col.id} className="py-3.5 px-5 font-mono font-bold text-blue-400">{ticket.taskId}</td>
                        }
                        if (col.id === 'description') {
                          return <td key={col.id} className={`py-3.5 px-5 font-semibold ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>{ticket.description}</td>
                        }
                        if (col.id === 'assignedQA') {
                          return <td key={col.id} className="py-3.5 px-5 text-text-secondary">{ticket.assignedQA}</td>
                        }
                        if (col.id === 'status') {
                          return (
                            <td key={col.id} className="py-3.5 px-5 text-center">
                              <StatusBadge status={ticket.status} theme={theme} />
                            </td>
                          )
                        }
                        if (col.id === 'priority') {
                          return (
                            <td key={col.id} className="py-3.5 px-5 text-center">
                              <span className={`text-[10px] font-bold ${ticket.priority === 'Critical' ? 'text-red-400' : ticket.priority === 'High' ? 'text-orange-400' : 'text-text-muted'}`}>{ticket.priority}</span>
                            </td>
                          )
                        }
                        if (col.id === 'remarks') {
                          return <td key={col.id} className={`py-3.5 px-5 text-text-secondary ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>{ticket.remarks}</td>
                        }
                        return null
                      })}
                    </motion.tr>
                  )
                })}
                {data.supportTickets.length === 0 && (
                  <tr><td colSpan={Math.max(1, supportPreviewColumns.length)} className="py-10 text-center text-xs text-text-muted">No support tickets logged yet.</td></tr>
                )}
              </tbody>
            </table>
          </ReportTableShell>
        </motion.section>

        {/* ════════════════════════════════════════════════════════════
            DEFECTS ANALYSIS (Manual Entry Only)
        ════════════════════════════════════════════════════════════ */}

        {/* ── SECTION 6: DEFECTS ANALYSIS (Only shown if manual defect data entered) ── */}
        {vis.show_defectAnalysis !== false && (() => {
          // Check if any manual defect data has been entered
          const hasLastWeekData = data.defectsLastWeek.reported > 0 || data.defectsLastWeek.open > 0 || data.defectsLastWeek.fixed > 0 || data.defectsLastWeek.closed > 0
          const hasMTDData = data.defectsMTD.reported > 0 || data.defectsMTD.open > 0 || data.defectsMTD.fixed > 0 || data.defectsMTD.closed > 0

          return hasLastWeekData || hasMTDData
        })() && (
            <motion.section
              variants={sectionVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-80px" }}
              ref={sectionsRef.defects}
              className="flex flex-col gap-5"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-accent-gold" />
                <h2 className="text-2xl font-extrabold font-clash">Defects Analysis</h2>
                <span className="px-2 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Manual Entry
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { title: 'Last Week', d: data.defectsLastWeek },
                  { title: 'Month to Date', d: data.defectsMTD }
                ].map(({ title, d }) => (
                  <div key={title} className={`p-6 flex flex-col gap-4 ${classicCardClass(theme)}`}>
                    <ClassicCardHeader eyebrow="Manual Defect Metrics" title={title} theme={theme} />
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { label: 'Reported', val: d.reported, color: theme === 'dark' ? 'text-white' : 'text-slate-900' },
                        { label: 'Open', val: d.open, color: theme === 'dark' ? 'text-rose-400' : 'text-rose-600' },
                        { label: 'Fixed', val: d.fixed, color: theme === 'dark' ? 'text-amber-400' : 'text-amber-600' },
                        { label: 'Closed', val: d.closed, color: theme === 'dark' ? 'text-emerald-400' : 'text-emerald-600' }
                      ].map(item => (
                        <div key={item.label} className={`p-3 rounded-xl border ${theme === 'dark' ? 'border-white/[0.06] bg-[#161F33]' : 'border-slate-200/75 bg-slate-50/90'} flex flex-col gap-1`}>
                          <span className={`text-[10px] uppercase font-semibold tracking-wider ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>{item.label}</span>
                          <span className={`text-2xl font-extrabold tabular-nums ${item.color}`}><CountUpNumber end={item.val} /></span>
                        </div>
                      ))}
                    </div>
                    <div className={`pt-3 border-t ${theme === 'dark' ? 'border-white/[0.06]' : 'border-slate-100'}`}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className={theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}>Closure Rate</span>
                        <span className={`font-bold tabular-nums ${theme === 'dark' ? 'text-emerald-400' : 'text-emerald-600'}`}>{d.reported ? Math.round((d.closed / d.reported) * 100) : 0}%</span>
                      </div>
                      <div className={`h-2 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-white/[0.07]' : 'bg-slate-100'}`}>
                        <motion.div
                          key={`defect-bar-${renderKey}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${d.reported ? Math.round((d.closed / d.reported) * 100) : 0}%` }}
                          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full bg-emerald-500 rounded-full"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Note about manual entry */}
              <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50 border-amber-200'}`}>
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-amber-400 mb-1">Manual Defect Entry</h4>
                    <p className="text-xs text-text-muted leading-relaxed">
                      This section displays manually entered defect data. For automated bug tracking from uploaded files, use the Release Bug Status feature.
                    </p>
                  </div>
                </div>
              </div>
            </motion.section>
          )}


        {/* ── HISTORICAL DEFECT OPTIMIZATION ── */}
        {vis.show_historicalDefectOptimization !== false && data.historicalDefectOptimization?.executiveSummary && (
          <motion.section
            variants={sectionVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            className="flex flex-col gap-5"
          >
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-accent-gold" />
              <h2 className="text-2xl font-extrabold font-clash">Historical Defect Optimization</h2>
            </div>

            <div className={`p-6 rounded-2xl border relative overflow-hidden backdrop-blur-2xl flex flex-col gap-6 ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 shadow-sm'}`}>
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
              {/* Input Values */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                  <span className="text-[9px] uppercase font-bold tracking-wider text-red-400 block mb-2">Previous Count</span>
                  <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <CountUpNumber end={data.historicalDefectOptimization.previousFixedBugCount} />
                  </span>
                </div>
                <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                  <span className="text-[9px] uppercase font-bold tracking-wider text-green-400 block mb-2">Latest Count</span>
                  <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <CountUpNumber end={data.historicalDefectOptimization.latestFixedBugCount} />
                  </span>
                </div>
                {data.historicalDefectOptimization.trackingSince && (
                  <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                    <span className="text-[9px] uppercase font-bold tracking-wider text-blue-400 block mb-2">Tracking Since</span>
                    <span className={`text-lg font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                      {new Date(data.historicalDefectOptimization.trackingSince).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                )}
              </div>

              {/* Calculated Results */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`p-5 rounded-xl border ${theme === 'dark' ? 'border-white/5 bg-gradient-to-br from-green-500/5 to-emerald-500/5' : 'border-green-200 bg-gradient-to-br from-green-50 to-emerald-50'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-green-400">Reduced Bugs</span>
                    {data.historicalDefectOptimization.reducedBugs! >= 0 ? (
                      <TrendingDown className="w-5 h-5 text-green-400" />
                    ) : (
                      <TrendingUp className="w-5 h-5 text-red-400" />
                    )}
                  </div>
                  <span className={`text-4xl font-black ${data.historicalDefectOptimization.reducedBugs! >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {data.historicalDefectOptimization.reducedBugs! >= 0 ? '' : '+'}
                    <CountUpNumber end={Math.abs(data.historicalDefectOptimization.reducedBugs!)} />
                  </span>
                </div>

                <div className={`p-5 rounded-xl border ${theme === 'dark' ? 'border-white/5 bg-gradient-to-br from-green-500/5 to-emerald-500/5' : 'border-green-200 bg-gradient-to-br from-green-50 to-emerald-50'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-green-400">Improvement</span>
                    {data.historicalDefectOptimization.improvementPercentage! >= 0 ? (
                      <TrendingUp className="w-5 h-5 text-green-400" />
                    ) : (
                      <TrendingDown className="w-5 h-5 text-red-400" />
                    )}
                  </div>
                  <span className={`text-4xl font-black ${data.historicalDefectOptimization.improvementPercentage! >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    <CountUpNumber end={Math.abs(data.historicalDefectOptimization.improvementPercentage!)} decimals={1} />%
                  </span>
                </div>
              </div>

              {/* Animated Progress Bar (Soft Modern Fintech) */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className={theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}>Progress</span>
                  <span className={`font-semibold tabular-nums ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                    <CountUpNumber end={Math.abs(data.historicalDefectOptimization.improvementPercentage!)} decimals={1} />%
                  </span>
                </div>
                <div className={`h-2.5 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-white/[0.08]' : 'bg-[#EAEAE6]'}`}>
                  <motion.div
                    key={`opt-bar-${renderKey}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(Math.abs(data.historicalDefectOptimization.improvementPercentage!), 100)}%` }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full rounded-full"
                    style={{
                      backgroundColor: data.historicalDefectOptimization.improvementPercentage! >= 0
                        ? theme === 'dark' ? '#DDF53A' : '#7C8B5C'
                        : classicColor('rose', theme),
                    }}
                  />
                </div>
                <div className={`flex items-center justify-between text-[10px] ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                  <span>0%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Executive Summary */}
              <div className={`p-5 rounded-xl border ${theme === 'dark' ? 'bg-accent-gold/5 border-accent-gold/20' : 'bg-amber-50 border-amber-200'}`}>
                <h4 className={`text-[10px] font-bold uppercase tracking-wider mb-3 flex items-center gap-2 ${theme === 'dark' ? 'text-accent-gold' : 'text-amber-600'}`}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Executive Summary
                </h4>
                <p className={`text-base leading-relaxed font-medium ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                  {data.historicalDefectOptimization.executiveSummary}
                </p>
              </div>
            </div>
          </motion.section>
        )}


        {/* ════════════════════════════════════════════════════════════
            HISTORICAL COMPARISON
        ════════════════════════════════════════════════════════════ */}

        {/* ── SECTION 9: WoW COMPARISON ── */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          ref={sectionsRef.comparison}
          className="flex flex-col gap-5"
          style={{ display: vis.show_wowComparison === false ? 'none' : undefined }}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-accent-gold" />
              <h2 className="text-2xl font-extrabold font-clash">Week-over-Week KPI Comparison</h2>
            </div>
            {activeHistory.length >= 2 && (
              <button
                onClick={() => setCompareMode(v => !v)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${compareMode ? 'bg-accent-gold text-black border-accent-gold' : theme === 'dark' ? 'bg-white/5 border-white/10 text-text-secondary hover:text-white' : 'bg-black/[0.03] border-slate-200 text-text-secondary hover:text-slate-900'}`}
                disabled={finalReportsOnly.length < 2}
                title={finalReportsOnly.length < 2 ? 'Need at least 2 Final reports to compare' : undefined}
              >
                <GitCompare className="w-4 h-4" />
                {compareMode ? 'Show WoW Cards' : 'Compare Final Reports'}
              </button>
            )}
          </div>

          {compareMode ? (
            <div className={`p-6 rounded-3xl border flex flex-col gap-6 ${tS.card} ${tS.border} ${tS.glow}`}>
              <div className={`flex items-center justify-between flex-wrap gap-4 border-b pb-4 ${theme === 'dark' ? 'border-white/5' : 'border-slate-200'}`}>
                <div>
                  <h3 className="text-lg font-bold font-clash">Snapshot Comparison Mode</h3>
                  <p className="text-xs text-text-muted">Select any two saved reports to see differences side-by-side.</p>
                </div>

                  <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] uppercase font-bold text-text-muted">Report A (Baseline)</span>
                    <select
                      value={compareReportA}
                      onChange={e => setCompareReportA(e.target.value)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none border ${theme === 'dark' ? 'bg-[#1a1a1a] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-800'}`}
                    >
                      <option value="">Choose Report A...</option>
                      {finalReportsOnly.map(r => (
                        <option key={r.id} value={r.id}>{(r.name || r.week || r.form.weekStart)} - {r.form.projectName}</option>
                      ))}
                    </select>
                  </div>

                  <span className="text-text-muted mt-4">vs</span>

                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] uppercase font-bold text-text-muted">Report B (Comparison)</span>
                    <select
                      value={compareReportB}
                      onChange={e => setCompareReportB(e.target.value)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none border ${theme === 'dark' ? 'bg-[#1a1a1a] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-800'}`}
                    >
                      <option value="">Choose Report B...</option>
                      {finalReportsOnly.map(r => (
                        <option key={r.id} value={r.id}>{(r.name || r.week || r.form.weekStart)} - {r.form.projectName}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Compare Results Display */}
              {(() => {
                const repA = finalReportsOnly.find(r => r.id === compareReportA)?.form
                const repB = finalReportsOnly.find(r => r.id === compareReportB)?.form

                if (!repA || !repB) {
                  return (
                    <div className={`p-8 text-center text-xs text-text-muted border border-dashed rounded-2xl ${theme === 'dark' ? 'border-white/10' : 'border-slate-300'}`}>
                      Select two reports from the dropdowns above to calculate snapshots.
                    </div>
                  )
                }

                const winner = getComparisonWinner(repA, repB)
                const biggestImp = getBiggestImprovement(repA, repB)

                const metricsCompare = [
                  { name: 'Support Tickets', valA: repA.supportEmails, valB: repB.supportEmails, type: 'lower' },
                  { name: 'Defects Reported', valA: repA.defectsLastWeek.reported, valB: repB.defectsLastWeek.reported, type: 'lower' },
                  { name: 'Open Defects', valA: repA.defectsLastWeek.open, valB: repB.defectsLastWeek.open, type: 'lower' },
                  { name: 'Total Production Issues', valA: repA.lastWeek.productionIssues, valB: repB.lastWeek.productionIssues, type: 'lower' },
                  { name: 'Escaped Defects', valA: repA.lastWeek.escapedDefects, valB: repB.lastWeek.escapedDefects, type: 'lower' },
                  { name: 'Features Completed', valA: repA.newFeatures, valB: repB.newFeatures, type: 'higher' },
                  { name: 'Testing Completed', valA: repA.releaseItems.length, valB: repB.releaseItems.length, type: 'higher' }
                ]

                return (
                  <div className="flex flex-col gap-6">
                    {/* Insights Summary Widgets */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl bg-green-500/5 border border-green-500/10 flex flex-col justify-between">
                        <span className="text-[9px] uppercase font-bold text-green-400 tracking-wider">Overall Winner</span>
                        <span className="text-sm font-extrabold mt-1 text-text-primary">{winner}</span>
                      </div>
                      <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex flex-col justify-between">
                        <span className="text-[9px] uppercase font-bold text-blue-400 tracking-wider">Biggest Improvement</span>
                        <span className="text-sm font-extrabold mt-1 text-text-primary">{biggestImp}</span>
                      </div>
                    </div>

                    {/* Comparison table grid */}
                    <ReportTableShell theme={theme}>
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className={reportTableHeadClass(theme)}>
                            <th className="p-4">Metric</th>
                            <th className="p-4">Report A (Baseline)</th>
                            <th className="p-4">Report B (Comparison)</th>
                            <th className="p-4">Difference</th>
                          </tr>
                        </thead>
                        <tbody>
                          {metricsCompare.map((m, idx) => {
                            const diff = m.valB - m.valA
                            const pct = m.valA !== 0 ? Math.round((diff / m.valA) * 100) : 0
                            const isLowerBetter = m.type === 'lower'

                            let isImproved = false
                            if (diff !== 0) {
                              isImproved = isLowerBetter ? diff < 0 : diff > 0
                            }

                            return (
                              <motion.tr
                                key={m.name}
                                initial={{ opacity: 0, y: 8 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: idx * 0.04, duration: 0.3 }}
                                className={reportTableRowClass(theme, idx)}
                              >
                                <td className="p-4 font-bold text-text-primary">{m.name}</td>
                                <td className="p-4 text-text-secondary">{m.valA}</td>
                                <td className="p-4 text-text-primary font-extrabold">{m.valB}</td>
                                <td className="p-4">
                                  {diff === 0 ? (
                                    <span className="text-text-muted">▬ No Change</span>
                                  ) : (
                                    <span className={`font-bold px-2 py-0.5 rounded ${isImproved ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                                      {diff > 0 ? '▲' : '▼'} {Math.abs(pct)}% {isImproved ? 'Improved' : 'Worse'}
                                    </span>
                                  )}
                                </td>
                              </motion.tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </ReportTableShell>
                  </div>
                )
              })()}
            </div>
          ) : !prevReport ? (
            <div className={`p-8 rounded-2xl border relative overflow-hidden backdrop-blur-2xl text-center text-sm ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10 text-white/50' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 text-slate-500 shadow-sm'}`}>
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
              <p className="font-semibold text-indigo-400 dark:text-indigo-400 mb-1">No previous Final report available for comparison</p>
              <p className="text-xs">Save and finalize your reports to start tracking week-over-week performance changes. Draft reports are excluded from WoW comparisons.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {comparisons.map((card, idx) => {
                  const isImproved = card.trend === 'improved'
                  const isRegression = card.trend === 'regression'
                  const isNeutral = card.trend === 'neutral'

                  const badgeColor = isImproved
                    ? 'bg-green-500/10 text-green-400 border-green-500/20'
                    : isRegression
                      ? 'bg-red-500/10 text-red-400 border-red-500/20'
                      : 'bg-amber-500/10 text-accent-gold border-accent-gold/20'

                  const glowColor = isImproved
                    ? 'shadow-[0_0_20px_rgba(74,222,128,0.05)] border-green-500/10'
                    : isRegression
                      ? 'shadow-[0_0_20px_rgba(248,113,113,0.05)] border-red-500/10'
                      : 'shadow-none border-white/5'

                  return (
                    <motion.div
                      key={card.name}
                      initial={{ opacity: 0, y: 15 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: idx * 0.05 }}
                      className={`p-6 rounded-2xl border relative overflow-hidden backdrop-blur-2xl flex flex-col justify-between gap-4 group transition-all duration-300 hover:scale-[1.01] ${glowColor} ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10 hover:border-indigo-400/30' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 hover:shadow-lg hover:border-slate-300'}`}
                    >
                      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-extrabold ${theme === 'dark' ? 'text-white/80' : 'text-slate-700'}`}>{card.name}</span>
                        <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${badgeColor}`}>
                          {card.badgeText}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2">
                        <div className="flex flex-col">
                          <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider">Last Week</span>
                          <span className={`text-xl font-bold ${theme === 'dark' ? 'text-white/60' : 'text-slate-500'}`}>
                            {card.lastVal}
                          </span>
                        </div>

                        <div className="flex flex-col items-center justify-center text-text-muted">
                          <span className="text-xs">↓</span>
                        </div>

                        <div className="flex flex-col items-end">
                          <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider">This Week</span>
                          <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            <CountUpNumber end={card.thisVal} />
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>

              {/* WoW AI Insights Summary box */}
              <div className={`p-5 rounded-2xl border relative overflow-hidden backdrop-blur-2xl flex items-start gap-4 ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 shadow-sm'}`}>
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                <div className="p-2 rounded-xl bg-accent-gold/10 text-accent-gold shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-black uppercase tracking-widest text-accent-gold">WoW AI Summary</span>
                  <p className={`text-xs leading-relaxed ${theme === 'dark' ? 'text-white/70' : 'text-slate-600'}`}>
                    {generateWowSummary(comparisons)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </motion.section>

        {/* ── SECTION 4: TEAM CAPACITY OVERVIEW ── */}
        {data.teamCapacity && vis.show_teamCapacity !== false && (
          <motion.section
            variants={sectionVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            className="flex flex-col gap-6"
          >
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-accent-gold" />
              <h2 className="text-2xl font-extrabold font-clash">Team Capacity Overview</h2>
            </div>

            <TeamCapacityDisplay data={data.teamCapacity} onOpenModal={() => setShowTeamCapacityModal(true)} />
          </motion.section>
        )}

        {/* ── SECTION 5: HISTORICAL ANALYTICS DASHBOARD ── */}
        {data.showHistoricalAnalytics !== false && vis.showHistoricalAnalytics !== false && (
          <motion.section
            variants={sectionVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            ref={sectionsRef.historyDashboard}
            className="flex flex-col gap-6"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-5 h-5 text-accent-gold" />
                <h2 className="text-2xl font-extrabold font-clash">Historical Analytics</h2>
              </div>
              <span
                title="Draft reports are excluded, so trends reflect finalised weeks only."
                className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wider ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white/60' : 'bg-black/[0.03] border-slate-200 text-slate-500'}`}
              >
                Final reports only
                {draftReportCount > 0 && ` · ${draftReportCount} draft${draftReportCount === 1 ? '' : 's'} excluded`}
              </span>
            </div>

            {historicalChartsData.length < 2 ? (
              <div className={`p-8 rounded-2xl border relative overflow-hidden backdrop-blur-2xl text-center text-sm ${theme === 'dark' ? 'bg-gradient-to-b from-white/[0.06] to-white/[0.02] border-white/10 text-white/50' : 'bg-gradient-to-b from-white/95 to-slate-50/90 border-slate-200/80 text-slate-500 shadow-sm'}`}>
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                <p className="font-semibold text-indigo-400 dark:text-indigo-400 mb-1">Insufficient Historical Data</p>
                <p className="text-xs">At least 2 Final reports are required to calculate trend performance charts. Draft reports are excluded.</p>
                {draftReportCount > 0 && (
                  <p className="text-xs mt-1 text-accent-gold/70">
                    {draftReportCount} draft report{draftReportCount === 1 ? '' : 's'} not counted — mark them Final to include them.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* 1. Monthly KPI Trend (Soft Modern Fintech Multi-Series Line Chart) */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-45px" }}
                  transition={{ duration: 0.45 }}
                  className={`p-6 ${classicCardClass(theme)}`}
                >
                  <ClassicCardHeader
                    eyebrow="Trend Overview"
                    title="Monthly KPI Trend"
                    theme={theme}
                    legend={[
                      { label: 'Support Emails', color: classicColor('emerald', theme) },
                      { label: 'Features Tested', color: classicColor('violet', theme) },
                      { label: 'Code Fixes', color: classicColor('lavender', theme) },
                    ]}
                  />
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart key={`hist-line-${renderKey}`} data={historicalChartsData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                        <CartesianGrid {...gridPreset(theme)} />
                        <XAxis dataKey="name" {...axisPreset(undefined, theme)} />
                        <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
                        <Tooltip content={<PremiumTooltip theme={theme} />} />
                        <Line type="monotone" dataKey="emails" name="Support Emails" stroke={classicColor('emerald', theme)} strokeWidth={2.5} dot={false} activeDot={{ r: 4.5, strokeWidth: 2, stroke: theme === 'dark' ? '#161716' : '#ffffff' }} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Line type="monotone" dataKey="features" name="Features Tested" stroke={classicColor('violet', theme)} strokeWidth={2.5} dot={false} activeDot={{ r: 4.5, strokeWidth: 2, stroke: theme === 'dark' ? '#161716' : '#ffffff' }} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Line type="monotone" dataKey="fixes" name="Code Fixes" stroke={classicColor('lavender', theme)} strokeWidth={2.5} strokeDasharray="4 4" dot={false} activeDot={{ r: 4.5, strokeWidth: 2, stroke: theme === 'dark' ? '#161716' : '#ffffff' }} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* 3. Production Issue Trend (Soft Diffused Stacked Area) */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-45px" }}
                  transition={{ duration: 0.45, delay: 0.06 }}
                  className={`p-6 ${classicCardClass(theme)}`}
                >
                  <ClassicCardHeader
                    eyebrow="Category Flow"
                    title="Production Issue Categories Trend"
                    theme={theme}
                    legend={[
                      { label: 'Total Issues', color: classicColor('emerald', theme) },
                      { label: 'Fixes Validated', color: classicColor('violet', theme) },
                      { label: 'Escaped Defects', color: classicColor('lavender', theme) },
                    ]}
                  />
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart key={`hist-area1-${renderKey}`} data={historicalChartsData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                        <defs>
                          <StackedAreaGradient id="prodTrendEscapedGrad" color={classicColor('emerald', theme)} theme={theme} />
                          <StackedAreaGradient id="prodTrendSupportGrad" color={classicColor('violet', theme)} theme={theme} />
                          <StackedAreaGradient id="prodTrendChangeGrad" color={classicColor('lavender', theme)} theme={theme} />
                        </defs>
                        <CartesianGrid {...gridPreset(theme)} />
                        <XAxis dataKey="name" {...axisPreset(undefined, theme)} />
                        <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
                        <Tooltip content={<PremiumTooltip theme={theme} />} />
                        <Area type="monotone" dataKey="productionIssuesProd" stackId="1" name="Total Production Issues" stroke={classicColor('emerald', theme)} fill="url(#prodTrendEscapedGrad)" strokeWidth={2} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Area type="monotone" dataKey="fixesForValidationProd" stackId="1" name="Fixes for Validation" stroke={classicColor('violet', theme)} fill="url(#prodTrendSupportGrad)" strokeWidth={2} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Area type="monotone" dataKey="escapedDefectsProd" stackId="1" name="Escaped Defects" stroke={classicColor('lavender', theme)} fill="url(#prodTrendChangeGrad)" strokeWidth={2} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* 4. Support Ticket Volume (Soft Blurred Area Chart) */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-45px" }}
                  transition={{ duration: 0.45, delay: 0.12 }}
                  className={`p-6 ${classicCardClass(theme)}`}
                >
                  <ClassicCardHeader
                    eyebrow="Intake Volume"
                    title="Weekly Support Ticket Trend"
                    theme={theme}
                    legend={[
                      { label: 'Support Tickets', color: theme === 'dark' ? '#DDF53A' : classicColor('emerald', theme) },
                    ]}
                  />
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart key={`hist-area2-${renderKey}`} data={historicalChartsData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                        <defs>
                          <GlowAreaGradient id="supportTicketGrad" color={theme === 'dark' ? '#DDF53A' : classicColor('emerald', theme)} theme={theme} />
                        </defs>
                        <CartesianGrid {...gridPreset(theme)} />
                        <XAxis dataKey="name" {...axisPreset(undefined, theme)} />
                        <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
                        <Tooltip content={<PremiumTooltip theme={theme} />} />
                        <Area type="monotone" dataKey="emails" name="Support tickets" stroke={theme === 'dark' ? '#DDF53A' : '#111111'} fill="url(#supportTicketGrad)" strokeWidth={2.5} dot={false} activeDot={{ r: 4.5, fill: '#DDF53A', strokeWidth: 2, stroke: '#111111' }} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* 5. QA Health Score & Team Size (Soft Fintech Composed Bar + Line) */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-45px" }}
                  transition={{ duration: 0.45, delay: 0.18 }}
                  className={`p-6 ${classicCardClass(theme)}`}
                >
                  <ClassicCardHeader
                    eyebrow="Capacity & Quality"
                    title="QA Health vs Team Size Trend"
                    theme={theme}
                    legend={[
                      { label: 'Allocated Engineers', color: classicColor('lavender', theme) },
                      { label: 'QA Health Score %', color: theme === 'dark' ? '#DDF53A' : '#111111' },
                    ]}
                  />
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart key={`hist-comp-${renderKey}`} data={historicalChartsData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                        <defs>
                          <BarFillGradient id="fintechTeamSizeBarGrad" color={classicColor('lavender', theme)} theme={theme} />
                        </defs>
                        <CartesianGrid {...gridPreset(theme)} />
                        <XAxis dataKey="name" {...axisPreset(undefined, theme)} />
                        <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
                        <Tooltip content={<PremiumTooltip theme={theme} />} />
                        <Bar dataKey="teamSize" name="Allocated Engineers" fill="url(#fintechTeamSizeBarGrad)" radius={BAR_RADIUS} barSize={24} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Line type="monotone" dataKey="healthScore" name="QA Health Score %" stroke={theme === 'dark' ? '#DDF53A' : '#111111'} strokeWidth={2.5} dot={{ r: 3.5, fill: '#DDF53A', stroke: '#111111', strokeWidth: 1.5 }} activeDot={{ r: 5, fill: '#DDF53A', strokeWidth: 2, stroke: '#111111' }} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* 6. Feature Completion Status (Coordinated Stacked Rounded Bar) */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-45px" }}
                  transition={{ duration: 0.45, delay: 0.24 }}
                  className={`p-6 ${classicCardClass(theme)}`}
                >
                  <ClassicCardHeader
                    eyebrow="Delivery"
                    title="Feature Completion Trend"
                    theme={theme}
                    legend={[
                      { label: 'Passed', color: classicColor('emerald', theme) },
                      { label: 'Failed', color: classicColor('rose', theme) },
                      { label: 'Blocked', color: classicColor('amber', theme) },
                    ]}
                  />
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart key={`hist-bar-${renderKey}`} data={historicalChartsData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                        <defs>
                          <BarFillGradient id="fintechFeaturePassGrad" color={classicColor('emerald', theme)} theme={theme} />
                          <BarFillGradient id="fintechFeatureFailGrad" color={classicColor('rose', theme)} theme={theme} />
                          <BarFillGradient id="fintechFeatureBlockedGrad" color={classicColor('amber', theme)} theme={theme} />
                        </defs>
                        <CartesianGrid {...gridPreset(theme)} />
                        <XAxis dataKey="name" {...axisPreset(undefined, theme)} />
                        <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
                        <Tooltip content={<PremiumTooltip theme={theme} />} />
                        <Bar dataKey="passFeatures" name="Passed" stackId="a" fill="url(#fintechFeaturePassGrad)" barSize={26} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Bar dataKey="failFeatures" name="Failed" stackId="a" fill="url(#fintechFeatureFailGrad)" barSize={26} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                        <Bar dataKey="blockedFeatures" name="Blocked" stackId="a" fill="url(#fintechFeatureBlockedGrad)" radius={BAR_RADIUS} barSize={26} isAnimationActive={chartAnimationEnabled} animationDuration={1000} animationEasing="ease-out" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

              </div>
            )}
          </motion.section>
        )}

        {/* ── SECTION 6: WEEKLY ANCHORED CHARTS (Soft Modern Fintech) ── */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          ref={sectionsRef.charts}
          className="flex flex-col gap-6"
          style={{ display: vis.show_weeklyCharts === false ? 'none' : undefined }}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-[#DDF53A] flex items-center justify-center">
              <LayoutGrid className="w-4 h-4 text-[#111111]" />
            </span>
            <h2 className={`text-2xl font-semibold tracking-tight ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>Weekly Charts & Distribution</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

            {/* 1. Work Distribution (Soft Olive & Terracotta Doughnut) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-45px" }}
              transition={{ duration: 0.45 }}
              onClick={() => setShowWorkDistributionModal(true)}
              className={`p-6 cursor-pointer group relative flex flex-col justify-between ${classicCardClass(theme, true)}`}
            >
              <ClassicCardHeader
                eyebrow="Workload Mix"
                title="Work Distribution"
                theme={theme}
                right={
                  <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full opacity-75 group-hover:opacity-100 transition-opacity ${
                    theme === 'dark' ? 'bg-white/[0.08] text-[#D4D4CE]' : 'bg-[#F2F2F0] text-[#3A3A36]'
                  }`}>
                    Expand
                  </span>
                }
              />

              <div className="relative h-52 flex justify-center items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart key={`pie-work-${renderKey}`}>
                    <Pie
                      data={workDistributionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={4}
                      cornerRadius={8}
                      stroke="none"
                      dataKey="value"
                      isAnimationActive={chartAnimationEnabled}
                      animationBegin={80}
                      animationDuration={1000}
                      animationEasing="ease-out"
                    >
                      {workDistributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.hex} />
                      ))}
                    </Pie>
                    <Tooltip content={<PremiumTooltip theme={theme} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className={`text-3xl font-bold tabular-nums tracking-tight ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                    <CountUpNumber end={totalWorkUnits} />
                  </span>
                  <span className={`text-[11px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                    Total Tasks
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <ClassicTabularLegend
                  theme={theme}
                  items={workDistributionData.map(item => ({
                    label: item.name,
                    value: item.value,
                    percent: totalWorkUnits > 0 ? (item.value / totalWorkUnits) * 100 : 0,
                    color: item.hex,
                  }))}
                />
              </div>
            </motion.div>

            {/* 2. Production Issues Comparison (Soft Rounded Grouped Bars with Lime Highlight) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-45px" }}
              transition={{ duration: 0.45, delay: 0.08 }}
              onClick={() => setShowProductionIssuesModal(true)}
              className={`p-6 cursor-pointer group relative flex flex-col justify-between ${classicCardClass(theme, true)}`}
            >
              <ClassicCardHeader
                eyebrow="Production Health"
                title="Production Issue Categories"
                theme={theme}
                legend={[
                  { label: 'Last Week', color: '#DDF53A' },
                  { label: 'MTD', color: classicColor('emerald', theme) },
                ]}
                right={
                  <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full opacity-75 group-hover:opacity-100 transition-opacity ${
                    theme === 'dark' ? 'bg-white/[0.08] text-[#D4D4CE]' : 'bg-[#F2F2F0] text-[#3A3A36]'
                  }`}>
                    Expand
                  </span>
                }
              />
              <div className="h-64 mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart key={`bar-prod-${renderKey}`} data={prodIssuesData} margin={{ top: 10, right: 8, left: -18, bottom: 16 }} barGap={6}>
                    <defs>
                      <BarFillGradient id="fintechProdLastWeekGrad" color="#DDF53A" theme={theme} />
                      <BarFillGradient id="fintechProdMtdGrad" color={classicColor('emerald', theme)} theme={theme} />
                    </defs>
                    <CartesianGrid {...gridPreset(theme)} />
                    <XAxis
                      dataKey="category"
                      {...axisPreset({
                        interval: 0,
                        fontSize: 10,
                        tickFormatter: (val: string) =>
                          val === 'Total Production Issues'
                            ? 'Prod Issues'
                            : val === 'Fixes for Validation'
                              ? 'Fixes Valid.'
                              : val === 'Escaped Defects'
                                ? 'Escaped'
                                : val,
                      }, theme)}
                    />
                    <YAxis {...axisPreset(undefined, theme)} allowDecimals={false} />
                    <Tooltip content={<PremiumTooltip theme={theme} />} cursor={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(17,17,17,0.03)' }} />
                    <Bar dataKey="lastWeek" name="Last Week" fill="url(#fintechProdLastWeekGrad)" stroke={theme === 'light' ? 'rgba(17,17,17,0.12)' : 'none'} strokeWidth={1} radius={BAR_RADIUS} barSize={22} isAnimationActive={chartAnimationEnabled} animationBegin={80} animationDuration={1000} animationEasing="ease-out" />
                    <Bar dataKey="mtd" name="MTD" fill="url(#fintechProdMtdGrad)" radius={BAR_RADIUS} barSize={22} isAnimationActive={chartAnimationEnabled} animationBegin={80} animationDuration={1000} animationEasing="ease-out" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            {/* 3. Defect Status (Coordinated Olive/Terracotta/Pink Doughnut) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-45px" }}
              transition={{ duration: 0.45, delay: 0.16 }}
              onClick={() => setShowDefectModal(true)}
              className={`p-6 cursor-pointer group relative flex flex-col justify-between md:col-span-2 lg:col-span-1 ${classicCardClass(theme, true)}`}
            >
              <ClassicCardHeader
                eyebrow="Defect Telemetry"
                title="Defect Status Breakdown"
                theme={theme}
                right={
                  <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full opacity-75 group-hover:opacity-100 transition-opacity ${
                    theme === 'dark' ? 'bg-white/[0.08] text-[#D4D4CE]' : 'bg-[#F2F2F0] text-[#3A3A36]'
                  }`}>
                    Expand
                  </span>
                }
              />
              <div className="relative h-52 flex justify-center items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart key={`pie-defect-${renderKey}`}>
                    <Pie
                      data={defectStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={4}
                      cornerRadius={8}
                      stroke="none"
                      dataKey="value"
                      isAnimationActive={chartAnimationEnabled}
                      animationBegin={80}
                      animationDuration={1000}
                      animationEasing="ease-out"
                    >
                      {defectStatusData.map((entry: { name: string; value: number; hex: string }, index: number) => (
                        <Cell key={`cell-${index}`} fill={entry.hex} />
                      ))}
                    </Pie>
                    <Tooltip content={<PremiumTooltip theme={theme} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className={`text-3xl font-bold tabular-nums tracking-tight ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                    <CountUpNumber end={totalDefects} />
                  </span>
                  <span className={`text-[11px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                    Defects
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <ClassicTabularLegend
                  theme={theme}
                  items={defectStatusData.slice(0, 5).map((item: { name: string; value: number; hex: string }) => ({
                    label: item.name,
                    value: item.value,
                    percent: totalDefects > 0 ? (item.value / totalDefects) * 100 : 0,
                    color: item.hex,
                  }))}
                />
              </div>
            </motion.div>

          </div>
        </motion.section>

        {/* ── SECTION 8: TEAM RESOURCE ALLOCATION ── */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          ref={sectionsRef.team}
          className="flex flex-col gap-6"
          style={{ display: vis.show_teamAllocation === false ? 'none' : undefined }}
        >
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-accent-gold" />
            <h2 className="text-2xl font-extrabold font-clash">Team Resource Allocation</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {(() => {
              const featureMembers: string[] = data.newFeatureTeam || []
              const supportMembers: string[] = data.supportTeam || []
              const automationMembers: string[] = data.automationTeam || []
              const uniqueTotalSet = new Set(
                [...featureMembers, ...supportMembers, ...automationMembers]
                  .map(m => String(m || '').trim())
                  .filter(Boolean)
              )
              const uniqueTotalCount = uniqueTotalSet.size
              const totalAssignments = featureMembers.length + supportMembers.length + automationMembers.length

              const prevUniqueCount = prevReport
                ? new Set(
                    [
                      ...(prevReport.newFeatureTeam || []),
                      ...(prevReport.supportTeam || []),
                      ...(prevReport.automationTeam || []),
                    ]
                      .map((m: string) => String(m || '').trim())
                      .filter(Boolean)
                  ).size
                : undefined
              const prevFeatureCount = prevReport ? (prevReport.newFeatureTeam?.length ?? 0) : undefined
              const prevSupportCount = prevReport ? (prevReport.supportTeam?.length ?? 0) : undefined
              const prevAutomationCount = prevReport ? (prevReport.automationTeam?.length ?? 0) : undefined

              const palette = theme === 'dark'
                ? {
                    olive: {
                      dot: '#9EB078',
                      text: 'text-[#B4C68E]',
                      soft: 'bg-[#9EB078]/15',
                      ring: 'border-[#9EB078]/30',
                      wash: 'radial-gradient(circle at 90% 10%, rgba(158,176,120,0.16) 0%, transparent 58%)',
                    },
                    terracotta: {
                      dot: '#E48E70',
                      text: 'text-[#F2A68C]',
                      soft: 'bg-[#E48E70]/15',
                      ring: 'border-[#E48E70]/30',
                      wash: 'radial-gradient(circle at 90% 10%, rgba(228,142,112,0.16) 0%, transparent 58%)',
                    },
                    pink: {
                      dot: '#E2ABB5',
                      text: 'text-[#EABAC3]',
                      soft: 'bg-[#E2ABB5]/15',
                      ring: 'border-[#E2ABB5]/30',
                      wash: 'radial-gradient(circle at 90% 10%, rgba(226,171,181,0.16) 0%, transparent 58%)',
                    },
                  }
                : {
                    olive: {
                      dot: '#7C8B5C',
                      text: 'text-[#4C5A32]',
                      soft: 'bg-[#EEF2E4]',
                      ring: 'border-[#7C8B5C]/25',
                      wash: 'radial-gradient(circle at 90% 10%, rgba(124,139,92,0.14) 0%, transparent 58%)',
                    },
                    terracotta: {
                      dot: '#D47A5B',
                      text: 'text-[#9B492D]',
                      soft: 'bg-[#FAEDE8]',
                      ring: 'border-[#D47A5B]/25',
                      wash: 'radial-gradient(circle at 90% 10%, rgba(212,122,91,0.13) 0%, transparent 58%)',
                    },
                    pink: {
                      dot: '#D69CA6',
                      text: 'text-[#844B56]',
                      soft: 'bg-[#F7EBEE]',
                      ring: 'border-[#D69CA6]/30',
                      wash: 'radial-gradient(circle at 90% 10%, rgba(214,156,166,0.15) 0%, transparent 58%)',
                    },
                  }

              const cards = [
                {
                  key: 'total',
                  role: 'Total QA Team',
                  icon: Users,
                  count: uniqueTotalCount,
                  prevCount: prevUniqueCount,
                  featured: true,
                  members: [] as string[],
                  subtitleText:
                    prevUniqueCount !== undefined
                      ? `Previous: ${prevUniqueCount}`
                      : `${totalAssignments} active ${totalAssignments === 1 ? 'assignment' : 'assignments'}`,
                  accent: palette.olive,
                },
                {
                  key: 'feature',
                  role: 'Feature Testing Team',
                  icon: Zap,
                  count: featureMembers.length,
                  prevCount: prevFeatureCount,
                  featured: false,
                  members: featureMembers,
                  subtitleText:
                    prevFeatureCount !== undefined
                      ? `Previous: ${prevFeatureCount}`
                      : totalAssignments > 0
                        ? `${Math.round((featureMembers.length / totalAssignments) * 100)}% of placements`
                        : 'Assigned feature QA',
                  accent: palette.olive,
                },
                {
                  key: 'support',
                  role: 'Production Support Team',
                  icon: Wrench,
                  count: supportMembers.length,
                  prevCount: prevSupportCount,
                  featured: false,
                  members: supportMembers,
                  subtitleText:
                    prevSupportCount !== undefined
                      ? `Previous: ${prevSupportCount}`
                      : totalAssignments > 0
                        ? `${Math.round((supportMembers.length / totalAssignments) * 100)}% of placements`
                        : 'Assigned support QA',
                  accent: palette.terracotta,
                },
                {
                  key: 'automation',
                  role: 'Automation Testing Team',
                  icon: Code2,
                  count: automationMembers.length,
                  prevCount: prevAutomationCount,
                  featured: false,
                  members: automationMembers,
                  subtitleText:
                    prevAutomationCount !== undefined
                      ? `Previous: ${prevAutomationCount}`
                      : totalAssignments > 0
                        ? `${Math.round((automationMembers.length / totalAssignments) * 100)}% of placements`
                        : 'Assigned automation QA',
                  accent: palette.pink,
                },
              ]

              return cards.map((card, idx) => {
                const Icon = card.icon
                const hasPrev = card.prevCount !== undefined
                const trendDir: 'up' | 'down' | 'eq' = hasPrev
                  ? card.count > (card.prevCount ?? 0)
                    ? 'up'
                    : card.count < (card.prevCount ?? 0)
                      ? 'down'
                      : 'eq'
                  : 'eq'

                const TrendIcon = trendDir === 'up' ? ArrowUp : trendDir === 'down' ? ArrowDown : Equal

                if (card.featured) {
                  return (
                    <motion.div
                      key={card.key}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '-40px' }}
                      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                      whileHover={{ y: -3 }}
                      style={{
                        background:
                          theme === 'dark'
                            ? 'radial-gradient(ellipse 85% 65% at 88% 10%, rgba(221,245,58,0.22) 0%, transparent 56%), radial-gradient(ellipse 75% 65% at 15% 88%, rgba(124,139,92,0.42) 0%, transparent 62%), linear-gradient(135deg, #121512 0%, #1C211A 52%, #101210 100%)'
                            : 'radial-gradient(ellipse 85% 65% at 88% 10%, rgba(221,245,58,0.30) 0%, transparent 56%), radial-gradient(ellipse 75% 65% at 15% 88%, rgba(124,139,92,0.48) 0%, transparent 62%), linear-gradient(135deg, #181D18 0%, #273024 52%, #151915 100%)',
                        boxShadow:
                          theme === 'dark'
                            ? '0 16px 38px rgba(0,0,0,0.45), inset 0 1px 0 rgba(221,245,58,0.22)'
                            : '0 18px 40px rgba(17,17,17,0.14), inset 0 1px 0 rgba(255,255,255,0.20)',
                        borderColor: theme === 'dark' ? 'rgba(221,245,58,0.20)' : 'rgba(221,245,58,0.28)',
                      }}
                      className="group relative overflow-hidden rounded-[28px] border p-6 sm:p-7 flex flex-col justify-between min-h-[210px] transition-all duration-300"
                    >
                      <div className="relative z-10 flex flex-col gap-3">
                        {/* Top row: Icon + Title */}
                        <div className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 shrink-0" style={{ color: '#DDF53A' }} strokeWidth={2} />
                          <h3 className="text-sm sm:text-[15px] font-semibold tracking-tight" style={{ color: '#FAF8F3' }}>
                            {card.role}
                          </h3>
                        </div>

                        {/* Middle row: Expressive Count + Circular Trend Pill */}
                        <div className="flex items-center gap-3 mt-1">
                          <span
                            className="text-4xl sm:text-[46px] font-bold tracking-tight tabular-nums leading-none"
                            style={{ color: '#FAF8F3' }}
                          >
                            {card.count}
                          </span>
                          <span
                            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105"
                            style={{
                              backgroundColor: trendDir === 'up' ? 'rgba(221,245,58,0.20)' : 'rgba(255,255,255,0.16)',
                              border: `1px solid ${trendDir === 'up' ? 'rgba(221,245,58,0.45)' : 'rgba(255,255,255,0.25)'}`,
                              color: trendDir === 'up' ? '#DDF53A' : '#FAF8F3',
                            }}
                            aria-hidden="true"
                          >
                            <TrendIcon className="w-4 h-4" strokeWidth={2.25} />
                          </span>
                        </div>

                        {/* Supporting row: Previous / Active placements */}
                        <p className="text-xs font-medium" style={{ color: 'rgba(240,236,226,0.78)' }}>
                          {card.subtitleText}
                        </p>
                      </div>

                      {/* Bottom compact breakdown bar across the 3 teams */}
                      <div
                        className="relative z-10 mt-4 pt-3.5 flex flex-wrap items-center gap-2 border-t"
                        style={{ borderColor: 'rgba(255,255,255,0.12)' }}
                      >
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
                          style={{ backgroundColor: 'rgba(255,255,255,0.10)', color: '#FAF8F3' }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#DDF53A' }} />
                          Feature {featureMembers.length}
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
                          style={{ backgroundColor: 'rgba(255,255,255,0.10)', color: '#FAF8F3' }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#E48E70' }} />
                          Support {supportMembers.length}
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
                          style={{ backgroundColor: 'rgba(255,255,255,0.10)', color: '#FAF8F3' }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#E2ABB5' }} />
                          Automation {automationMembers.length}
                        </span>
                      </div>
                    </motion.div>
                  )
                }

                return (
                  <motion.div
                    key={card.key}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: 0.42, delay: Math.min(idx * 0.06, 0.2), ease: [0.16, 1, 0.3, 1] }}
                    whileHover={{ y: -3 }}
                    style={{
                      backgroundImage: card.accent.wash,
                    }}
                    className={`group relative overflow-hidden rounded-[28px] p-6 sm:p-7 flex flex-col justify-between min-h-[210px] border backdrop-blur-xl transition-all duration-300 ${
                      theme === 'dark'
                        ? 'bg-[#161716]/90 border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.30)] hover:border-white/[0.16]'
                        : 'bg-[#FAF9F7]/92 border-black/[0.06] shadow-[0_6px_24px_rgba(17,17,17,0.04)] hover:border-black/[0.12] hover:shadow-[0_12px_30px_rgba(17,17,17,0.07)]'
                    }`}
                  >
                    <div className="relative z-10 flex flex-col gap-3">
                      {/* Top row: Icon + Category Title */}
                      <div className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 shrink-0 ${card.accent.text}`} strokeWidth={2} />
                        <h3 className={`text-sm sm:text-[15px] font-semibold tracking-tight ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                          {card.role}
                        </h3>
                      </div>

                      {/* Middle row: Large Expressive Count + Circular Trend Pill */}
                      <div className="flex items-center gap-3 mt-1">
                        <span className={`text-4xl sm:text-[46px] font-bold tracking-tight tabular-nums leading-none ${theme === 'dark' ? 'text-[#F5F5F3]' : 'text-[#111111]'}`}>
                          {card.count}
                        </span>
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center border shrink-0 transition-transform duration-300 group-hover:scale-105 ${
                            trendDir === 'up'
                              ? theme === 'dark'
                                ? 'bg-[#DDF53A]/15 border-[#DDF53A]/35 text-[#DDF53A]'
                                : 'bg-[#EEF2E4] border-[#7C8B5C]/30 text-[#4C5A32]'
                              : trendDir === 'down'
                                ? theme === 'dark'
                                  ? 'bg-[#E48E70]/15 border-[#E48E70]/35 text-[#F2A68C]'
                                  : 'bg-[#FAEDE8] border-[#D47A5B]/30 text-[#9B492D]'
                                : theme === 'dark'
                                  ? 'bg-white/[0.08] border-white/[0.14] text-[#D4D4CE]'
                                  : 'bg-black/[0.06] border-black/[0.10] text-[#3A3A36]'
                          }`}
                          aria-hidden="true"
                        >
                          <TrendIcon className="w-4 h-4" strokeWidth={2.25} />
                        </span>
                      </div>

                      {/* Supporting row: Previous comparison / roster share */}
                      <p className={`text-xs font-medium ${theme === 'dark' ? 'text-[#9A9A92]' : 'text-[#6E6E67]'}`}>
                        {card.subtitleText}
                      </p>
                    </div>

                    {/* Assigned Team Members list */}
                    <div
                      className={`relative z-10 mt-4 pt-3.5 border-t ${
                        theme === 'dark' ? 'border-white/[0.07]' : 'border-black/[0.06]'
                      }`}
                    >
                      {card.members.length > 0 ? (
                        <ul className="flex flex-wrap gap-1.5 list-none m-0 p-0">
                          {card.members.map(member => (
                            <li
                              key={member}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition-colors ${
                                theme === 'dark'
                                  ? 'bg-[#1E201E] border-white/[0.08] text-[#E5E5E0] hover:bg-white/[0.06]'
                                  : 'bg-white/90 border-black/[0.07] text-[#222220] hover:bg-[#F2F2F0]'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold border shrink-0 ${card.accent.soft} ${card.accent.ring} ${card.accent.text}`}
                              >
                                {String(member || '?').trim().charAt(0).toUpperCase() || '?'}
                              </span>
                              <span className="truncate max-w-[160px]">{member}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className={`text-[11px] font-medium ${theme === 'dark' ? 'text-[#8C8C84]' : 'text-[#7A7A73]'}`}>
                          No resources assigned
                        </span>
                      )}
                    </div>
                  </motion.div>
                )
              })
            })()}
          </div>
        </motion.section>

        {/* ── SECTION 9: NEXT PRIORITIES ── */}
        {vis.show_nextPriorities !== false && (
          <motion.section
            variants={sectionVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            ref={sectionsRef.roadmap}
            className="flex flex-col gap-5"
          >
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-accent-gold" />
              <h2 className="text-2xl font-extrabold font-clash">Next Week Priorities</h2>
            </div>

            <PrioritiesGrid priorities={data.nextPriorities} theme={theme} />
          </motion.section>
        )}

      </motion.div>

      {/* ── Footer — Consistent with main app ── */}
      <footer
        className="mt-16 py-4"
        style={{ borderTop: `1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'}` }}
      >
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 flex items-center justify-center gap-3">
          <Logo size="sm" animate={false} />
          <span className={`text-xs tracking-wide ${theme === 'dark' ? 'text-white/35' : 'text-slate-400'}`}>
            &copy; {new Date().getFullYear()} {BRAND.name}
          </span>
          <span className={`text-xs ${theme === 'dark' ? 'text-white/15' : 'text-slate-300'}`}>|</span>
          <span className={`text-xs italic tracking-wide ${theme === 'dark' ? 'text-white/30' : 'text-slate-400'}`}>
            Powered by Intelligence. Built for Quality.
          </span>
        </div>
      </footer>

    </motion.div>

      {/* Modals must stay outside the reveal motion root so fixed positioning works */}
      <DefectStatusModal
        isOpen={showDefectModal}
        onClose={() => setShowDefectModal(false)}
        releaseBugStatus={data.releaseBugStatus}
        taskWiseStatus={data.taskWiseStatus}
        fallbackData={data.defectsLastWeek}
        projectName={data.projectName}
      />

      <WorkDistributionModal
        isOpen={showWorkDistributionModal}
        onClose={() => setShowWorkDistributionModal(false)}
        workDistributionData={workDistributionData}
        projectName={data.projectName}
      />

      <ProductionIssuesModal
        isOpen={showProductionIssuesModal}
        onClose={() => setShowProductionIssuesModal(false)}
        prodIssuesData={prodIssuesData}
        projectName={data.projectName}
      />

      <SupportEmailsModal
        isOpen={showSupportEmailsModal}
        onClose={() => setShowSupportEmailsModal(false)}
        supportEmails={data.supportEmails}
        prodIssuesData={prodIssuesData}
        projectName={data.projectName}
        weekStart={data.weekStart}
        weekEnd={data.weekEnd}
      />

      <ReleaseReadinessModal
        isOpen={showReleaseReadinessModal}
        onClose={() => setShowReleaseReadinessModal(false)}
        releaseReadinessScore={releaseReadinessScore}
        passedCases={passedCases}
        totalCases={totalCases}
        openBugsCount={openBugsCount}
        blockedCases={blockedCases}
        closureRate={closureRate}
        projectName={data.projectName}
      />

      {data.teamCapacity && (
        <TeamCapacityModal
          isOpen={showTeamCapacityModal}
          onClose={() => setShowTeamCapacityModal(false)}
          data={data.teamCapacity}
          projectName={data.projectName}
        />
      )}

      <ExecutiveQualityScoreModal
        isOpen={showQualityScoreModal}
        onClose={() => setShowQualityScoreModal(false)}
        data={data}
        score={qualityStats.score}
        label={qualityStats.label}
        color={qualityStats.color}
      />

      <ReleaseScopeModal
        isOpen={showReleaseScopeModal}
        onClose={() => setShowReleaseScopeModal(false)}
        releaseData={data.releaseItems || []}
        visibleColumns={releaseScopeVisibleColumns}
        projectId={data.projectId}
        projectName={data.projectName}
      />

      <ReleaseFeaturesModal
        isOpen={showReleaseFeaturesModal}
        onClose={() => setShowReleaseFeaturesModal(false)}
        releaseItems={data.releaseItems || []}
        projectName={data.projectName}
      />

      <CodeFixesModal
        isOpen={showCodeFixesModal}
        onClose={() => setShowCodeFixesModal(false)}
        supportTickets={data.supportTickets || []}
        projectName={data.projectName}
      />

      <TaskWiseStatusModal
        isOpen={showTaskWiseStatusModal}
        onClose={() => setShowTaskWiseStatusModal(false)}
        taskWiseStatus={data.taskWiseStatus}
        projectName={data.projectName}
      />
    </>
    )}
      </DashboardLaunchOverlay>
    </div>
  )
}

class DashboardErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    const safeMsg = String(error?.message ?? '').replace(/[\r\n]/g, ' ')
    const safeStack = String(errorInfo.componentStack ?? '').replace(/[\r\n]/g, ' ')
    console.error('[DashboardErrorBoundary] caught crash:', safeMsg, safeStack)
  }
  render() {
    if (this.state.hasError) {
      // Uses the app's global CSS theme variables (not this page's isolated gold theme) so the
      // fallback still respects light/dark correctly even if the crash happened before the
      // dashboard's own theme resolution ran.
      return (
        <div className="min-h-screen flex items-center justify-center p-6 font-montreal" style={{ background: 'var(--bg)', color: 'var(--text-primary)' }}>
          <div className="rounded-3xl p-10 max-w-md w-full text-center backdrop-blur-xl shadow-2xl border" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
            <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl text-red-500">⚠️</span>
            </div>
            <h2 className="text-xl font-bold font-clash mb-2">Dashboard Error</h2>
            <p className="text-xs mb-6 text-left p-3 rounded-xl overflow-y-auto max-h-32 font-mono break-all leading-normal" style={{ color: 'var(--text-muted)', background: 'var(--surface-secondary)' }}>
              {this.state.error?.stack || this.state.error?.message || 'An unexpected rendering error occurred.'}
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-6 py-2.5 bg-accent-gold text-black font-extrabold text-xs uppercase tracking-widest rounded-xl hover:bg-yellow-500 transition-colors w-full"
              >
                Retry Rendering
              </button>
              <button
                onClick={() => {
                  window.close()
                }}
                className="px-6 py-2.5 border font-bold text-xs uppercase tracking-widest rounded-xl transition-colors w-full hover:opacity-80"
                style={{ background: 'var(--hover)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                Return to Reports
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Priorities Grid wrapper — owns the "which card is flipped" state ─────────
function PrioritiesGrid({
  priorities,
  theme,
}: {
  priorities: { id: string; title: string; description: string; owner: string; dueDate: string }[]
  theme: 'dark' | 'light'
}) {
  const [flippedIdx, setFlippedIdx] = React.useState<number | null>(null)

  if (priorities.length === 0) {
    return (
      <div className={`p-10 text-center rounded-[26px] border border-dashed ${
        theme === 'dark' ? 'border-white/10 text-white/35' : 'border-slate-200 text-slate-400'
      }`}>
        <Target className="w-6 h-6 mx-auto mb-2 opacity-50" />
        <p className="text-xs font-medium">No priorities set for next week.</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {priorities.map((priority, idx) => (
        <PriorityFlipCard
          key={priority.id}
          priority={priority}
          idx={idx}
          theme={theme}
          anyFlipped={flippedIdx !== null && flippedIdx !== idx}
          onFlip={(isFlipped) => setFlippedIdx(isFlipped ? idx : null)}
        />
      ))}
    </div>
  )
}

// ── Next Week Priority Flip Card ─────────────────────────────────────────────
// Cinematic 3-D card flip — front shows the headline; click reveals the detail
// face with a spring-driven Y-axis flip, lift, and subtle tilt.
interface PriorityFlipCardProps {
  priority: { id: string; title: string; description: string; owner: string; dueDate: string }
  idx: number
  theme: 'dark' | 'light'
  anyFlipped: boolean
  onFlip: (flipped: boolean) => void
}

const FLIP_PALETTES_DARK = [
  { accent: '#818CF8', glowRgb: '99,102,241',  bg: 'linear-gradient(145deg,#1c2050 0%,#0f1535 100%)', border: 'rgba(99,102,241,0.28)' },
  { accent: '#38BDF8', glowRgb: '56,189,248',  bg: 'linear-gradient(145deg,#0f2240 0%,#081525 100%)', border: 'rgba(56,189,248,0.22)' },
  { accent: '#34D399', glowRgb: '52,211,153',  bg: 'linear-gradient(145deg,#0c2232 0%,#061820 100%)', border: 'rgba(52,211,153,0.22)' },
  { accent: '#F472B6', glowRgb: '244,114,182', bg: 'linear-gradient(145deg,#20103c 0%,#140a28 100%)', border: 'rgba(244,114,182,0.22)' },
  { accent: '#FBBF24', glowRgb: '251,191,36',  bg: 'linear-gradient(145deg,#201505 0%,#140e02 100%)', border: 'rgba(251,191,36,0.22)' },
] as const

const FLIP_PALETTES_LIGHT = [
  { accent: '#4F46E5', glowRgb: '79,70,229',   bg: 'linear-gradient(145deg,#EEF2FF 0%,#E0E7FF 100%)', border: 'rgba(79,70,229,0.18)' },
  { accent: '#0284C7', glowRgb: '2,132,199',   bg: 'linear-gradient(145deg,#F0F9FF 0%,#DBEAFE 100%)', border: 'rgba(2,132,199,0.18)' },
  { accent: '#059669', glowRgb: '5,150,105',   bg: 'linear-gradient(145deg,#ECFDF5 0%,#D1FAE5 100%)', border: 'rgba(5,150,105,0.18)' },
  { accent: '#DB2777', glowRgb: '219,39,119',  bg: 'linear-gradient(145deg,#FDF2F8 0%,#FCE7F3 100%)', border: 'rgba(219,39,119,0.18)' },
  { accent: '#D97706', glowRgb: '217,119,6',   bg: 'linear-gradient(145deg,#FFFBEB 0%,#FEF3C7 100%)', border: 'rgba(217,119,6,0.18)' },
] as const

function PriorityFlipCard({ priority, idx, theme, anyFlipped, onFlip }: PriorityFlipCardProps) {
  const [flipped, setFlipped] = React.useState(false)

  const flip = React.useCallback((next: boolean) => {
    setFlipped(next)
    onFlip(next)
  }, [onFlip])

  const n = String(idx + 1).padStart(2, '0')
  const ownerInitial = (priority.owner || '?').trim().charAt(0).toUpperCase()
  const palettes = theme === 'dark' ? FLIP_PALETTES_DARK : FLIP_PALETTES_LIGHT
  const pal = palettes[idx % palettes.length]

  const tiltDir = idx % 2 === 0 ? -2.5 : 2.5

  return (
    /* ── Entry animation wrapper ─────────────────────────────────── */
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.55, delay: Math.min(idx * 0.07, 0.35), ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: '1400px' }}
      className="relative select-none"
    >
      {/* ── Dim/scale overlay when another card is flipped ───────── */}
      <motion.div
        animate={{ opacity: anyFlipped ? 0.44 : 1, scale: anyFlipped ? 0.965 : 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 22 }}
      >
        {/* ── Flip container ───────────────────────────────────────── */}
        <motion.div
          onClick={() => !flipped && flip(true)}
          style={{ transformStyle: 'preserve-3d', cursor: flipped ? 'default' : 'pointer', minHeight: '210px', position: 'relative' }}
          animate={{
            rotateY: flipped ? 180 : 0,
            y: flipped ? -22 : 0,
            rotateZ: flipped ? tiltDir : 0,
            scale: flipped ? 1.045 : 1,
            filter: flipped
              ? `drop-shadow(0 24px 48px rgba(${pal.glowRgb},0.5)) drop-shadow(0 8px 16px rgba(0,0,0,0.3))`
              : 'drop-shadow(0 4px 12px rgba(0,0,0,0.18))',
          }}
          whileHover={!flipped ? {
            y: -8,
            scale: 1.025,
            filter: `drop-shadow(0 16px 32px rgba(${pal.glowRgb},0.4)) drop-shadow(0 4px 12px rgba(0,0,0,0.2))`,
          } : undefined}
          transition={{ type: 'spring', stiffness: 180, damping: 20, mass: 1 }}
          className="rounded-[28px] w-full"
        >

        {/* ══ FRONT FACE ══════════════════════════════════════════════ */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            background: pal.bg,
            border: `1px solid ${pal.border}`,
            borderRadius: '28px',
            minHeight: '210px',
          }}
          className="p-6 flex flex-col gap-3 relative overflow-hidden"
        >
          {/* Giant watermark rank */}
          <span
            aria-hidden
            style={{ color: `rgba(${pal.glowRgb},0.07)`, lineHeight: 1 }}
            className="absolute -right-1 -bottom-3 text-[96px] font-clash font-black select-none pointer-events-none"
          >
            {n}
          </span>

          {/* Top row: rank badge + tap hint */}
          <div className="flex items-start justify-between relative z-10">
            <div
              style={{ background: `rgba(${pal.glowRgb},0.14)`, border: `1px solid rgba(${pal.glowRgb},0.4)`, color: pal.accent }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-black tracking-[0.14em] uppercase"
            >
              <Star className="w-3 h-3" />
              P{n}
            </div>
            <span
              style={{ color: theme === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.25)' }}
              className="text-[9px] font-black uppercase tracking-[0.18em] mt-0.5"
            >
              Tap ↗
            </span>
          </div>

          {/* Title */}
          <h3
            style={{ color: theme === 'dark' ? '#F1F5F9' : '#1E293B' }}
            className="text-[15px] font-extrabold leading-snug font-clash flex-1 relative z-10"
          >
            {priority.title || 'Untitled priority'}
          </h3>

          {/* Footer row */}
          <div
            style={{ borderTop: `1px solid ${pal.border}`, color: theme === 'dark' ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.5)' }}
            className="pt-3 flex items-center justify-between gap-2 relative z-10"
          >
            <div className="flex items-center gap-2">
              <div
                style={{ background: `rgba(${pal.glowRgb},0.18)`, border: `1px solid rgba(${pal.glowRgb},0.4)`, color: pal.accent }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black shrink-0"
              >
                {priority.owner ? ownerInitial : <UserRound className="w-3.5 h-3.5" />}
              </div>
              <span
                className="text-xs font-semibold truncate max-w-[100px]"
                style={{ color: theme === 'dark' ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)' }}
              >
                {priority.owner || 'Unassigned'}
              </span>
            </div>
            {priority.dueDate ? (
              <div
                style={{ background: `rgba(${pal.glowRgb},0.1)`, border: `1px solid rgba(${pal.glowRgb},0.25)`, color: pal.accent }}
                className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold"
              >
                <CalendarDays className="w-3 h-3" />
                {priority.dueDate}
              </div>
            ) : null}
          </div>

          {/* Bottom ambient glow */}
          <div
            style={{ background: `radial-gradient(ellipse at bottom center, rgba(${pal.glowRgb},0.18) 0%, transparent 70%)` }}
            className="absolute bottom-0 left-0 right-0 h-20 pointer-events-none rounded-b-[28px]"
          />
        </div>

        {/* ══ BACK FACE ═══════════════════════════════════════════════ */}
        <div
          onClick={(e) => { e.stopPropagation(); flip(false) }}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            background: theme === 'dark'
              ? 'linear-gradient(145deg,#1e2444 0%,#111830 100%)'
              : 'linear-gradient(145deg,#FFFFFF 0%,#F4F7FF 100%)',
            border: `1px solid rgba(${pal.glowRgb},0.5)`,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1px rgba(${pal.glowRgb},0.18)`,
            borderRadius: '28px',
            position: 'absolute',
            inset: 0,
            cursor: 'pointer',
          }}
          className="p-5 flex flex-col gap-3 relative overflow-hidden"
        >
          {/* Top accent line */}
          <div
            style={{ background: `linear-gradient(90deg, transparent, ${pal.accent}, transparent)` }}
            className="absolute top-0 left-8 right-8 h-[2px] rounded-full pointer-events-none"
          />

          {/* Top glow */}
          <div
            style={{ background: `radial-gradient(ellipse at top center, rgba(${pal.glowRgb},0.22) 0%, transparent 65%)` }}
            className="absolute top-0 left-0 right-0 h-24 pointer-events-none rounded-t-[28px]"
          />

          {/* Header: label + X close */}
          <div className="flex items-center justify-between pt-1 relative z-10">
            <span
              style={{ color: pal.accent }}
              className="text-[9px] font-black uppercase tracking-[0.2em]"
            >
              Detail View
            </span>
            <motion.button
              whileHover={{ scale: 1.15 }}
              whileTap={{ scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 300, damping: 18 }}
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: `rgba(${pal.glowRgb},0.18)`, border: `1px solid rgba(${pal.glowRgb},0.45)`, color: pal.accent }}
            >
              <X className="w-3.5 h-3.5" />
            </motion.button>
          </div>

          {/* Title */}
          <h3
            style={{ color: theme === 'dark' ? '#E2E8F0' : '#1E293B' }}
            className="text-[14px] font-extrabold leading-snug font-clash relative z-10"
          >
            {priority.title || 'Untitled priority'}
          </h3>

          {/* Description */}
          <p
            style={{ color: theme === 'dark' ? 'rgba(255,255,255,0.56)' : 'rgba(0,0,0,0.56)' }}
            className="text-[11px] leading-relaxed flex-1 relative z-10 line-clamp-3"
          >
            {priority.description || 'No description provided.'}
          </p>

          {/* Footer */}
          <div
            style={{ borderTop: `1px solid rgba(${pal.glowRgb},0.22)` }}
            className="pt-2.5 flex items-center justify-between gap-2 mt-auto relative z-10"
          >
            <div className="flex items-center gap-1.5">
              <div
                style={{ background: `rgba(${pal.glowRgb},0.18)`, border: `1px solid rgba(${pal.glowRgb},0.4)`, color: pal.accent }}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0"
              >
                {priority.owner ? ownerInitial : <UserRound className="w-3 h-3" />}
              </div>
              <span
                className="text-[11px] font-semibold"
                style={{ color: theme === 'dark' ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.65)' }}
              >
                {priority.owner || 'Unassigned'}
              </span>
            </div>
            {priority.dueDate ? (
              <div
                style={{ background: `rgba(${pal.glowRgb},0.14)`, border: `1px solid rgba(${pal.glowRgb},0.32)`, color: pal.accent }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold"
              >
                <CalendarDays className="w-3 h-3" />
                {priority.dueDate}
              </div>
            ) : null}
          </div>
        </div>
        {/* ── end back face ── */}

        </motion.div>
      </motion.div>
    </motion.div>
  )
}
// ─────────────────────────────────────────────────────────────────────────────

export const ReportPreviewDashboard: React.FC = () => {
  return (
    <DashboardErrorBoundary>
      <ReportPreviewDashboardContent />
    </DashboardErrorBoundary>
  )
}
