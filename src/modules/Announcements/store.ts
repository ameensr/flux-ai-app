// src/modules/Announcements/store.ts
// Zustand store for announcements — manages both user-facing and admin state.

import { create } from 'zustand'
import type { Announcement, AnnouncementWithMeta } from './types'
import {
  fetchActiveAnnouncements,
  fetchAllAnnouncements,
  fetchUserReadIds,
  fetchUserAckIds,
  markAnnouncementRead,
  markAnnouncementsReadBatch,
  acknowledgeAnnouncement,
  fetchAnnouncementAnalytics,
  fetchAnnouncementReadCounts,
  fetchAnnouncementAckCounts,
  type AnnouncementAnalytics,
} from './service'

interface AnnouncementsState {
  // User-facing
  announcements: AnnouncementWithMeta[]
  readIds: Set<string>
  ackIds: Set<string>
  loading: boolean

  // Admin
  allAnnouncements: Announcement[]
  adminLoading: boolean
  analytics: AnnouncementAnalytics | null
  readCounts: Record<string, number>
  ackCounts: Record<string, number>

  // Actions
  fetchForUser: (userRole: string, userId: string, force?: boolean) => Promise<void>
  fetchForAdmin: () => Promise<void>
  markRead: (announcementId: string, userId: string) => Promise<void>
  markReadBatch: (announcementIds: string[], userId: string) => Promise<void>
  acknowledge: (announcementId: string, userId: string) => Promise<void>
  refreshAnalytics: () => Promise<void>
}

const USER_ANNOUNCEMENTS_TTL_MS = 60_000
let lastUserFetchKey = ''
let lastUserFetchAt = 0
let inFlightUserFetch: { key: string; promise: Promise<void> } | null = null

export const useAnnouncementsStore = create<AnnouncementsState>((set, get) => ({
  announcements: [],
  readIds: new Set(),
  ackIds: new Set(),
  loading: false,

  allAnnouncements: [],
  adminLoading: false,
  analytics: null,
  readCounts: {},
  ackCounts: {},

  fetchForUser: async (userRole, userId, force = false) => {
    const key = `${userRole}:${userId}`
    if (!force && lastUserFetchKey === key && Date.now() - lastUserFetchAt < USER_ANNOUNCEMENTS_TTL_MS) {
      return
    }
    if (inFlightUserFetch?.key === key) {
      return inFlightUserFetch.promise
    }

    const promise = (async () => {
      // Only show initial spinner when no cached announcements are loaded
      if (get().announcements.length === 0) set({ loading: true })
      try {
        const [announcements, readIds, ackIds] = await Promise.all([
          fetchActiveAnnouncements(userRole),
          fetchUserReadIds(userId),
          fetchUserAckIds(userId),
        ])
        // Enrich with read/ack status
        const enriched = announcements.map(a => ({
          ...a,
          is_read: readIds.has(a.id),
          is_acknowledged: ackIds.has(a.id),
        }))
        lastUserFetchKey = key
        lastUserFetchAt = Date.now()
        set({ announcements: enriched, readIds, ackIds, loading: false })
      } catch {
        set({ loading: false })
      } finally {
        if (inFlightUserFetch?.key === key) inFlightUserFetch = null
      }
    })()

    inFlightUserFetch = { key, promise }
    return promise
  },

  fetchForAdmin: async () => {
    set({ adminLoading: true })
    try {
      const [all, analytics, readCounts, ackCounts] = await Promise.all([
        fetchAllAnnouncements(),
        fetchAnnouncementAnalytics(),
        fetchAnnouncementReadCounts(),
        fetchAnnouncementAckCounts(),
      ])
      set({ allAnnouncements: all, analytics, readCounts, ackCounts, adminLoading: false })
    } catch {
      set({ adminLoading: false })
    }
  },

  markRead: async (announcementId, userId) => {
    await markAnnouncementRead(announcementId, userId)
    const readIds = new Set(get().readIds)
    readIds.add(announcementId)
    set({
      readIds,
      announcements: get().announcements.map(a =>
        a.id === announcementId ? { ...a, is_read: true } : a
      ),
    })
  },

  markReadBatch: async (announcementIds, userId) => {
    if (announcementIds.length === 0) return
    await markAnnouncementsReadBatch(announcementIds, userId)
    const readIds = new Set(get().readIds)
    const markedSet = new Set(announcementIds)
    announcementIds.forEach(id => readIds.add(id))
    set({
      readIds,
      announcements: get().announcements.map(a =>
        markedSet.has(a.id) ? { ...a, is_read: true } : a
      ),
    })
  },

  acknowledge: async (announcementId, userId) => {
    await acknowledgeAnnouncement(announcementId, userId)
    const ackIds = new Set(get().ackIds)
    ackIds.add(announcementId)
    set({
      ackIds,
      announcements: get().announcements.map(a =>
        a.id === announcementId ? { ...a, is_acknowledged: true } : a
      ),
    })
  },

  refreshAnalytics: async () => {
    const [analytics, readCounts, ackCounts] = await Promise.all([
      fetchAnnouncementAnalytics(),
      fetchAnnouncementReadCounts(),
      fetchAnnouncementAckCounts(),
    ])
    set({ analytics, readCounts, ackCounts })
  },
}))
