import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderToString } from 'react-dom/server'
import {
  buildMinimalStorageGroups,
  buildStorageDistribution,
  canAccessStorageOverview,
  clearStorageUsageCache,
  computeStorageMetrics,
  fetchStorageUsageOverview,
  formatStorageBytes,
  formatStoragePercentage,
  normalizeRawPayload,
  saveStorageQuotaConfig,
} from '@/services/storageUsageService'
import { StorageDoughnut, StorageUsagePanel } from '../StorageUsageOverview'

const mockRpc = vi.fn()
const mockGetSession = vi.fn()

vi.mock('@/lib/supabase', () => ({
  SUPABASE_URL: 'https://example.supabase.co',
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    auth: {
      getSession: () => mockGetSession(),
    },
  },
}))

const SAMPLE_SUPER_ADMIN_PAYLOAD = {
  scope: 'super_admin',
  measuredAt: '2026-12-29T14:30:00.000Z',
  databaseBytes: 100 * 1024 * 1024, // 100 MB
  publicTablesBytes: 70 * 1024 * 1024,
  indexBytes: 18 * 1024 * 1024,
  systemOverheadBytes: 30 * 1024 * 1024,
  tableCount: 14,
  recordCount: 12450,
  fileBytes: 50 * 1024 * 1024, // 50 MB
  fileCount: 42,
  bucketCount: 2,
  totalUsedBytes: 150 * 1024 * 1024,
  dbCapacityBytes: 500 * 1024 * 1024, // 500 MB
  fileCapacityBytes: 1024 * 1024 * 1024, // 1 GB
  categories: [
    { key: 'images', label: 'Images', sizeBytes: 20 * 1024 * 1024, fileCount: 15 },
    { key: 'documents', label: 'Documents', sizeBytes: 10 * 1024 * 1024, fileCount: 8 },
    { key: 'pdfs', label: 'PDFs', sizeBytes: 15 * 1024 * 1024, fileCount: 12 },
    { key: 'spreadsheets', label: 'Spreadsheets', sizeBytes: 5 * 1024 * 1024, fileCount: 7 },
    { key: 'videos', label: 'Videos', sizeBytes: 0, fileCount: 0 },
    { key: 'other', label: 'Other Files', sizeBytes: 0, fileCount: 0 },
  ],
  tables: [
    { name: 'weekly_reports', totalBytes: 32 * 1024 * 1024, tableBytes: 24 * 1024 * 1024, indexBytes: 8 * 1024 * 1024, rowCount: 4200 },
  ],
  buckets: [
    { id: 'reports', name: 'qa-reports', public: false, fileCount: 30, sizeBytes: 40 * 1024 * 1024 },
    { id: 'avatars', name: 'avatars', public: true, fileCount: 12, sizeBytes: 10 * 1024 * 1024 },
  ],
  snapshots: [
    { recordedAt: '2026-12-20T10:00:00.000Z', databaseBytes: 90 * 1024 * 1024, fileBytes: 40 * 1024 * 1024, totalUsedBytes: 130 * 1024 * 1024, fileCount: 36 },
    { recordedAt: '2026-12-29T14:30:00.000Z', databaseBytes: 100 * 1024 * 1024, fileBytes: 50 * 1024 * 1024, totalUsedBytes: 150 * 1024 * 1024, fileCount: 42 },
  ],
}

