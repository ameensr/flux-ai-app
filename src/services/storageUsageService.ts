import { SUPABASE_URL, supabase } from '@/lib/supabase'
import type { Role } from '@/lib/rbac'

export type StorageScope = 'admin' | 'super_admin'
export type StorageAnalyticsRange = '7d' | '30d' | '12m'
export type DistributionViewMode = 'all' | 'file_types' | 'buckets'

export type StorageCategoryKey =
  | 'database'
  | 'images'
  | 'documents'
  | 'pdfs'
  | 'spreadsheets'
  | 'videos'
  | 'other'

export interface StorageBucketUsage {
  id: string
  name: string
  public: boolean
  fileCount: number
  sizeBytes: number
}

export interface StorageTableUsage {
  name: string
  totalBytes: number
  tableBytes: number
  indexBytes: number
  rowCount: number
}

export interface StorageSnapshotPoint {
  recordedAt: string
  databaseBytes: number
  fileBytes: number
  totalUsedBytes: number
  fileCount: number
}

export interface RawFileCategory {
  key: 'images' | 'documents' | 'pdfs' | 'spreadsheets' | 'videos' | 'other'
  label: string
  sizeBytes: number
  fileCount: number
}

export interface StorageCategorySummary {
  key: string
  label: string
  sizeBytes: number
  count: number
  countLabel: string
  sharePercent: number
  color: string
  clickable: boolean
}

export interface StorageUsageRaw {
  scope: StorageScope
  measuredAt: string
  databaseBytes: number
  publicTablesBytes: number | null
  indexBytes: number | null
  systemOverheadBytes: number | null
  tableCount: number | null
  recordCount: number | null
  fileBytes: number
  fileCount: number
  bucketCount: number
  totalUsedBytes?: number
  dbCapacityBytes: number | null
  dbAvailableBytes?: number | null
  fileCapacityBytes: number | null
  planName?: string | null
  categories: RawFileCategory[]
  tables: StorageTableUsage[]
  buckets: StorageBucketUsage[]
  snapshots: StorageSnapshotPoint[]
}

export interface DoughnutSegment {
  id: string
  label: string
  bytes: number
  sharePercent: number
  kind: 'database' | 'tables' | 'overhead' | 'files' | 'available'
}

export type CapacityMode = 'full' | 'db_only' | 'file_only' | 'unavailable'

export interface StorageUsageMetrics {
  scope: StorageScope
  measuredAt: string
  databaseBytes: number
  publicTablesBytes: number | null
  indexBytes: number | null
  systemOverheadBytes: number | null
  tableCount: number | null
  recordCount: number | null
  fileBytes: number
  fileCount: number
  bucketCount: number
  totalUsedBytes: number
  dbCapacityBytes: number | null
  fileCapacityBytes: number | null
  dbAvailableBytes: number | null
  fileAvailableBytes: number | null
  dbUsagePercentage: number | null
  fileUsagePercentage: number | null
  totalCapacityBytes: number | null
  availableBytes: number | null
  usagePercentage: number | null
  capacityMode: CapacityMode
  capacityScopeLabel: string | null
  planName: string | null
  fileCategories: RawFileCategory[]
  tables: StorageTableUsage[]
  buckets: StorageBucketUsage[]
  snapshots: StorageSnapshotPoint[]
  segments: DoughnutSegment[]
}

export type StorageUsageLoadResult =
  | { status: 'ok'; data: StorageUsageMetrics; cached: boolean }
  | { status: 'forbidden' }
  | { status: 'unavailable'; reason: string }

const CACHE_TTL_MS = 60_000

const DEFAULT_FILE_CATEGORIES: Array<{ key: RawFileCategory['key']; label: string }> = [
  { key: 'images', label: 'Images' },
  { key: 'documents', label: 'Documents' },
  { key: 'pdfs', label: 'PDFs' },
  { key: 'spreadsheets', label: 'Spreadsheets' },
  { key: 'videos', label: 'Videos' },
  { key: 'other', label: 'Other Files' },
]

