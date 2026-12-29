// Edge Function: admin-storage-usage
// Read-only server-side endpoint returning live Supabase PostgreSQL + Storage analytics,
// file-type breakdowns, real snapshot trends, and provisioned database volume capacity / available space.
// Scoped strictly by the caller's verified RBAC role (admin vs super_admin).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

function parsePositiveBytes(raw: string | undefined | null): number | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

function classifyStorageFile(name: string, mimetype: string): 'images' | 'documents' | 'pdfs' | 'spreadsheets' | 'videos' | 'other' {
  const mime = (mimetype || '').toLowerCase()
  const lowerName = (name || '').toLowerCase()
  if (mime.includes('pdf') || /\.pdf$/i.test(lowerName)) return 'pdfs'
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp|ico|heic|heif|avif)$/i.test(lowerName)) return 'images'
  if (/(spreadsheet|excel|csv|vnd\.ms-excel|openxmlformats-officedocument\.spreadsheetml)/i.test(mime) || /\.(xlsx?|csv|ods|tsv|numbers)$/i.test(lowerName)) return 'spreadsheets'
  if (/(wordprocessing|msword|opendocument\.text|rtf|markdown|text\/plain|application\/json|presentation|powerpoint)/i.test(mime) || /\.(docx?|odt|rtf|txt|md|json|xml|pages|pptx?|odp)$/i.test(lowerName)) return 'documents'
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv|m4v)$/i.test(lowerName)) return 'videos'
  return 'other'
}

interface ParsedPromSample {
  name: string
  labels: Record<string, string>
  value: number
}

function parsePrometheusSamples(body: string, prefixes: string[]): ParsedPromSample[] {
  const results: ParsedPromSample[] = []
  const lines = body.split('\n')

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    if (!prefixes.some((p) => line.startsWith(p))) continue

    const match = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/)
    if (!match) continue

    const name = match[1]
    const labelsStr = match[2] || ''
    const numericVal = Number(match[3])
    if (!Number.isFinite(numericVal) || numericVal < 0) continue

    const labels: Record<string, string> = {}
    const labelRegex = /([a-zA-Z_][a-zA-Z0-9_]*)="((?:\\.|[^"\\])*)"/g
    let labelMatch: RegExpExecArray | null
    while ((labelMatch = labelRegex.exec(labelsStr)) !== null) {
      labels[labelMatch[1]] = labelMatch[2]
    }

    results.push({ name, labels, value: numericVal })
  }

  return results
}

function pickPrimaryDiskMount(samples: ParsedPromSample[]): {
  totalBytes: number | null
  availableBytes: number | null
  pgDatabaseBytes: number | null
} {
  const excludedFs = new Set(['tmpfs', 'devtmpfs', 'overlay', 'squashfs', 'proc', 'sysfs'])
  const preferredMounts = ['/', '/var/lib/postgresql/data', '/var/lib/postgresql', '/data']

  const sizeSamples = samples.filter(
    (s) =>
      (s.name === 'node_filesystem_size_bytes' || s.name === 'disk_fs_size_bytes') &&
      !excludedFs.has(s.labels.fstype || ''),
  )
  const availSamples = samples.filter(
    (s) =>
      (s.name === 'node_filesystem_avail_bytes' ||
        s.name === 'node_filesystem_free_bytes' ||
        s.name === 'disk_fs_avail_bytes') &&
      !excludedFs.has(s.labels.fstype || ''),
  )

  let chosenSize: ParsedPromSample | undefined
  for (const mount of preferredMounts) {
    chosenSize = sizeSamples.find((s) => s.labels.mountpoint === mount)
    if (chosenSize) break
  }
  if (!chosenSize && sizeSamples.length > 0) {
    chosenSize = [...sizeSamples].sort((a, b) => b.value - a.value)[0]
  }

  let chosenAvail: ParsedPromSample | undefined
  if (chosenSize?.labels.mountpoint) {
    chosenAvail = availSamples.find(
      (s) =>
        s.labels.mountpoint === chosenSize!.labels.mountpoint &&
        (s.name.includes('avail') || !availSamples.some((x) => x.labels.mountpoint === chosenSize!.labels.mountpoint && x.name.includes('avail'))),
    )
  } else if (availSamples.length > 0) {
    chosenAvail = [...availSamples].sort((a, b) => b.value - a.value)[0]
  }

  const pgDbSample =
    samples.find((s) => s.name === 'pg_database_size_bytes' && s.labels.datname === 'postgres') ||
    samples.find((s) => s.name === 'pg_database_size_bytes')

  return {
    totalBytes: chosenSize ? Math.round(chosenSize.value) : null,
    availableBytes: chosenAvail ? Math.round(chosenAvail.value) : null,
    pgDatabaseBytes: pgDbSample ? Math.round(pgDbSample.value) : null,
  }
}