describe('storageUsageService analytics calculations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearStorageUsageCache()
    mockGetSession.mockResolvedValue({ data: { session: null } })
  })

  it('enforces RBAC checks strictly for admin and super_admin', () => {
    expect(canAccessStorageOverview('super_admin')).toBe(true)
    expect(canAccessStorageOverview('admin')).toBe(true)
    expect(canAccessStorageOverview('qa_engineer')).toBe(false)
    expect(canAccessStorageOverview('free')).toBe(false)
    expect(canAccessStorageOverview(null)).toBe(false)
  })

  it('formats byte sizes cleanly and handles missing capacities honestly', () => {
    expect(formatStorageBytes(0)).toBe('0 B')
    expect(formatStorageBytes(512)).toBe('512 B')
    expect(formatStorageBytes(1024 * 1024)).toBe('1 MB')
    expect(formatStorageBytes(2.5 * 1024 * 1024 * 1024)).toBe('2.5 GB')
    expect(formatStorageBytes(null)).toBe('Unavailable')
    expect(formatStoragePercentage(68)).toBe('68%')
    expect(formatStoragePercentage(null)).toBe('—')
  })

  it('reconciles storage distribution categories mathematically without creating zero-byte bar segments', () => {
    const metrics = computeStorageMetrics(normalizeRawPayload(SAMPLE_SUPER_ADMIN_PAYLOAD, 'super_admin')!)
    const allDist = buildStorageDistribution(metrics, 'all')

    expect(allDist.totalBytes).toBe(metrics.totalUsedBytes)
    const categorySum = allDist.allCategories.reduce((acc, c) => acc + c.sizeBytes, 0)
    expect(categorySum).toBe(metrics.totalUsedBytes)

    // Zero-byte categories (videos, other) appear in allCategories as 0 B but are excluded from barSegments
    expect(allDist.allCategories.some((c) => c.key === 'videos' && c.sizeBytes === 0)).toBe(true)
    expect(allDist.barSegments.some((c) => c.sizeBytes === 0)).toBe(false)
    expect(allDist.barSegments).toHaveLength(5) // database + images + documents + pdfs + spreadsheets

    const fileTypeDist = buildStorageDistribution(metrics, 'file_types')
    expect(fileTypeDist.totalBytes).toBe(metrics.fileBytes)
    expect(fileTypeDist.barSegments.reduce((acc, s) => acc + s.sizeBytes, 0)).toBe(metrics.fileBytes)

    const bucketDist = buildStorageDistribution(metrics, 'buckets')
    expect(bucketDist.totalBytes).toBe(metrics.fileBytes)
    expect(bucketDist.barSegments).toHaveLength(2)
  })

  it('computes capacity metrics cleanly across full, db_only, and unavailable modes without conflating limits', () => {
    const full = computeStorageMetrics(normalizeRawPayload(SAMPLE_SUPER_ADMIN_PAYLOAD, 'super_admin')!)
    expect(full.capacityMode).toBe('full')
    expect(full.totalCapacityBytes).toBe(1524 * 1024 * 1024)
    expect(full.availableBytes).toBe(1524 * 1024 * 1024 - 150 * 1024 * 1024)

    const dbOnly = computeStorageMetrics(
      normalizeRawPayload(
        {
          ...SAMPLE_SUPER_ADMIN_PAYLOAD,
          dbCapacityBytes: 500 * 1024 * 1024,
          dbAvailableBytes: 400 * 1024 * 1024,
          fileCapacityBytes: null,
        },
        'super_admin',
      )!,
    )
    expect(dbOnly.capacityMode).toBe('db_only')
    expect(dbOnly.capacityScopeLabel).toBe('DB Disk')
    expect(dbOnly.totalCapacityBytes).toBe(500 * 1024 * 1024)
    expect(dbOnly.availableBytes).toBe(400 * 1024 * 1024)

    const unavailable = computeStorageMetrics(
      normalizeRawPayload(
        {
          ...SAMPLE_SUPER_ADMIN_PAYLOAD,
          dbCapacityBytes: null,
          fileCapacityBytes: null,
        },
        'super_admin',
      )!,
    )
    expect(unavailable.capacityMode).toBe('unavailable')
    expect(unavailable.totalCapacityBytes).toBeNull()
    expect(unavailable.availableBytes).toBeNull()
    expect(unavailable.usagePercentage).toBeNull()
  })

  it('caches per timeframe, honors manual refresh, and strips privileged fields for standard admins', async () => {
    const denied = await fetchStorageUsageOverview('qa_engineer')
    expect(denied).toEqual({ status: 'forbidden' })
    expect(mockRpc).not.toHaveBeenCalled()

    mockRpc.mockResolvedValue({ data: SAMPLE_SUPER_ADMIN_PAYLOAD, error: null })
    const res1 = await fetchStorageUsageOverview('admin', { range: '30d' })
    expect(res1.status).toBe('ok')
    if (res1.status === 'ok') {
      expect(res1.cached).toBe(false)
      expect(res1.data.scope).toBe('admin')
      expect(res1.data.tables).toEqual([])
      expect(res1.data.buckets).toEqual([])
      expect(res1.data.publicTablesBytes).toBeNull()
      expect(res1.data.fileCategories).toHaveLength(6)
    }

    const res2 = await fetchStorageUsageOverview('admin', { range: '30d' })
    expect(res2.status).toBe('ok')
    if (res2.status === 'ok') expect(res2.cached).toBe(true)
    expect(mockRpc).toHaveBeenCalledTimes(1)

    await fetchStorageUsageOverview('admin', { range: '7d' })
    expect(mockRpc).toHaveBeenCalledTimes(2)
    expect(mockRpc).toHaveBeenLastCalledWith('get_database_storage_analytics')

    await fetchStorageUsageOverview('admin', { range: '7d', force: true })
    expect(mockRpc).toHaveBeenCalledTimes(3)
    expect(mockRpc).toHaveBeenLastCalledWith('get_database_storage_analytics')

    const deniedSave = await saveStorageQuotaConfig({
      role: 'admin',
      dbCapacityBytes: 500 * 1024 * 1024,
      fileCapacityBytes: 1024 * 1024 * 1024,
    })
    expect(deniedSave.ok).toBe(false)

    mockRpc.mockResolvedValueOnce({ data: {}, error: null })
    const allowedSave = await saveStorageQuotaConfig({
      role: 'super_admin',
      dbCapacityBytes: 500 * 1024 * 1024,
      fileCapacityBytes: 1024 * 1024 * 1024,
      planName: 'Supabase Free',
    })
    expect(allowedSave).toEqual({ ok: true })
    expect(mockRpc).toHaveBeenLastCalledWith('set_storage_quota_config', {
      p_db_capacity_bytes: 500 * 1024 * 1024,
      p_file_capacity_bytes: 1024 * 1024 * 1024,
      p_plan_name: 'Supabase Free',
    })
  })
})