export const CATEGORY_COLORS: Record<string, string> = {
  database: 'var(--accent)',
  images: '#3B82A6',
  documents: '#5C7FA3',
  pdfs: '#B45353',
  spreadsheets: '#2E8B6E',
  videos: '#6B66A8',
  other: '#828B99',
}

const BUCKET_PALETTE = [
  '#3B82A6',
  '#2E8B6E',
  '#5C7FA3',
  '#6B66A8',
  '#B45353',
  '#828B99',
]

interface CacheEntry {
  data: StorageUsageMetrics
  fetchedAtMs: number
}

const metricsCache = new Map<string, CacheEntry>()
const inFlightRequests = new Map<string, Promise<StorageUsageLoadResult>>()

export function canAccessStorageOverview(role: Role | string | null | undefined): role is StorageScope {
  return role === 'admin' || role === 'super_admin'
}

export function clearStorageUsageCache(): void {
  metricsCache.clear()
  inFlightRequests.clear()
}

export function formatStorageBytes(bytes: number | null | undefined, decimals = 1): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return 'Unavailable'
  }
  if (bytes === 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const base = 1024
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(base)))
  const value = bytes / Math.pow(base, idx)

  if (idx === 0) {
    return `${Math.round(bytes)} B`
  }

  const fixed = value >= 100 ? value.toFixed(0) : value.toFixed(decimals)
  const clean = fixed.endsWith('.0') ? fixed.slice(0, -2) : fixed
  return `${clean} ${units[idx]}`
}

export function formatStoragePercentage(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct) || pct < 0) {
    return '—'
  }
  if (pct > 0 && pct < 0.1) return '<0.1%'
  if (pct >= 10 || Math.abs(pct - Math.round(pct)) < 0.05) {
    return `${Math.round(pct)}%`
  }
  return `${pct.toFixed(1)}%`
}

function sanitizeNonNegative(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num) || num < 0) return 0
  return Math.round(num)
}

function sanitizeNullablePositive(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num) || num <= 0) return null
  return Math.round(num)
}

function sanitizeNullableNonNegative(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num) || num < 0) return null
  return Math.round(num)
}