async function fetchSupabaseDiskMetrics(supabaseUrl: string, serviceRoleKey: string) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3500)

  try {
    const basicToken = btoa(`service_role:${serviceRoleKey}`)
    const resp = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/customer/v1/privileged/metrics`, {
      method: 'GET',
      headers: {
        Authorization: `Basic ${basicToken}`,
        Accept: 'text/plain',
      },
      signal: controller.signal,
    })

    if (!resp.ok) return null
    const text = await resp.text()
    const samples = parsePrometheusSamples(text, [
      'node_filesystem_size_bytes',
      'node_filesystem_avail_bytes',
      'node_filesystem_free_bytes',
      'disk_fs_size_bytes',
      'disk_fs_avail_bytes',
      'pg_database_size_bytes',
    ])

    return pickPrimaryDiskMount(samples)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function fetchManagementDiskCapacity(supabaseUrl: string): Promise<number | null> {
  const accessToken = Deno.env.get('SUPABASE_ACCESS_TOKEN')
  if (!accessToken) return null

  const refMatch = supabaseUrl.match(/^https?:\/\/([a-z0-9-]+)\.supabase\./i)
  const projectRef = refMatch?.[1]
  if (!projectRef) return null

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const resp = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/config/database/disk`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
    if (!resp.ok) return null
    const data = await resp.json()
    const gb = Number(data?.attributes?.size_gb ?? data?.size_gb)
    if (Number.isFinite(gb) && gb > 0) {
      return Math.round(gb * 1024 * 1024 * 1024)
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Missing Supabase server configuration' }, 500)
    }

    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Missing or invalid authorization token' }, 401)
    }

    const jwt = authHeader.slice(7).trim()
    if (!jwt) {
      return jsonResponse({ error: 'Empty authorization token' }, 401)
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    const { data: userResult, error: userError } = await adminClient.auth.getUser(jwt)
    if (userError || !userResult?.user) {
      return jsonResponse({ error: 'Invalid or expired session' }, 401)
    }

    const { data: profile, error: profileError } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', userResult.user.id)
      .single()

    if (profileError || !profile || !['admin', 'super_admin'].includes(profile.role)) {
      return jsonResponse({ error: 'Forbidden: admin or super_admin access required' }, 403)
    }

    const isSuperAdmin = profile.role === 'super_admin'

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    })

    // Run streamlined storage RPC and live disk metrics in parallel; fallback to Storage Admin API if 109 is pending
    const [analyticsRes, promDisk, mgmtDiskBytes] = await Promise.all([
      userClient.rpc('get_database_storage_analytics'),
      fetchSupabaseDiskMetrics(supabaseUrl, serviceRoleKey),
      fetchManagementDiskCapacity(supabaseUrl),
    ])

    let basePayload: Record<string, unknown> | null =
      !analyticsRes.error && analyticsRes.data && typeof analyticsRes.data === 'object'
        ? (analyticsRes.data as Record<string, unknown>)
        : null

    // Fallback when SQL migrations are not yet applied: inspect Storage buckets + Prometheus DB size
    if (!basePayload) {
      const { data: buckets } = await adminClient.storage.listBuckets()
      const bucketList = buckets || []
      let totalFileBytes = 0
      let totalFileCount = 0

      const catTotals: Record<'images' | 'documents' | 'pdfs' | 'spreadsheets' | 'videos' | 'other', { sizeBytes: number; fileCount: number }> = {
        images: { sizeBytes: 0, fileCount: 0 },
        documents: { sizeBytes: 0, fileCount: 0 },
        pdfs: { sizeBytes: 0, fileCount: 0 },
        spreadsheets: { sizeBytes: 0, fileCount: 0 },
        videos: { sizeBytes: 0, fileCount: 0 },
        other: { sizeBytes: 0, fileCount: 0 },
      }

      const bucketStats: Array<{ id: string; name: string; public: boolean; fileCount: number; sizeBytes: number }> = []

      for (const b of bucketList) {
        const { data: files } = await adminClient.storage.from(b.name).list('', { limit: 1000 })
        let bBytes = 0
        let bCount = 0
        for (const f of files || []) {
          const meta = f.metadata as Record<string, unknown> | null
          const size = Number(meta?.size)
          if (Number.isFinite(size) && size >= 0) {
            bBytes += size
            bCount += 1
            const cat = classifyStorageFile(f.name || '', String(meta?.mimetype || ''))
            catTotals[cat].sizeBytes += size
            catTotals[cat].fileCount += 1
          }
        }
        totalFileBytes += bBytes
        totalFileCount += bCount
        if (isSuperAdmin) {
          bucketStats.push({
            id: b.id,
            name: b.name,
            public: Boolean(b.public),
            fileCount: bCount,
            sizeBytes: bBytes,
          })
        }
      }

      const dbBytes = promDisk?.pgDatabaseBytes ?? 0
      basePayload = {
        scope: isSuperAdmin ? 'super_admin' : 'admin',
        measuredAt: new Date().toISOString(),
        databaseBytes: dbBytes,
        publicTablesBytes: null,
        indexBytes: null,
        systemOverheadBytes: null,
        tableCount: null,
        recordCount: null,
        fileBytes: totalFileBytes,
        fileCount: totalFileCount,
        bucketCount: bucketList.length,
        totalUsedBytes: dbBytes + totalFileBytes,
        dbCapacityBytes: null,
        fileCapacityBytes: null,
        categories: [
          { key: 'images', label: 'Images', ...catTotals.images },
          { key: 'documents', label: 'Documents', ...catTotals.documents },
          { key: 'pdfs', label: 'PDFs', ...catTotals.pdfs },
          { key: 'spreadsheets', label: 'Spreadsheets', ...catTotals.spreadsheets },
          { key: 'videos', label: 'Videos', ...catTotals.videos },
          { key: 'other', label: 'Other Files', ...catTotals.other },
        ],
        tables: [],
        buckets: bucketStats,
        snapshots: [],
      }
    }

    const envDbCapacity = parsePositiveBytes(Deno.env.get('SUPABASE_DB_CAPACITY_BYTES'))
    const envFileCapacity = parsePositiveBytes(Deno.env.get('SUPABASE_FILE_CAPACITY_BYTES'))

    const resolvedDbCapacity =
      (basePayload.dbCapacityBytes as number | null | undefined) ??
      envDbCapacity ??
      mgmtDiskBytes ??
      promDisk?.totalBytes ??
      null

    const resolvedFileCapacity =
      (basePayload.fileCapacityBytes as number | null | undefined) ??
      envFileCapacity ??
      null

    const payload = {
      ...basePayload,
      dbCapacityBytes: resolvedDbCapacity,
      dbAvailableBytes: promDisk?.availableBytes ?? null,
      fileCapacityBytes: resolvedFileCapacity,
    }

    return jsonResponse(payload, 200)
  } catch (err) {
    console.error('[admin-storage-usage] Unexpected error:', err)
    return jsonResponse({ error: 'Internal server error' }, 500)
  }
})