describe('Database Storage Analytics UI rendering', () => {
  it('reconciles minimal storage groups accurately without artificial segments', () => {
    const withQuota = computeStorageMetrics(normalizeRawPayload(SAMPLE_SUPER_ADMIN_PAYLOAD, 'super_admin')!)
    const minimalWithQuota = buildMinimalStorageGroups(withQuota)
    expect(minimalWithQuota.groups).toHaveLength(4)
    expect(minimalWithQuota.barSegments.map((s) => s.key)).toEqual(['database', 'docs', 'media', 'available'])
    const groupSum = minimalWithQuota.barSegments.reduce((acc, g) => acc + (g.bytes ?? 0), 0)
    expect(groupSum).toBe(withQuota.totalCapacityBytes)

    const noQuota = computeStorageMetrics(
      normalizeRawPayload(
        {
          ...SAMPLE_SUPER_ADMIN_PAYLOAD,
          dbCapacityBytes: null,
          fileCapacityBytes: null,
        },
        'admin',
      )!,
    )
    const minimalNoQuota = buildMinimalStorageGroups(noQuota)
    expect(minimalNoQuota.barSegments.map((s) => s.key)).toEqual(['database', 'docs', 'media'])
    expect(minimalNoQuota.groups[3].bytes).toBeNull()
    expect(minimalNoQuota.barTotalBytes).toBe(noQuota.totalUsedBytes)
  })

  it('renders nothing for non-admin roles', () => {
    const deniedHtml = renderToString(
      <StorageUsagePanel
        role="qa_engineer"
        metrics={null}
        loading={false}
        refreshing={false}
        errorReason={null}
        range="30d"
        onRangeChange={() => {}}
        onRefresh={() => {}}
      />,
    )
    expect(deniedHtml).toBe('')
  })

  it('renders Database Storage Analytics sections cleanly for admin and super_admin', () => {
    const adminMetrics = computeStorageMetrics(
      normalizeRawPayload(
        {
          ...SAMPLE_SUPER_ADMIN_PAYLOAD,
          scope: 'admin',
          dbCapacityBytes: null,
          fileCapacityBytes: null,
          snapshots: [SAMPLE_SUPER_ADMIN_PAYLOAD.snapshots[0]],
        },
        'admin',
      )!,
    )

    const adminHtml = renderToString(
      <StorageUsagePanel
        role="admin"
        metrics={adminMetrics}
        loading={false}
        refreshing={false}
        errorReason={null}
        onRefresh={() => {}}
      />,
    )

    expect(adminHtml).toContain('Database Storage')
    expect(adminHtml).toContain('150 MB')
    expect(adminHtml).toContain('Database')
    expect(adminHtml).toContain('Docs &amp; PDFs')
    expect(adminHtml).toContain('Media &amp; Files')
    expect(adminHtml).toContain('Available')
    expect(adminHtml).toContain('0%')
    expect(adminHtml).toContain('100%')
    expect(adminHtml).not.toContain('Set Quota')

    const superMetrics = computeStorageMetrics(normalizeRawPayload(SAMPLE_SUPER_ADMIN_PAYLOAD, 'super_admin')!)
    const superHtml = renderToString(
      <StorageUsagePanel
        role="super_admin"
        metrics={superMetrics}
        loading={false}
        refreshing={false}
        errorReason={null}
        onRefresh={() => {}}
        onSaveQuota={async () => ({ ok: true })}
      />,
    )

    expect(superHtml).toContain('Database Storage')
    expect(superHtml).toContain('Set Quota')
    expect(superHtml).toContain('10%')
    expect(superHtml).toContain('14 tables')
  })

  it('renders StorageDoughnut SVG cleanly', () => {
    const metrics = computeStorageMetrics(normalizeRawPayload(SAMPLE_SUPER_ADMIN_PAYLOAD, 'super_admin')!)
    const svg = renderToString(
      <StorageDoughnut metrics={metrics} activeSegmentId={null} onHoverSegment={() => {}} size={120} />,
    )
    expect(svg).toContain('<circle')
    expect(svg).toContain('Used')
  })
})
