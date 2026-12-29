import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Database,
  FileText,
  FolderArchive,
  HardDrive,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'
import {
  buildDoughnutSegments,
  buildMinimalStorageGroups,
  canAccessStorageOverview,
  fetchStorageUsageOverview,
  formatStorageBytes,
  formatStoragePercentage,
  saveStorageQuotaConfig,
  type DoughnutSegment,
  type MinimalStorageGroup,
  type StorageAnalyticsRange,
  type StorageUsageMetrics,
} from '@/services/storageUsageService'

const SEGMENT_COLORS: Record<DoughnutSegment['kind'], string> = {
  database: 'var(--accent)',
  tables: 'var(--accent)',
  overhead: '#5A789A',
  files: '#3B82A6',
  available: 'var(--divider)',
}

const GROUP_STYLE: Record<
  MinimalStorageGroup['key'],
  {
    dot: string
    barBg: string
    cardGradient: string
    cardBorder: string
    iconColor: string
  }
> = {
  database: {
    dot: '#5C7FA3',
    barBg: 'linear-gradient(90deg, #4B6E94 0%, #6D91B7 100%)',
    cardGradient: 'linear-gradient(180deg, rgba(92, 127, 163, 0.30) 0%, rgba(92, 127, 163, 0.05) 75%, transparent 100%)',
    cardBorder: 'rgba(92, 127, 163, 0.38)',
    iconColor: '#5C7FA3',
  },
  docs: {
    dot: '#D49A7A',
    barBg: 'linear-gradient(90deg, #C88B6A 0%, #E0AD90 100%)',
    cardGradient: 'linear-gradient(180deg, rgba(212, 154, 122, 0.28) 0%, rgba(212, 154, 122, 0.05) 75%, transparent 100%)',
    cardBorder: 'rgba(212, 154, 122, 0.36)',
    iconColor: '#C88B6A',
  },
  media: {
    dot: '#6AA898',
    barBg: 'linear-gradient(90deg, #589686 0%, #7BB8A8 100%)',
    cardGradient: 'linear-gradient(180deg, rgba(106, 168, 152, 0.28) 0%, rgba(106, 168, 152, 0.05) 75%, transparent 100%)',
    cardBorder: 'rgba(106, 168, 152, 0.36)',
    iconColor: '#589686',
  },
  available: {
    dot: '#B8C4D4',
    barBg: 'rgba(148, 163, 184, 0.28)',
    cardGradient: 'linear-gradient(180deg, rgba(148, 163, 184, 0.20) 0%, rgba(148, 163, 184, 0.04) 75%, transparent 100%)',
    cardBorder: 'rgba(148, 163, 184, 0.28)',
    iconColor: '#7B8492',
  },
}

const MB = 1024 * 1024

function formatMeasuredTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Just now'
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function groupIcon(key: MinimalStorageGroup['key']) {
  switch (key) {
    case 'database':
      return <Database className="w-4 h-4" />
    case 'docs':
      return <FileText className="w-4 h-4" />
    case 'media':
      return <FolderArchive className="w-4 h-4" />
    case 'available':
      return <HardDrive className="w-4 h-4" />
  }
}

interface DoughnutVisualProps {
  metrics: StorageUsageMetrics
  activeSegmentId: string | null
  onHoverSegment: (id: string | null) => void
  size?: number
}