export function normalizeRawPayload(rawInput: unknown, expectedScope: StorageScope): StorageUsageRaw | null {
  if (!rawInput || typeof rawInput !== 'object') return null
  const obj = rawInput as Record<string, unknown>

  const scope: StorageScope =
    expectedScope === 'super_admin' && obj.scope === 'super_admin' ? 'super_admin' : 'admin'

  const databaseBytes = sanitizeNonNegative(obj.databaseBytes)
  const fileBytes = sanitizeNonNegative(obj.fileBytes)

  const rawCategoriesInput = Array.isArray(obj.categories) ? obj.categories : []
  const catMap = new Map<string, RawFileCategory>()
  for (const item of rawCategoriesInput) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const key = String(rec.key ?? '') as RawFileCategory['key']
    if (DEFAULT_FILE_CATEGORIES.some((d) => d.key === key)) {
      catMap.set(key, {
        key,
        label: String(rec.label ?? DEFAULT_FILE_CATEGORIES.find((d) => d.key === key)?.label ?? key),
        sizeBytes: sanitizeNonNegative(rec.sizeBytes),
        fileCount: sanitizeNonNegative(rec.fileCount),
      })
    }
  }

  const categories: RawFileCategory[] = DEFAULT_FILE_CATEGORIES.map((def) => {
    const found = catMap.get(def.key)
    if (found) return found
    return {
      key: def.key,
      label: def.label,
      sizeBytes: 0,
      fileCount: 0,
    }
  })

  // If payload omitted categories (e.g. legacy 108 RPC fallback) but has fileBytes > 0, attribute to Other Files honestly
  const categorizedSum = categories.reduce((sum, c) => sum + c.sizeBytes, 0)
  if (rawCategoriesInput.length === 0 && fileBytes > 0 && categorizedSum === 0) {
    const otherCat = categories.find((c) => c.key === 'other')
    if (otherCat) {
      otherCat.sizeBytes = fileBytes
      otherCat.fileCount = sanitizeNonNegative(obj.fileCount)
    }
  }

  const rawTables: StorageTableUsage[] =
    scope === 'super_admin' && Array.isArray(obj.tables)
      ? obj.tables
          .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
          .map((t) => ({
            name: String(t.name ?? 'unknown'),
            totalBytes: sanitizeNonNegative(t.totalBytes),
            tableBytes: sanitizeNonNegative(t.tableBytes),
            indexBytes: sanitizeNonNegative(t.indexBytes),
            rowCount: sanitizeNonNegative(t.rowCount),
          }))
      : []

  const rawBuckets: StorageBucketUsage[] =
    scope === 'super_admin' && Array.isArray(obj.buckets)
      ? obj.buckets
          .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
          .map((b) => ({
            id: String(b.id ?? b.name ?? ''),
            name: String(b.name ?? 'unknown'),
            public: Boolean(b.public),
            fileCount: sanitizeNonNegative(b.fileCount),
            sizeBytes: sanitizeNonNegative(b.sizeBytes),
          }))
      : []

  const rawSnapshots: StorageSnapshotPoint[] = Array.isArray(obj.snapshots)
    ? obj.snapshots
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && s.recordedAt))
        .map((s) => ({
          recordedAt: String(s.recordedAt),
          databaseBytes: sanitizeNonNegative(s.databaseBytes),
          fileBytes: sanitizeNonNegative(s.fileBytes),
          totalUsedBytes: sanitizeNonNegative(s.totalUsedBytes),
          fileCount: sanitizeNonNegative(s.fileCount),
        }))
    : []

  return {
    scope,
    measuredAt: typeof obj.measuredAt === 'string' && obj.measuredAt ? obj.measuredAt : new Date().toISOString(),
    databaseBytes,
    publicTablesBytes: scope === 'super_admin' ? sanitizeNullableNonNegative(obj.publicTablesBytes) : null,
    indexBytes: scope === 'super_admin' ? sanitizeNullableNonNegative(obj.indexBytes) : null,
    systemOverheadBytes: scope === 'super_admin' ? sanitizeNullableNonNegative(obj.systemOverheadBytes) : null,
    tableCount: scope === 'super_admin' ? sanitizeNullableNonNegative(obj.tableCount) : null,
    recordCount: scope === 'super_admin' ? sanitizeNullableNonNegative(obj.recordCount) : null,
    fileBytes,
    fileCount: sanitizeNonNegative(obj.fileCount),
    bucketCount: sanitizeNonNegative(obj.bucketCount),
    totalUsedBytes: databaseBytes + fileBytes,
    dbCapacityBytes: sanitizeNullablePositive(obj.dbCapacityBytes),
    dbAvailableBytes: sanitizeNullableNonNegative(obj.dbAvailableBytes),
    fileCapacityBytes: sanitizeNullablePositive(obj.fileCapacityBytes),
    planName: typeof obj.planName === 'string' && obj.planName.trim() ? obj.planName.trim() : null,
    categories,
    tables: rawTables,
    buckets: rawBuckets,
    snapshots: rawSnapshots,
  }
}

