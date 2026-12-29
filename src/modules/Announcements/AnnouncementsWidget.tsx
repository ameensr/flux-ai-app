// src/modules/Announcements/AnnouncementsWidget.tsx
// Premium Dashboard widget — shows latest announcements in a glassmorphic card.

import React, { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { useAnnouncementsStore } from './store'
import { PRIORITY_CONFIG, CATEGORY_CONFIG } from './types'
import type { AnnouncementWithMeta } from './types'
import { cn } from '@/lib/utils'
import {
  Megaphone, Pin, ExternalLink, ChevronRight, Paperclip,
  CheckCircle, Clock,
} from 'lucide-react'
import { ROUTES } from '@/lib/routes'
import { DetailModal } from './AnnouncementsPage'

// ── Single Announcement Item ──────────────────────────────────────────────────

function AnnouncementItem({
  announcement,
  onClick,
}: {
  announcement: AnnouncementWithMeta
  onClick: () => void
}) {
  const pCfg = PRIORITY_CONFIG[announcement.priority]
  const cCfg = CATEGORY_CONFIG[announcement.category]
  const isNew = Date.now() - new Date(announcement.publish_date || announcement.created_at).getTime() < 48 * 60 * 60 * 1000

  return (
    <div
      onClick={onClick}
      className="group p-3 rounded-xl transition-all cursor-pointer hover:bg-[var(--hover)]"
      style={{ border: '1px solid var(--border)' }}
    >
      {/* Top row: badges */}
      <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
        {announcement.is_pinned && <Pin className="w-2.5 h-2.5 text-accent-gold" />}
        <span className={cn('text-[8px] px-1.5 py-0.5 rounded-full border font-bold uppercase tracking-widest leading-none', pCfg.color)}>
          {pCfg.label}
        </span>
        <span className={cn('text-[8px] px-1.5 py-0.5 rounded-full border font-bold uppercase tracking-widest leading-none', cCfg.color)}>
          {cCfg.label}
        </span>
        {isNew && (
          <span className="text-[8px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-400 font-bold uppercase leading-none">
            New
          </span>
        )}
      </div>

      {/* Title */}
      <p className="text-xs font-semibold leading-snug line-clamp-1 mb-1" style={{ color: 'var(--text-primary)' }}>
        {announcement.title}
      </p>

      {/* Description */}
      <p className="text-[11px] leading-relaxed line-clamp-2 mb-2" style={{ color: 'var(--text-secondary)' }}>
        {announcement.description}
      </p>

      {/* Footer meta */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
            <Clock className="w-2.5 h-2.5" />
            {new Date(announcement.publish_date || announcement.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {announcement.attachment_url && <Paperclip className="w-2.5 h-2.5" style={{ color: 'var(--text-muted)' }} />}
          {announcement.external_link && <ExternalLink className="w-2.5 h-2.5" style={{ color: 'var(--text-muted)' }} />}
          {announcement.is_acknowledged && <CheckCircle className="w-2.5 h-2.5 text-green-400" />}
        </div>
      </div>
    </div>
  )
}

// ── Widget ────────────────────────────────────────────────────────────────────

export function AnnouncementsWidget() {
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)
  const role = useAppStore((s) => s.role)
  const announcements = useAnnouncementsStore((s) => s.announcements)
  const loading = useAnnouncementsStore((s) => s.loading)
  const fetchForUser = useAnnouncementsStore((s) => s.fetchForUser)
  const markRead = useAnnouncementsStore((s) => s.markRead)
  const markReadBatch = useAnnouncementsStore((s) => s.markReadBatch)
  const acknowledge = useAnnouncementsStore((s) => s.acknowledge)
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<AnnouncementWithMeta | null>(null)
  const hasFetched = useRef(false)
  const markedBatchRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (user?.id && role && !hasFetched.current) {
      hasFetched.current = true
      fetchForUser(role, user.id)
    }
  }, [user?.id, role, fetchForUser])

  // Show max 5 announcements
  const visible = announcements.slice(0, 5)

  // Batch mark visible unread announcements in a single upsert request
  useEffect(() => {
    if (!user?.id || visible.length === 0) return
    const unreadIds = visible
      .filter((a) => !a.is_read && !markedBatchRef.current.has(a.id))
      .map((a) => a.id)
    if (unreadIds.length === 0) return
    unreadIds.forEach((id) => markedBatchRef.current.add(id))
    void markReadBatch(unreadIds, user.id)
  }, [user?.id, visible, markReadBatch])

  const handleOpen = (a: AnnouncementWithMeta) => {
    if (!a.is_read && user?.id) markRead(a.id, user.id)
    setSelectedAnnouncement(a)
  }

  const handleAcknowledge = (id: string) => {
    if (user?.id) acknowledge(id, user.id)
  }

  return (
    <div className="glass-panel rounded-[24px] p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(120, 152, 186, 0.14)', border: '1px solid rgba(120, 152, 186, 0.24)' }}>
            <Megaphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>Announcements</h3>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {announcements.length} active
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate(ROUTES.adminAnnouncements)}
          className="flex items-center gap-1 text-[11px] font-semibold px-3 py-1 rounded-full border transition-all cursor-pointer hover:bg-[var(--hover)]"
          style={{ color: 'var(--accent)', borderColor: 'var(--border)', backgroundColor: 'var(--surface-secondary)' }}
        >
          View All <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
        </div>
      ) : visible.length === 0 ? (
        <div className="text-center py-6">
          <Megaphone className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>No announcements right now.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((a) => (
            <AnnouncementItem
              key={a.id}
              announcement={a}
              onClick={() => handleOpen(a)}
            />
          ))}
        </div>
      )}

      {/* Detail Modal Overlay */}
      {selectedAnnouncement && (
        <DetailModal
          announcement={selectedAnnouncement}
          onClose={() => setSelectedAnnouncement(null)}
          onAcknowledge={handleAcknowledge}
        />
      )}
    </div>
  )
}
