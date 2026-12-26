// src/modules/ProjectHub/projectConfig.ts
// Centralized per-project configuration resolver & persistence service.
// Stores configuration inside `public.projects.metadata` (1 row per project, no duplicates)
// and defaults Boardroom Animation to ON (`true`) when not yet explicitly set.

import { supabase } from '@/lib/supabase'
import type { Project, ProjectMetadata } from './types'

export const DEFAULT_BOARDROOM_ANIMATION_ENABLED = true
const STORAGE_CACHE_KEY = 'qaly-project-boardroom-cache'

const idCache = new Map<string, boolean>()
const nameCache = new Map<string, boolean>()

function readPersistedCache(): { byId: Record<string, boolean>; byName: Record<string, boolean> } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { byId: {}, byName: {} }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY)
    if (!raw) return { byId: {}, byName: {} }
    const parsed = JSON.parse(raw) as { byId?: Record<string, boolean>; byName?: Record<string, boolean> }
    return {
      byId: parsed?.byId && typeof parsed.byId === 'object' ? parsed.byId : {},
      byName: parsed?.byName && typeof parsed.byName === 'object' ? parsed.byName : {},
    }
  } catch {
    return { byId: {}, byName: {} }
  }
}

function writePersistedCache(
  projectId: string | undefined | null,
  projectName: string | undefined | null,
  enabled: boolean,
): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const store = readPersistedCache()
    if (projectId) store.byId[projectId] = enabled
    const normalizedName = projectName?.trim().toLowerCase()
    if (normalizedName) store.byName[normalizedName] = enabled
    window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(store))
  } catch {
    // ignore quota / restricted storage errors
  }
}

/**
 * Resolve whether Boardroom Animation is enabled from a Project or ProjectMetadata object.
 * Existing projects without the key default to `true` (enabled).
 */
export function resolveBoardroomAnimationEnabled(
  source?: Pick<Project, 'metadata'> | ProjectMetadata | null,
): boolean {
  if (!source) return DEFAULT_BOARDROOM_ANIMATION_ENABLED
  const metadata = 'metadata' in source ? source.metadata : source
  if (!metadata || typeof metadata !== 'object') {
    return DEFAULT_BOARDROOM_ANIMATION_ENABLED
  }
  const value = (metadata as ProjectMetadata).boardroom_animation_enabled
  if (typeof value === 'boolean') return value
  return DEFAULT_BOARDROOM_ANIMATION_ENABLED
}

/** Update both in-memory and localStorage caches for cross-tab consistency. */
export function cacheProjectBoardroomConfig(
  projectId: string | undefined | null,
  projectName: string | undefined | null,
  enabled: boolean,
): void {
  if (projectId) idCache.set(projectId, enabled)
  const normalizedName = projectName?.trim().toLowerCase()
  if (normalizedName) nameCache.set(normalizedName, enabled)
  writePersistedCache(projectId, projectName, enabled)
}

/** Synchronous cache read; checks memory first, then localStorage cache. */
export function getCachedBoardroomAnimationEnabled(params: {
  projectId?: string | null
  projectName?: string | null
}): boolean | undefined {
  if (params.projectId && idCache.has(params.projectId)) {
    return idCache.get(params.projectId)
  }
  const normalizedName = params.projectName?.trim().toLowerCase()
  if (normalizedName && nameCache.has(normalizedName)) {
    return nameCache.get(normalizedName)
  }

  const persisted = readPersistedCache()
  if (params.projectId && typeof persisted.byId[params.projectId] === 'boolean') {
    const val = persisted.byId[params.projectId]
    idCache.set(params.projectId, val)
    return val
  }
  if (normalizedName && typeof persisted.byName[normalizedName] === 'boolean') {
    const val = persisted.byName[normalizedName]
    nameCache.set(normalizedName, val)
    return val
  }

  return undefined
}

/** Clear cached config (primarily for tests). */
export function clearBoardroomConfigCache(): void {
  idCache.clear()
  nameCache.clear()
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_CACHE_KEY)
    } catch {
      // ignore
    }
  }
}

/**
 * Fetch a project's persisted Boardroom Animation setting from Supabase.
 * Looks up by `projectId` first, then falls back to `projectName`, and uses
 * a SECURITY DEFINER RPC fallback so all authorized report viewers respect the
 * project's setting even if direct `projects` table RLS differs.
 */
export async function fetchProjectBoardroomConfig(params: {
  projectId?: string | null
  projectName?: string | null
}): Promise<boolean> {
  const projectId = params.projectId?.trim() || undefined
  const projectName = params.projectName?.trim() || undefined

  if (!projectId && !projectName) {
    return DEFAULT_BOARDROOM_ANIMATION_ENABLED
  }

  try {
    if (projectId) {
      const { data, error } = await supabase
        .from('projects')
        .select('id, name, metadata')
        .eq('id', projectId)
        .maybeSingle()

      if (!error && data) {
        const enabled = resolveBoardroomAnimationEnabled(data.metadata as ProjectMetadata | null)
        cacheProjectBoardroomConfig(data.id, data.name, enabled)
        return enabled
      }
    }

    if (projectName) {
      const { data, error } = await supabase
        .from('projects')
        .select('id, name, metadata')
        .ilike('name', projectName)
        .limit(1)
        .maybeSingle()

      if (!error && data) {
        const enabled = resolveBoardroomAnimationEnabled(data.metadata as ProjectMetadata | null)
        cacheProjectBoardroomConfig(data.id, data.name, enabled)
        return enabled
      }
    }

    // RPC fallback (if migration 106 is applied and direct projects SELECT wasn't visible to this user)
    const { data: rpcValue, error: rpcError } = await supabase.rpc(
      'get_project_boardroom_animation_enabled',
      {
        p_project_id: projectId ?? null,
        p_project_name: projectName ?? null,
      },
    )
    if (!rpcError && typeof rpcValue === 'boolean') {
      cacheProjectBoardroomConfig(projectId, projectName, rpcValue)
      return rpcValue
    }
  } catch (err) {
    console.warn('[projectConfig] Failed to fetch project boardroom config, checking cache/default:', err)
  }

  const cached = getCachedBoardroomAnimationEnabled({ projectId, projectName })
  if (cached !== undefined) return cached

  return DEFAULT_BOARDROOM_ANIMATION_ENABLED
}

/**
 * Persist the Boardroom Animation toggle for an individual project in Supabase.
 * Reads fresh `metadata` first to preserve existing keys (such as OpenProject config)
 * and updates only `boardroom_animation_enabled` on that project's row.
 */
export async function updateProjectBoardroomConfig(
  projectId: string,
  enabled: boolean,
  fallbackMetadata?: ProjectMetadata | null,
): Promise<Project> {
  let baseMetadata: ProjectMetadata = { ...(fallbackMetadata || {}) }

  const { data: currentRow } = await supabase
    .from('projects')
    .select('metadata')
    .eq('id', projectId)
    .maybeSingle()

  if (currentRow?.metadata && typeof currentRow.metadata === 'object') {
    baseMetadata = { ...(currentRow.metadata as ProjectMetadata) }
  }

  const nextMetadata: ProjectMetadata = {
    ...baseMetadata,
    boardroom_animation_enabled: enabled,
  }

  const { data, error } = await supabase
    .from('projects')
    .update({ metadata: nextMetadata })
    .eq('id', projectId)
    .select()
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to update project configuration')
  }
  if (!data) {
    throw new Error('Project configuration could not be saved')
  }

  cacheProjectBoardroomConfig(data.id, data.name, enabled)
  return data as Project
}