export function buildDoughnutSegments(metrics: Omit<StorageUsageMetrics, 'segments'>): DoughnutSegment[] {
  const {
    scope,
    databaseBytes,
    publicTablesBytes,
    systemOverheadBytes,
    fileBytes,
    totalUsedBytes,
    dbCapacityBytes,
    dbAvailableBytes,
    fileCapacityBytes,
    fileAvailableBytes,
    totalCapacityBytes,
    availableBytes,
    capacityMode,
  } = metrics

  if (capacityMode === 'full' && totalCapacityBytes !== null && availableBytes !== null && totalCapacityBytes > 0) {
    const denominator = Math.max(totalCapacityBytes, totalUsedBytes)
    const segments: DoughnutSegment[] = []
    if (databaseBytes > 0) {
      segments.push({
        id: 'database',
        label: 'Database Storage',
        bytes: databaseBytes,
        sharePercent: (databaseBytes / denominator) * 100,
        kind: 'database',
      })
    }
    if (fileBytes > 0) {
      segments.push({
        id: 'files',
        label: 'File Storage',
        bytes: fileBytes,
        sharePercent: (fileBytes / denominator) * 100,
        kind: 'files',
      })
    }
    if (availableBytes > 0) {
      segments.push({
        id: 'available',
        label: 'Available Storage',
        bytes: availableBytes,
        sharePercent: (availableBytes / denominator) * 100,
        kind: 'available',
      })
    }
    return segments
  }

  if (capacityMode === 'db_only' && dbCapacityBytes !== null && dbAvailableBytes !== null && dbCapacityBytes > 0) {
    const dbUsedOnVolume = Math.max(databaseBytes, dbCapacityBytes - dbAvailableBytes)
    const denominator = Math.max(dbCapacityBytes, dbUsedOnVolume)
    const segments: DoughnutSegment[] = []
    if (dbUsedOnVolume > 0) {
      segments.push({
        id: 'database',
        label: 'DB Volume Used',
        bytes: dbUsedOnVolume,
        sharePercent: (dbUsedOnVolume / denominator) * 100,
        kind: 'database',
      })
    }
    if (dbAvailableBytes > 0) {
      segments.push({
        id: 'available',
        label: 'DB Disk Available',
        bytes: dbAvailableBytes,
        sharePercent: (dbAvailableBytes / denominator) * 100,
        kind: 'available',
      })
    }
    return segments
  }

  if (capacityMode === 'file_only' && fileCapacityBytes !== null && fileAvailableBytes !== null && fileCapacityBytes > 0) {
    const denominator = Math.max(fileCapacityBytes, fileBytes)
    const segments: DoughnutSegment[] = []
    if (fileBytes > 0) {
      segments.push({
        id: 'files',
        label: 'File Storage',
        bytes: fileBytes,
        sharePercent: (fileBytes / denominator) * 100,
        kind: 'files',
      })
    }
    if (fileAvailableBytes > 0) {
      segments.push({
        id: 'available',
        label: 'Files Available',
        bytes: fileAvailableBytes,
        sharePercent: (fileAvailableBytes / denominator) * 100,
        kind: 'available',
      })
    }
    return segments
  }

  if (totalUsedBytes <= 0) return []

  if (
    scope === 'super_admin' &&
    publicTablesBytes !== null &&
    systemOverheadBytes !== null &&
    publicTablesBytes + systemOverheadBytes === databaseBytes
  ) {
    const segments: DoughnutSegment[] = []
    if (publicTablesBytes > 0) {
      segments.push({
        id: 'tables',
        label: 'App Tables & Indexes',
        bytes: publicTablesBytes,
        sharePercent: (publicTablesBytes / totalUsedBytes) * 100,
        kind: 'tables',
      })
    }
    if (systemOverheadBytes > 0) {
      segments.push({
        id: 'overhead',
        label: 'Catalogs, Auth & WAL',
        bytes: systemOverheadBytes,
        sharePercent: (systemOverheadBytes / totalUsedBytes) * 100,
        kind: 'overhead',
      })
    }
    if (fileBytes > 0) {
      segments.push({
        id: 'files',
        label: 'File Storage',
        bytes: fileBytes,
        sharePercent: (fileBytes / totalUsedBytes) * 100,
        kind: 'files',
      })
    }
    return segments
  }

  const segments: DoughnutSegment[] = []
  if (databaseBytes > 0) {
    segments.push({
      id: 'database',
      label: 'Database Storage',
      bytes: databaseBytes,
      sharePercent: (databaseBytes / totalUsedBytes) * 100,
      kind: 'database',
    })
  }
  if (fileBytes > 0) {
    segments.push({
      id: 'files',
      label: 'File Storage',
      bytes: fileBytes,
      sharePercent: (fileBytes / totalUsedBytes) * 100,
      kind: 'files',
    })
  }
  return segments
}