export const StorageDoughnut = ({
  metrics,
  activeSegmentId,
  onHoverSegment,
  size = 48,
}: DoughnutVisualProps) => {
  const strokeWidth = Math.max(5, Math.round(size * 0.14))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const center = size / 2

  const segments = metrics.segments.length > 0 ? metrics.segments : buildDoughnutSegments(metrics)
  const hasCapacityCenter = metrics.usagePercentage !== null && metrics.totalCapacityBytes !== null
  const activeSegment = segments.find((s) => s.id === activeSegmentId) ?? null

  const gapPx = segments.length > 1 ? 2 : 0
  let cumulativeFraction = 0
  const arcs = segments.map((segment) => {
    const rawFraction = Math.max(0, segment.sharePercent / 100)
    const startFraction = cumulativeFraction
    cumulativeFraction += rawFraction

    const fullArcLen = rawFraction * circumference
    const visibleLen = segment.bytes > 0 ? Math.max(2.5, fullArcLen - gapPx) : 0
    const dashOffset = circumference * (1 - startFraction)

    return { segment, visibleLen, dashOffset }
  })

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        hasCapacityCenter
          ? `Storage usage: ${formatStoragePercentage(metrics.usagePercentage)}`
          : `Storage used: ${formatStorageBytes(metrics.totalUsedBytes)}`
      }
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--divider)"
          strokeWidth={strokeWidth}
        />
        {arcs.map(({ segment, visibleLen, dashOffset }) => {
          const isHighlighted = activeSegmentId === segment.id
          const isDimmed = activeSegmentId !== null && !isHighlighted
          return (
            <circle
              key={segment.id}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={SEGMENT_COLORS[segment.kind]}
              strokeWidth={isHighlighted ? strokeWidth + 1.5 : strokeWidth}
              strokeDasharray={`${visibleLen} ${circumference}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
              className="cursor-pointer transition-all duration-200 ease-out"
              style={{ opacity: isDimmed ? 0.35 : 1 }}
              onMouseEnter={() => onHoverSegment(segment.id)}
              onMouseLeave={() => onHoverSegment(null)}
            />
          )
        })}
      </svg>

      {size >= 90 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="text-base font-semibold tracking-tight text-text-primary tabular-nums leading-none">
            {activeSegment
              ? formatStorageBytes(activeSegment.bytes)
              : hasCapacityCenter
                ? formatStoragePercentage(metrics.usagePercentage)
                : formatStorageBytes(metrics.totalUsedBytes)}
          </span>
          <span className="mt-1 text-[10px] text-text-muted truncate max-w-[82px]">
            {activeSegment ? activeSegment.label : hasCapacityCenter ? 'Used' : 'Measured'}
          </span>
        </div>
      )}
    </div>
  )
}

export interface StorageUsagePanelProps {
  role: string | null | undefined
  metrics: StorageUsageMetrics | null
  loading: boolean
  refreshing: boolean
  errorReason: string | null
  range?: StorageAnalyticsRange
  onRangeChange?: (nextRange: StorageAnalyticsRange) => void
  onRefresh: () => void
  onSaveQuota?: (params: {
    dbCapacityBytes: number | null
    fileCapacityBytes: number | null
    planName: string | null
  }) => Promise<{ ok: true } | { ok: false; error: string }>
}

export const StorageUsagePanel = ({
  role,
  metrics,
  loading,
  refreshing,
  errorReason,
  onRefresh,
  onSaveQuota,
}: StorageUsagePanelProps) => {
  const [activeKey, setActiveKey] = useState<MinimalStorageGroup['key'] | null>(null)
  const [showQuotaConfig, setShowQuotaConfig] = useState(false)
  const [showDbTables, setShowDbTables] = useState(false)
  const [dbQuotaMb, setDbQuotaMb] = useState('')
  const [fileQuotaMb, setFileQuotaMb] = useState('')
  const [planNameInput, setPlanNameInput] = useState('')
  const [savingQuota, setSavingQuota] = useState(false)
  const [quotaError, setQuotaError] = useState<string | null>(null)

  const isAuthorized = canAccessStorageOverview(role)
  const isSuperAdmin = role === 'super_admin'

  const minimal = useMemo(
    () => (metrics ? buildMinimalStorageGroups(metrics) : null),
    [metrics],
  )

  if (!isAuthorized) {
    return null
  }

  // Build non-crowded cumulative percentage ticks below the horizontal bar (0% ... 100%)
  const barTicks: number[] = [0]
  if (minimal && minimal.barSegments.length > 0) {
    let running = 0
    for (let i = 0; i < minimal.barSegments.length - 1; i++) {
      running += minimal.barSegments[i].sharePercent
      const rounded = Math.round(running)
      const prev = barTicks[barTicks.length - 1]
      if (rounded - prev >= 10 && 100 - rounded >= 10) {
        barTicks.push(rounded)
      }
    }
  }
  barTicks.push(100)

  const activeGroup = minimal?.groups.find((g) => g.key === activeKey) ?? null
  const heroPrimaryValue = loading && !metrics
    ? '—'
    : metrics?.usagePercentage !== null && metrics
      ? formatStoragePercentage(metrics.usagePercentage)
      : metrics
        ? formatStorageBytes(metrics.totalUsedBytes)
        : 'Unavailable'

  const heroSubtitle = loading && !metrics
    ? 'Measuring database storage...'
    : errorReason && !metrics
      ? errorReason
      : activeGroup
        ? `${activeGroup.label} · ${formatStorageBytes(activeGroup.bytes)} (${activeGroup.meta})`
        : metrics?.totalCapacityBytes !== null && metrics
          ? `${formatStorageBytes(metrics.totalUsedBytes)} of ${formatStorageBytes(metrics.totalCapacityBytes)} · ${formatStorageBytes(metrics.availableBytes)} free`
          : metrics
            ? `${formatStorageBytes(metrics.databaseBytes)} DB · ${formatStorageBytes(metrics.fileBytes)} Files`
            : ''

  return (
    <section className="h-full" aria-labelledby="database-storage-title">
      <GlassCard variant="elevated" className="h-full p-4 sm:p-6 space-y-5">
        {/* 1. Top Minimal Summary Card (Hero Left + 4-Dot Legend Right) */}
        <div className="rounded-2xl bg-surface-secondary/45 border border-border p-4 sm:p-5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            {/* Left Metric Stack */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  id="database-storage-title"
                  className="text-xs font-medium tracking-wide text-text-secondary"
                >
                  Database Storage
                </span>
                {metrics?.planName && (
                  <span className="text-[10px] text-text-muted px-1.5 py-0.5 rounded-md bg-surface border border-border">
                    {metrics.planName}
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-4xl sm:text-[42px] font-semibold tracking-tight text-text-primary leading-none tabular-nums">
                {heroPrimaryValue}
              </p>

              <p className="mt-2.5 text-xs sm:text-sm text-text-secondary truncate">
                {heroSubtitle}
              </p>
            </div>

            {/* Right Clean Dot Legend + Subtle Controls */}
            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              <div className="flex items-center gap-1.5 self-start sm:self-end">
                {metrics && (
                  <span className="text-[11px] text-text-muted tabular-nums mr-1">
                    {formatMeasuredTime(metrics.measuredAt)}
                  </span>
                )}
                {isSuperAdmin && onSaveQuota && (
                  <button
                    type="button"
                    onClick={() => {
                      setDbQuotaMb(metrics?.dbCapacityBytes ? String(Math.round(metrics.dbCapacityBytes / MB)) : '')
                      setFileQuotaMb(metrics?.fileCapacityBytes ? String(Math.round(metrics.fileCapacityBytes / MB)) : '')
                      setPlanNameInput(metrics?.planName ?? '')
                      setQuotaError(null)
                      setShowQuotaConfig((prev) => !prev)
                    }}
                    title="Configure storage quota limits"
                    aria-label="Set Quota"
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors',
                      showQuotaConfig
                        ? 'bg-surface text-text-primary border-accent/50'
                        : 'bg-surface/70 hover:bg-surface text-text-secondary hover:text-text-primary border-border',
                    )}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Set Quota</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading || refreshing}
                  aria-label={errorReason && !metrics ? 'Retry' : 'Refresh'}
                  title="Refresh storage telemetry"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-surface/70 hover:bg-surface text-text-secondary hover:text-text-primary border border-border transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
                </button>
              </div>

              {minimal && (
                <div className="grid grid-cols-2 sm:grid-cols-1 gap-x-6 gap-y-1.5 min-w-[160px]">
                  {minimal.groups.map((grp) => (
                    <button
                      key={grp.key}
                      type="button"
                      onMouseEnter={() => setActiveKey(grp.key)}
                      onMouseLeave={() => setActiveKey(null)}
                      onClick={() =>
                        grp.key === 'database' &&
                        isSuperAdmin &&
                        metrics &&
                        metrics.tables.length > 0 &&
                        setShowDbTables((prev) => !prev)
                      }
                      className={cn(
                        'flex items-center justify-between gap-4 text-left text-xs transition-opacity',
                        activeKey && activeKey !== grp.key ? 'opacity-45' : 'opacity-100',
                      )}
                    >
                      <span className="inline-flex items-center gap-2 text-text-secondary">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ background: GROUP_STYLE[grp.key].dot }}
                        />
                        <span>{grp.label}</span>
                      </span>
                      <span className="text-[11px] font-medium text-text-primary tabular-nums">
                        {formatStorageBytes(grp.bytes)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Optional Super Admin Quota Bar */}
        {isSuperAdmin && showQuotaConfig && onSaveQuota && (
          <div className="rounded-2xl bg-surface-secondary/60 border border-border p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-text-primary">
                Supabase Plan Limits
              </span>
              <button
                type="button"
                onClick={() => setShowQuotaConfig(false)}
                aria-label="Close quota settings"
                className="p-1 rounded-lg text-text-muted hover:text-text-primary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPlanNameInput('Supabase Free')
                  setDbQuotaMb('500')
                  setFileQuotaMb('1024')
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] bg-surface border border-border text-text-primary hover:bg-hover"
              >
                Free Plan (500 MB DB · 1 GB Files)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlanNameInput('Supabase Pro')
                  setDbQuotaMb('8192')
                  setFileQuotaMb('102400')
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] bg-surface border border-border text-text-primary hover:bg-hover"
              >
                Pro Base (8 GB DB · 100 GB Files)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] text-text-muted mb-1">Database Limit (MB)</label>
                <input
                  type="number"
                  min={1}
                  value={dbQuotaMb}
                  onChange={(e) => setDbQuotaMb(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-1.5 rounded-xl bg-surface border border-border text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">File Limit (MB)</label>
                <input
                  type="number"
                  min={1}
                  value={fileQuotaMb}
                  onChange={(e) => setFileQuotaMb(e.target.value)}
                  placeholder="e.g. 1024"
                  className="w-full px-3 py-1.5 rounded-xl bg-surface border border-border text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">Plan Label</label>
                <input
                  type="text"
                  value={planNameInput}
                  onChange={(e) => setPlanNameInput(e.target.value)}
                  placeholder="Supabase Free"
                  className="w-full px-3 py-1.5 rounded-xl bg-surface border border-border text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <button
                type="button"
                disabled={savingQuota}
                onClick={async () => {
                  setQuotaError(null)
                  const dbNum = dbQuotaMb.trim() ? Number(dbQuotaMb) : null
                  const fileNum = fileQuotaMb.trim() ? Number(fileQuotaMb) : null
                  if (
                    (dbNum !== null && (!Number.isFinite(dbNum) || dbNum <= 0)) ||
                    (fileNum !== null && (!Number.isFinite(fileNum) || fileNum <= 0))
                  ) {
                    setQuotaError('Enter valid positive MB limits.')
                    return
                  }
                  setSavingQuota(true)
                  const res = await onSaveQuota({
                    dbCapacityBytes: dbNum ? Math.round(dbNum * MB) : null,
                    fileCapacityBytes: fileNum ? Math.round(fileNum * MB) : null,
                    planName: planNameInput.trim() || null,
                  })
                  setSavingQuota(false)
                  if (!res.ok) {
                    setQuotaError(res.error)
                  } else {
                    setShowQuotaConfig(false)
                  }
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-medium bg-accent text-accent-fg hover:bg-accent-hover transition-colors disabled:opacity-50"
              >
                {savingQuota ? 'Saving...' : 'Save Quota'}
              </button>
            </div>
            {quotaError && <p className="text-[11px] text-red-500">{quotaError}</p>}
          </div>
        )}

        {/* Unavailable Notice */}
        {!loading && errorReason && !metrics && (
          <div className="rounded-2xl border border-border bg-surface-secondary/50 px-4 py-3 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-xs text-text-secondary">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              {errorReason}
            </span>
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1 rounded-lg text-xs font-medium bg-surface border border-border text-text-primary hover:bg-hover shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Placeholder */}
        {loading && !metrics && (
          <div className="space-y-4 animate-pulse">
            <div className="h-4 w-full rounded-full bg-surface-secondary" />
            <div className="h-40 w-full rounded-2xl bg-surface-secondary/60" />
          </div>
        )}

        {metrics && minimal && (
          <>
            {/* 2. Segmented Horizontal Storage Bar + Percentage Scale */}
            <div>
              <div
                className="h-4 w-full rounded-full bg-divider overflow-hidden flex"
                role="img"
                aria-label={`Segmented storage bar totaling ${formatStorageBytes(minimal.barTotalBytes)}`}
              >
                {minimal.barSegments.length === 0 ? (
                  <div className="h-full w-full bg-surface-secondary" />
                ) : (
                  minimal.barSegments.map((seg) => {
                    const isHighlighted = activeKey === seg.key
                    const isDimmed = activeKey !== null && !isHighlighted
                    return (
                      <div
                        key={seg.key}
                        title={`${seg.label}: ${formatStorageBytes(seg.bytes)} (${formatStoragePercentage(seg.sharePercent)})`}
                        onMouseEnter={() => setActiveKey(seg.key)}
                        onMouseLeave={() => setActiveKey(null)}
                        className={cn(
                          'h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full',
                          isDimmed ? 'opacity-35' : 'opacity-100',
                          isHighlighted && 'brightness-110',
                        )}
                        style={{
                          width: `${seg.sharePercent}%`,
                          minWidth: '4px',
                          background: GROUP_STYLE[seg.key].barBg,
                        }}
                      />
                    )
                  })
                )}
              </div>

              {/* Clean Percentage Axis Ticks */}
              <div className="relative mt-2 h-4 text-[11px] text-text-muted tabular-nums select-none">
                {barTicks.map((tick) => (
                  <span
                    key={tick}
                    className="absolute top-0"
                    style={{
                      left: `${tick}%`,
                      transform:
                        tick === 0
                          ? 'translateX(0%)'
                          : tick === 100
                            ? 'translateX(-100%)'
                            : 'translateX(-50%)',
                    }}
                  >
                    {tick}%
                  </span>
                ))}
              </div>
            </div>

            {/* 3. Signature Folder-Tab Visual with 4 Fanned Overlapping Soft-Gradient Cards */}
            <div className="pt-2">
              {/* Top-left folder tab ear */}
              <div className="w-40 sm:w-52 h-5 rounded-t-2xl border border-b-0 border-border bg-surface-secondary/35 ml-0.5 relative z-10 translate-y-[1px]" />

              {/* Folder Body */}
              <div className="rounded-2xl rounded-tl-none border border-border bg-surface-secondary/35 px-4 pt-6 pb-0 sm:px-6 sm:pt-7 overflow-hidden">
                <div className="grid grid-cols-2 sm:flex sm:items-end gap-3 sm:gap-0">
                  {minimal.groups.map((grp, index) => {
                    const style = GROUP_STYLE[grp.key]
                    const isHighlighted = activeKey === grp.key
                    const isDimmed = activeKey !== null && !isHighlighted
                    const heightClass =
                      index === 0
                        ? 'sm:h-[158px]'
                        : index === 1
                          ? 'sm:h-[146px]'
                          : index === 2
                            ? 'sm:h-[136px]'
                            : 'sm:h-[126px]'
                    const zClass =
                      index === 0
                        ? 'sm:z-40'
                        : index === 1
                          ? 'sm:z-30'
                          : index === 2
                            ? 'sm:z-20'
                            : 'sm:z-10'

                    return (
                      <div
                        key={grp.key}
                        onMouseEnter={() => setActiveKey(grp.key)}
                        onMouseLeave={() => setActiveKey(null)}
                        onClick={() =>
                          grp.key === 'database' &&
                          isSuperAdmin &&
                          metrics.tables.length > 0 &&
                          setShowDbTables((prev) => !prev)
                        }
                        className={cn(
                          'relative flex-1 rounded-t-2xl border border-b-0 p-3.5 sm:p-4 backdrop-blur-sm transition-all duration-300',
                          index > 0 && 'sm:-ml-4',
                          heightClass,
                          zClass,
                          isHighlighted && 'sm:-translate-y-2',
                          isDimmed ? 'opacity-50' : 'opacity-100',
                          grp.key === 'database' && isSuperAdmin && metrics.tables.length > 0 && 'cursor-pointer',
                        )}
                        style={{
                          background: style.cardGradient,
                          borderColor: style.cardBorder,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div
                            className="w-8 h-8 rounded-xl bg-surface/85 border border-border flex items-center justify-center shrink-0 shadow-xs"
                            style={{ color: style.iconColor }}
                          >
                            {groupIcon(grp.key)}
                          </div>
                          <div className="min-w-0 flex-1 text-right">
                            <p className="text-[11px] font-medium text-text-secondary truncate">
                              {grp.label}
                            </p>
                            <p className="text-xs text-text-muted truncate tabular-nums">
                              {grp.meta}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 sm:mt-5">
                          <p className="text-base sm:text-lg font-semibold tracking-tight text-text-primary tabular-nums leading-tight">
                            {formatStorageBytes(grp.bytes)}
                          </p>
                          {grp.bytes !== null && grp.includeInBar && (
                            <p className="mt-0.5 text-[11px] text-text-muted tabular-nums">
                              {formatStoragePercentage(grp.sharePercent)}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Optional Super Admin Database Tables Peek (toggled only when clicking Database) */}
            {isSuperAdmin && showDbTables && metrics.tables.length > 0 && (
              <div className="rounded-2xl border border-border bg-surface-secondary/40 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-text-primary">
                    Top Database Tables
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDbTables(false)}
                    className="text-[11px] text-text-muted hover:text-text-primary"
                  >
                    Hide
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {metrics.tables.slice(0, 6).map((t) => (
                    <div
                      key={t.name}
                      className="rounded-xl bg-surface border border-border px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono text-[11px] text-text-primary truncate">
                        {t.name}
                      </span>
                      <span className="text-text-secondary tabular-nums shrink-0">
                        {formatStorageBytes(t.totalBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {errorReason && (
              <p className="text-[11px] text-amber-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Refresh failed ({errorReason}). Showing cached measurement.</span>
              </p>
            )}
          </>
        )}
      </GlassCard>
    </section>
  )
}

export const StorageUsageOverview = () => {
  const { role } = useAppStore()
  const isAuthorized = canAccessStorageOverview(role)

  const [range] = useState<StorageAnalyticsRange>('30d')
  const [metrics, setMetrics] = useState<StorageUsageMetrics | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [errorReason, setErrorReason] = useState<string | null>(null)

  const loadStorage = useCallback(
    async (force = false) => {
      if (!canAccessStorageOverview(role)) return

      if (force) {
        setRefreshing(true)
      } else if (!metrics) {
        setLoading(true)
      }
      setErrorReason(null)

      const result = await fetchStorageUsageOverview(role, { force, range })

      if (result.status === 'ok') {
        setMetrics(result.data)
        setErrorReason(null)
      } else if (result.status === 'unavailable') {
        setErrorReason(result.reason)
      }

      setLoading(false)
      setRefreshing(false)
    },
    [role, metrics, range],
  )

  useEffect(() => {
    if (!isAuthorized) return
    let cancelled = false

    const run = async () => {
      const result = await fetchStorageUsageOverview(role, { range })
      if (cancelled) return
      if (result.status === 'ok') {
        setMetrics(result.data)
        setErrorReason(null)
      } else if (result.status === 'unavailable') {
        setErrorReason(result.reason)
      }
      setLoading(false)
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [isAuthorized, role, range])

  const handleSaveQuota = useCallback(
    async (params: {
      dbCapacityBytes: number | null
      fileCapacityBytes: number | null
      planName: string | null
    }) => {
      const res = await saveStorageQuotaConfig({ role, ...params })
      if (res.ok) {
        await loadStorage(true)
      }
      return res
    },
    [role, loadStorage],
  )

  return (
    <StorageUsagePanel
      role={role}
      metrics={metrics}
      loading={loading}
      refreshing={refreshing}
      errorReason={errorReason}
      onRefresh={() => void loadStorage(true)}
      onSaveQuota={role === 'super_admin' ? handleSaveQuota : undefined}
    />
  )
}