export function buildStorageDistribution(
  metrics: StorageUsageMetrics,
  mode: DistributionViewMode = 'all',
): {
  totalBytes: number
  allCategories: StorageCategorySummary[]
  barSegments: StorageCategorySummary[]
} {
  if (mode === 'buckets' && metrics.scope === 'super_admin') {
    const total = metrics.fileBytes
    const items: StorageCategorySummary[] = metrics.buckets.map((b, i) => ({
      key: `bucket:${b.id || b.name}`,
      label: b.name,
      sizeBytes: b.sizeBytes,
      count: b.fileCount,
      countLabel: b.fileCount === 1 ? '1 file' : `${b.fileCount} files`,
      sharePercent: total > 0 ? (b.sizeBytes / total) * 100 : 0,
      color: BUCKET_PALETTE[i % BUCKET_PALETTE.length],
      clickable: false,
    }))
    return {
      totalBytes: total,
      allCategories: items,
      barSegments: items.filter((item) => item.sizeBytes > 0),
    }
  }

  if (mode === 'file_types') {
    const total = metrics.fileBytes
    const items: StorageCategorySummary[] = metrics.fileCategories.map((cat) => ({
      key: cat.key,
      label: cat.label,
      sizeBytes: cat.sizeBytes,
      count: cat.fileCount,
      countLabel: cat.fileCount === 1 ? '1 file' : `${cat.fileCount} files`,
      sharePercent: total > 0 ? (cat.sizeBytes / total) * 100 : 0,
      color: CATEGORY_COLORS[cat.key] || CATEGORY_COLORS.other,
      clickable: cat.fileCount > 0,
    }))
    return {
      totalBytes: total,
      allCategories: items,
      barSegments: items.filter((item) => item.sizeBytes > 0),
    }
  }

  // 'all' mode: PostgreSQL Database + File-Type categories strictly reconciling to totalUsedBytes (databaseBytes + fileBytes)
  const total = metrics.totalUsedBytes
  const dbCount = metrics.recordCount ?? metrics.tableCount ?? 0
  const dbCountLabel =
    metrics.recordCount !== null
      ? `${metrics.recordCount.toLocaleString()} records`
      : metrics.tableCount !== null
        ? `${metrics.tableCount} tables`
        : 'PostgreSQL'

  const dbItem: StorageCategorySummary = {
    key: 'database',
    label: 'Database Tables',
    sizeBytes: metrics.databaseBytes,
    count: dbCount,
    countLabel: dbCountLabel,
    sharePercent: total > 0 ? (metrics.databaseBytes / total) * 100 : 0,
    color: CATEGORY_COLORS.database,
    clickable: metrics.scope === 'super_admin' && metrics.tables.length > 0,
  }

  const fileItems: StorageCategorySummary[] = metrics.fileCategories.map((cat) => ({
    key: cat.key,
    label: cat.label,
    sizeBytes: cat.sizeBytes,
    count: cat.fileCount,
    countLabel: cat.fileCount === 1 ? '1 file' : `${cat.fileCount} files`,
    sharePercent: total > 0 ? (cat.sizeBytes / total) * 100 : 0,
    color: CATEGORY_COLORS[cat.key] || CATEGORY_COLORS.other,
    clickable: metrics.scope === 'super_admin' && cat.fileCount > 0,
  }))

  const allCategories = [dbItem, ...fileItems]
  return {
    totalBytes: total,
    allCategories,
    barSegments: allCategories.filter((item) => item.sizeBytes > 0),
  }
}

export function computeStorageMetrics(raw: StorageUsageRaw): StorageUsageMetrics {
  const databaseBytes = sanitizeNonNegative(raw.databaseBytes)
  const fileBytes = sanitizeNonNegative(raw.fileBytes)
  const totalUsedBytes = databaseBytes + fileBytes

  const dbCapacityBytes = sanitizeNullablePositive(raw.dbCapacityBytes)
  const fileCapacityBytes = sanitizeNullablePositive(raw.fileCapacityBytes)
  const reportedDbAvail = sanitizeNullableNonNegative(raw.dbAvailableBytes)

  const dbAvailableBytes =
    dbCapacityBytes !== null
      ? reportedDbAvail !== null
        ? Math.min(dbCapacityBytes, reportedDbAvail)
        : Math.max(0, dbCapacityBytes - databaseBytes)
      : null

  const dbVolumeUsed =
    dbCapacityBytes !== null && reportedDbAvail !== null
      ? Math.max(databaseBytes, dbCapacityBytes - reportedDbAvail)
      : databaseBytes

  const dbUsagePercentage = dbCapacityBytes !== null ? (dbVolumeUsed / dbCapacityBytes) * 100 : null

  const fileUsagePercentage = fileCapacityBytes !== null ? (fileBytes / fileCapacityBytes) * 100 : null
  const fileAvailableBytes = fileCapacityBytes !== null ? Math.max(0, fileCapacityBytes - fileBytes) : null

  let capacityMode: CapacityMode = 'unavailable'
  let totalCapacityBytes: number | null = null
  let availableBytes: number | null = null
  let usagePercentage: number | null = null
  let capacityScopeLabel: string | null = null

  if (dbCapacityBytes !== null && fileCapacityBytes !== null) {
    capacityMode = 'full'
    totalCapacityBytes = dbCapacityBytes + fileCapacityBytes
    availableBytes = (dbAvailableBytes ?? 0) + (fileAvailableBytes ?? 0)
    usagePercentage = totalCapacityBytes > 0 ? (totalUsedBytes / totalCapacityBytes) * 100 : null
    capacityScopeLabel = 'Combined'
  } else if (dbCapacityBytes !== null) {
    capacityMode = 'db_only'
    totalCapacityBytes = dbCapacityBytes
    availableBytes = dbAvailableBytes
    usagePercentage = dbUsagePercentage
    capacityScopeLabel = 'DB Disk'
  } else if (fileCapacityBytes !== null) {
    capacityMode = 'file_only'
    totalCapacityBytes = fileCapacityBytes
    availableBytes = fileAvailableBytes
    usagePercentage = fileUsagePercentage
    capacityScopeLabel = 'File Quota'
  }

  const base: Omit<StorageUsageMetrics, 'segments'> = {
    scope: raw.scope,
    measuredAt: raw.measuredAt,
    databaseBytes,
    publicTablesBytes: raw.scope === 'super_admin' ? raw.publicTablesBytes : null,
    indexBytes: raw.scope === 'super_admin' ? raw.indexBytes : null,
    systemOverheadBytes: raw.scope === 'super_admin' ? raw.systemOverheadBytes : null,
    tableCount: raw.scope === 'super_admin' ? raw.tableCount : null,
    recordCount: raw.scope === 'super_admin' ? raw.recordCount : null,
    fileBytes,
    fileCount: sanitizeNonNegative(raw.fileCount),
    bucketCount: sanitizeNonNegative(raw.bucketCount),
    totalUsedBytes,
    dbCapacityBytes,
    fileCapacityBytes,
    dbAvailableBytes,
    fileAvailableBytes,
    dbUsagePercentage,
    fileUsagePercentage,
    totalCapacityBytes,
    availableBytes,
    usagePercentage,
    capacityMode,
    capacityScopeLabel,
    planName: raw.planName ?? null,
    fileCategories: raw.categories,
    tables: raw.scope === 'super_admin' ? raw.tables : [],
    buckets: raw.scope === 'super_admin' ? raw.buckets : [],
    snapshots: raw.snapshots,
  }

  return {
    ...base,
    segments: buildDoughnutSegments(base),
  }
}

async function tryFetchEdgeFunction(
  scope: StorageScope,
): Promise<{ status: 'ok'; data: StorageUsageMetrics } | { status: 'forbidden' } | null> {
  if (!SUPABASE_URL) return null
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    if (!token) return null
    const resp = await fetch(`${SUPABASE_URL}/functions/v1/admin-storage-usage`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    })
    if (resp.status === 401 || resp.status === 403) {
      return { status: 'forbidden' }
    }
    if (resp.ok) {
      const payload = await resp.json()
      const normalized = normalizeRawPayload(payload, scope)
      if (normalized) {
        return { status: 'ok', data: computeStorageMetrics(normalized) }
      }
    }
  } catch {
    // Edge Function may not be deployed yet
  }
  return null
}

async function queryBackendStorageUsage(
  scope: StorageScope,
  range: StorageAnalyticsRange,
): Promise<StorageUsageLoadResult> {
  const cacheKey = `${scope}:${range}`

  // 1. Primary path: authenticated Migration 109 PostgreSQL RPC
  const analyticsRpc = await supabase.rpc('get_database_storage_analytics')

  if (!analyticsRpc.error && analyticsRpc.data) {
    const normalized = normalizeRawPayload(analyticsRpc.data, scope)
    if (normalized) {
      const rpcMetrics = computeStorageMetrics(normalized)
      // If DB quota isn't stored in Postgres yet, optionally enrich via admin-storage-usage Edge Function
      if (rpcMetrics.dbCapacityBytes === null) {
        const edgeRes = await tryFetchEdgeFunction(scope)
        if (edgeRes?.status === 'forbidden') return { status: 'forbidden' }
        if (edgeRes?.status === 'ok' && edgeRes.data.dbCapacityBytes !== null) {
          metricsCache.set(cacheKey, { data: edgeRes.data, fetchedAtMs: Date.now() })
          return { status: 'ok', data: edgeRes.data, cached: false }
        }
      }
      metricsCache.set(cacheKey, { data: rpcMetrics, fetchedAtMs: Date.now() })
      return { status: 'ok', data: rpcMetrics, cached: false }
    }
  }

  if (analyticsRpc.error?.code === '42501') {
    return { status: 'forbidden' }
  }

  // 2. Fallback: deployed Edge Function (when migration 109 SQL has not been applied yet)
  const edgeRes = await tryFetchEdgeFunction(scope)
  if (edgeRes?.status === 'forbidden') return { status: 'forbidden' }
  if (edgeRes?.status === 'ok') {
    metricsCache.set(cacheKey, { data: edgeRes.data, fetchedAtMs: Date.now() })
    return { status: 'ok', data: edgeRes.data, cached: false }
  }

  const message =
    analyticsRpc.error?.code === 'PGRST202' || analyticsRpc.error?.code === '42883'
      ? 'Apply migration 109_database_storage_analytics.sql in Supabase SQL Editor to enable live storage telemetry.'
      : analyticsRpc.error?.message || 'Unable to retrieve live storage analytics.'

  return { status: 'unavailable', reason: message }
}

export async function saveStorageQuotaConfig(params: {
  role: Role | string | null | undefined
  dbCapacityBytes: number | null
  fileCapacityBytes: number | null
  planName?: string | null
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (params.role !== 'super_admin') {
    return { ok: false, error: 'Only Super Admin can configure storage plan quotas.' }
  }

  const { error } = await supabase.rpc('set_storage_quota_config', {
    p_db_capacity_bytes: params.dbCapacityBytes,
    p_file_capacity_bytes: params.fileCapacityBytes,
    p_plan_name: params.planName?.trim() || null,
  })

  if (error) {
    return { ok: false, error: error.message || 'Failed to save storage quota settings.' }
  }

  clearStorageUsageCache()
  return { ok: true }
}

export interface MinimalStorageGroup {
  key: 'database' | 'docs' | 'media' | 'available'
  label: string
  bytes: number | null
  sharePercent: number
  meta: string
  includeInBar: boolean
}

export function buildMinimalStorageGroups(metrics: StorageUsageMetrics): {
  groups: MinimalStorageGroup[]
  barSegments: MinimalStorageGroup[]
  barTotalBytes: number
} {
  const catMap = new Map(metrics.fileCategories.map((c) => [c.key, c]))
  const docsBytes =
    (catMap.get('documents')?.sizeBytes ?? 0) +
    (catMap.get('pdfs')?.sizeBytes ?? 0) +
    (catMap.get('spreadsheets')?.sizeBytes ?? 0)
  const docsCount =
    (catMap.get('documents')?.fileCount ?? 0) +
    (catMap.get('pdfs')?.fileCount ?? 0) +
    (catMap.get('spreadsheets')?.fileCount ?? 0)

  const mediaBytes =
    (catMap.get('images')?.sizeBytes ?? 0) +
    (catMap.get('videos')?.sizeBytes ?? 0) +
    (catMap.get('other')?.sizeBytes ?? 0)
  const mediaCount =
    (catMap.get('images')?.fileCount ?? 0) +
    (catMap.get('videos')?.fileCount ?? 0) +
    (catMap.get('other')?.fileCount ?? 0)

  const showAvailableInBar =
    metrics.availableBytes !== null &&
    metrics.availableBytes > 0 &&
    (metrics.capacityMode === 'full' ||
      (metrics.capacityMode === 'db_only' && metrics.fileBytes === 0))

  const barTotalBytes = showAvailableInBar && metrics.totalCapacityBytes
    ? Math.max(metrics.totalCapacityBytes, metrics.totalUsedBytes)
    : metrics.totalUsedBytes

  const share = (val: number | null) =>
    val !== null && val > 0 && barTotalBytes > 0 ? (val / barTotalBytes) * 100 : 0

  const dbMeta =
    metrics.scope === 'super_admin' && metrics.tableCount !== null
      ? `${metrics.tableCount} tables`
      : 'PostgreSQL'

  const groups: MinimalStorageGroup[] = [
    {
      key: 'database',
      label: 'Database',
      bytes: metrics.databaseBytes,
      sharePercent: share(metrics.databaseBytes),
      meta: dbMeta,
      includeInBar: metrics.databaseBytes > 0,
    },
    {
      key: 'docs',
      label: 'Docs & PDFs',
      bytes: docsBytes,
      sharePercent: share(docsBytes),
      meta: `${docsCount} ${docsCount === 1 ? 'file' : 'files'}`,
      includeInBar: docsBytes > 0,
    },
    {
      key: 'media',
      label: 'Media & Files',
      bytes: mediaBytes,
      sharePercent: share(mediaBytes),
      meta: `${mediaCount} ${mediaCount === 1 ? 'file' : 'files'}`,
      includeInBar: mediaBytes > 0,
    },
    {
      key: 'available',
      label: 'Available',
      bytes: metrics.availableBytes,
      sharePercent: showAvailableInBar ? share(metrics.availableBytes) : 0,
      meta:
        metrics.totalCapacityBytes !== null
          ? `of ${formatStorageBytes(metrics.totalCapacityBytes)}`
          : 'Quota unset',
      includeInBar: showAvailableInBar,
    },
  ]

  return {
    groups,
    barSegments: groups.filter((g) => g.includeInBar),
    barTotalBytes,
  }
}

export async function fetchStorageUsageOverview(
  role: Role | string | null | undefined,
  options: { force?: boolean; range?: StorageAnalyticsRange } = {},
): Promise<StorageUsageLoadResult> {
  if (!canAccessStorageOverview(role)) {
    return { status: 'forbidden' }
  }

  const scope: StorageScope = role === 'super_admin' ? 'super_admin' : 'admin'
  const range: StorageAnalyticsRange = options.range ?? '30d'
  const cacheKey = `${scope}:${range}`

  if (!options.force) {
    const cached = metricsCache.get(cacheKey)
    if (cached && Date.now() - cached.fetchedAtMs < CACHE_TTL_MS) {
      return { status: 'ok', data: cached.data, cached: true }
    }
  }

  const pending = inFlightRequests.get(cacheKey)
  if (pending && !options.force) {
    return pending
  }

  const request = queryBackendStorageUsage(scope, range).finally(() => {
    inFlightRequests.delete(cacheKey)
  })
  inFlightRequests.set(cacheKey, request)
  return request
}
