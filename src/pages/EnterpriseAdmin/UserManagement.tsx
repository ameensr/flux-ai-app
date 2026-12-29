// src/pages/EnterpriseAdmin/UserManagement.tsx
import React, { useEffect, useState, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase, SUPABASE_URL } from '@/lib/supabase'
import { GlassCard } from '@/components/ui/GlassCard'
import { useToast } from '@/hooks/use-toast'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { cn } from '@/lib/utils'
import {
  Users, Search, RefreshCw, MoreVertical, Eye, EyeOff, Edit2,
  KeyRound, UserCog, UserX, Trash2, UserCheck, ChevronUp, ChevronDown, Clock, Save, X,
  AlertTriangle, FolderKanban, FileText, Loader2, ShieldAlert, Check, Mail,
} from 'lucide-react'
import type { EnterpriseUser, EnterpriseRole, Department, Plan, UserStatus } from './types'
import { STATUS_CONFIG, PLAN_CONFIG } from './types'
import { useAppStore } from '@/store/useAppStore'

type SortKey = 'full_name' | 'email' | 'role' | 'status' | 'created_at' | 'last_login_at'
type SortDir = 'asc' | 'desc'

const ADMIN_PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { id: 'number', label: 'One number', test: (p: string) => /\d/.test(p) },
  { id: 'special', label: 'One special character', test: (p: string) => /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\\/~`]/.test(p) },
]

function Avatar({ user }: { user: EnterpriseUser }) {
  const initials = (user.full_name || user.email).slice(0, 2).toUpperCase()
  return (
    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-gold/20 to-accent-gold/5 border border-accent-gold/20 flex items-center justify-center shrink-0 text-xs font-bold text-accent-gold">
      {initials}
    </div>
  )
}

function StatusBadge({ status }: { status: UserStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.inactive
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-widest', cfg.color)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  )
}

function ActionMenu({
  user,
  onAction,
  canManagePasswords,
}: {
  user: EnterpriseUser
  onAction: (action: string, user: EnterpriseUser) => void
  canManagePasswords: boolean
}) {
  const [open, setOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const buttonRef = React.useRef<HTMLButtonElement>(null)

  const actions = [
    { id: 'change_role', label: 'Change Role', icon: UserCog },
    ...(canManagePasswords
      ? [
          { id: 'change_password', label: 'Change Password', icon: KeyRound },
          { id: 'reset_password', label: 'Reset Password', icon: Mail },
        ]
      : []),
    { id: 'change_status', label: user.status === 'active' ? 'Disable User' : 'Enable User', icon: user.status === 'active' ? UserX : UserCheck },
    { id: 'delete', label: 'Delete User', icon: Trash2, danger: true },
  ]

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const dropUp = spaceBelow < 220
      setMenuPos({
        top: dropUp ? rect.top - (actions.length * 40 + 8) : rect.bottom + 4,
        left: Math.max(8, rect.right - 192),
      })
    }
    setOpen(v => !v)
  }

  // Close on scroll so the menu doesn't float away from its anchor
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('scroll', close, true)
    return () => window.removeEventListener('scroll', close, true)
  }, [open])

  return (
    <>
      <button
        ref={buttonRef}
        onClick={handleOpen}
        className="p-2 rounded-xl hover:bg-white/5 text-text-muted hover:text-white transition-all"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open && createPortal(
        <>
          {/* backdrop */}
          <div
            className="fixed inset-0"
            style={{ zIndex: 9998 }}
            onClick={() => setOpen(false)}
          />
          {/* menu */}
          <div
            className="fixed w-48 py-1 rounded-xl border shadow-2xl"
            style={{
              zIndex: 9999,
              top: menuPos.top,
              left: menuPos.left,
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border)',
            }}
          >
            {actions.map(a => (
              <button
                key={a.id}
                onClick={(e) => { e.stopPropagation(); setOpen(false); onAction(a.id, user) }}
                className={cn(
                  'flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-medium transition-colors hover:bg-white/5',
                  (a as any).danger ? 'text-red-400 hover:text-red-300' : 'text-text-secondary hover:text-white'
                )}
              >
                <a.icon className="w-3.5 h-3.5" />
                {a.label}
              </button>
            ))}
          </div>
        </>,
        document.body
      )}
    </>
  )
}

// ── Delete User Modal (dependency notes for admins) ───────────────────────────

type UserDeleteDependencies = {
  ownedProjects: { id: string; name: string; project_code: string | null }[]
  leadProjects: { id: string; name: string; project_code: string | null }[]
  memberProjects: { id: string; name: string; project_role: string }[]
  createdProjects: { id: string; name: string }[]
  weeklyReportsCount: number
  supportLogsCount: number
  releaseLogsCount: number
}

type MembershipRow = {
  project_role: string
  project: { id: string; name: string; project_code: string | null } | null
}

async function fetchUserDeleteDependencies(userId: string): Promise<UserDeleteDependencies> {
  const empty: UserDeleteDependencies = {
    ownedProjects: [],
    leadProjects: [],
    memberProjects: [],
    createdProjects: [],
    weeklyReportsCount: 0,
    supportLogsCount: 0,
    releaseLogsCount: 0,
  }

  const [membershipsRes, createdRes, weeklyRes, supportRes, releaseRes] = await Promise.all([
    supabase
      .from('project_members')
      .select('project_role, project:projects(id, name, project_code)')
      .eq('user_id', userId),
    supabase
      .from('projects')
      .select('id, name')
      .eq('created_by', userId),
    supabase
      .from('weekly_reports')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('daily_support_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('daily_release_testing_status')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
  ])

  const ownedProjects: UserDeleteDependencies['ownedProjects'] = []
  const leadProjects: UserDeleteDependencies['leadProjects'] = []
  const memberProjects: UserDeleteDependencies['memberProjects'] = []

  for (const row of (membershipsRes.data || []) as unknown as MembershipRow[]) {
    const p = row.project
    if (!p?.id) continue
    if (row.project_role === 'owner') {
      ownedProjects.push({ id: p.id, name: p.name, project_code: p.project_code })
    } else if (row.project_role === 'lead') {
      leadProjects.push({ id: p.id, name: p.name, project_code: p.project_code })
    } else {
      memberProjects.push({ id: p.id, name: p.name, project_role: row.project_role })
    }
  }

  return {
    ownedProjects,
    leadProjects,
    memberProjects,
    createdProjects: (createdRes.data || []) as { id: string; name: string }[],
    weeklyReportsCount: weeklyRes.count ?? 0,
    supportLogsCount: supportRes.count ?? 0,
    releaseLogsCount: releaseRes.count ?? 0,
  }
}

function DeleteUserModal({
  user,
  onClose,
  onDeleted,
}: {
  user: EnterpriseUser
  onClose: () => void
  onDeleted: (userId: string) => void
}) {
  useBodyScrollLock(true)
  const { toast } = useToast()
  const [loadingDeps, setLoadingDeps] = useState(true)
  const [deps, setDeps] = useState<UserDeleteDependencies | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoadingDeps(true)
      try {
        const data = await fetchUserDeleteDependencies(user.id)
        if (!cancelled) setDeps(data)
      } catch {
        if (!cancelled) setDeps(null)
      } finally {
        if (!cancelled) setLoadingDeps(false)
      }
    })()
    return () => { cancelled = true }
  }, [user.id])

  const notes = useMemo(() => {
    if (!deps) return [] as { tone: 'danger' | 'warn' | 'info'; text: string }[]
    const items: { tone: 'danger' | 'warn' | 'info'; text: string }[] = []

    for (const p of deps.ownedProjects) {
      const code = p.project_code ? ` (${p.project_code})` : ''
      items.push({
        tone: 'danger',
        text: `This user is currently a Project Owner of "${p.name}"${code}.`,
      })
    }
    for (const p of deps.leadProjects) {
      const code = p.project_code ? ` (${p.project_code})` : ''
      items.push({
        tone: 'warn',
        text: `This user is a Project Lead on "${p.name}"${code}.`,
      })
    }
    if (deps.memberProjects.length > 0) {
      const names = deps.memberProjects.slice(0, 5).map(p => p.name).join(', ')
      const more = deps.memberProjects.length > 5 ? ` +${deps.memberProjects.length - 5} more` : ''
      items.push({
        tone: 'info',
        text: `Member of ${deps.memberProjects.length} project(s): ${names}${more}.`,
      })
    }
    for (const p of deps.createdProjects) {
      // Avoid duplicate if already listed as owner
      if (deps.ownedProjects.some(o => o.id === p.id)) continue
      items.push({
        tone: 'warn',
        text: `Created project "${p.name}" (may still be linked as creator).`,
      })
    }
    if (deps.weeklyReportsCount > 0) {
      items.push({
        tone: 'info',
        text: `${deps.weeklyReportsCount} QA Weekly Report(s) linked to this user will be removed.`,
      })
    }
    if (deps.supportLogsCount > 0) {
      items.push({
        tone: 'info',
        text: `${deps.supportLogsCount} Daily Support Log row(s) linked to this user will be removed.`,
      })
    }
    if (deps.releaseLogsCount > 0) {
      items.push({
        tone: 'info',
        text: `${deps.releaseLogsCount} Release Testing Log row(s) linked to this user will be removed.`,
      })
    }

    if (items.length === 0) {
      items.push({
        tone: 'info',
        text: 'No project ownership or major linked data found for this user.',
      })
    }

    return items
  }, [deps])

  const handleConfirmDelete = async () => {
    setDeleting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        throw new Error('Your session has expired. Please refresh the page or sign in again.')
      }
      const resp = await fetch(
        `${SUPABASE_URL}/functions/v1/admin-permissions?action=delete_user&user_id=${encodeURIComponent(user.id)}`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ user_id: user.id }),
        }
      )
      const result = await resp.json()
      if (!resp.ok) throw new Error(result.error ?? 'Delete failed')
      toast({
        title: 'User Deleted',
        description: `${user.full_name || user.email} has been permanently removed.`,
      })
      onDeleted(user.id)
      onClose()
    } catch (e: unknown) {
      toast({ variant: 'destructive', title: 'Failed to delete user', description: e instanceof Error ? e.message : String(e) })
    } finally {
      setDeleting(false)
    }
  }

  const toneStyles = {
    danger: { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.25)', color: '#f87171' },
    warn: { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.25)', color: '#fbbf24' },
    info: { bg: 'var(--hover)', border: 'var(--border)', color: 'var(--text-secondary)' },
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--overlay)' }}
      onClick={deleting ? undefined : onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 16 }}
        transition={{ duration: 0.2 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-user-title"
      >
        <div className="p-6 pb-4">
          <div className="flex items-start gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(239,68,68,0.12)' }}
            >
              <ShieldAlert className="w-5 h-5 text-red-400" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 id="delete-user-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Delete User?
              </h3>
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                {user.full_name || user.email}
                {user.full_name ? ` · ${user.email}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="p-1.5 rounded-lg transition-all disabled:opacity-50"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="rounded-xl px-3 py-2.5 mb-4 text-xs leading-relaxed"
            style={{
              background: 'rgba(239,68,68,0.06)',
              border: '1px solid rgba(239,68,68,0.18)',
              color: 'var(--text-secondary)',
            }}
          >
            This action is permanent. The auth account, profile, and linked memberships will be removed.
          </div>

          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Dependency notes
            </p>
          </div>

          {loadingDeps ? (
            <div className="flex items-center justify-center gap-2 py-8" style={{ color: 'var(--text-muted)' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Checking linked projects & data…</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 mb-1">
              {notes.map((note, i) => {
                const s = toneStyles[note.tone]
                return (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-xs leading-relaxed"
                    style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.color }}
                  >
                    {note.tone === 'danger' || note.tone === 'warn' ? (
                      <FolderKanban className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{note.text}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div
          className="flex gap-2 px-6 py-4"
          style={{ borderTop: '1px solid var(--border)', background: 'var(--hover)' }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="flex-1 py-2.5 rounded-xl text-xs font-medium transition hover:opacity-80 disabled:opacity-50"
            style={{
              background: 'var(--surface-elevated)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleting || loadingDeps}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition hover:opacity-90 flex items-center justify-center gap-1.5 disabled:opacity-60 bg-red-500 text-white"
          >
            {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            {deleting ? 'Deleting…' : 'Delete User'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Change Password Modal (admin / super_admin) ───────────────────────────────

function ChangePasswordModal({
  user,
  onClose,
}: {
  user: EnterpriseUser
  onClose: () => void
}) {
  useBodyScrollLock(true)
  const { toast } = useToast()
  const actorRole = useAppStore(s => s.role)

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [step, setStep] = useState<'form' | 'confirm'>('form')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})

  const allRulesPassed = useMemo(
    () => ADMIN_PASSWORD_RULES.every(r => r.test(password)),
    [password],
  )

  const canProceed = allRulesPassed && password === confirm && password.length > 0

  const validate = () => {
    const next: { password?: string; confirm?: string } = {}
    if (!allRulesPassed) next.password = 'Password does not meet requirements'
    if (password !== confirm) next.confirm = 'Passwords do not match'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setStep('confirm')
  }

  const handleConfirmChange = async () => {
    if (!canProceed || saving) return

    // Client-side privilege mirror of edge rules
    if (user.role === 'super_admin' && actorRole !== 'super_admin') {
      toast({
        variant: 'destructive',
        title: 'Not allowed',
        description: 'Only a Super Admin can change a Super Admin password.',
      })
      return
    }

    setSaving(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        throw new Error('Your session has expired. Please refresh the page or sign in again.')
      }
      const resp = await fetch(
        `${SUPABASE_URL}/functions/v1/admin-permissions?action=change_user_password`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ user_id: user.id, password }),
        },
      )
      const result = await resp.json()
      if (!resp.ok) throw new Error(result.error ?? 'Failed to change password')

      toast({
        title: 'Password Updated',
        description: `Password changed for ${user.full_name || user.email}.`,
      })
      onClose()
    } catch (e: unknown) {
      toast({ variant: 'destructive', title: 'Failed to change password', description: e instanceof Error ? e.message : String(e) })
      setStep('form')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--overlay)' }}
      onClick={saving ? undefined : onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 16 }}
        transition={{ duration: 0.2 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
      >
        <div className="p-6 pb-4">
          <div className="flex items-start gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }}
            >
              <KeyRound className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            </div>
            <div className="min-w-0 flex-1">
              <h3
                id="change-password-title"
                className="text-base font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {step === 'form' ? 'Change Password' : 'Confirm Password Change'}
              </h3>
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                {user.full_name || user.email}
                {user.full_name ? ` · ${user.email}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="p-1.5 rounded-lg transition-all disabled:opacity-50"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {step === 'form' ? (
            <form onSubmit={handleContinue} className="space-y-4">
              <div
                className="rounded-xl px-3 py-2.5 text-xs leading-relaxed"
                style={{
                  background: 'color-mix(in srgb, var(--accent) 8%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--accent) 20%, transparent)',
                  color: 'var(--text-secondary)',
                }}
              >
                Set a new password for this user. They can sign in with it immediately. Available to Super Admin and Admin only.
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setErrors({}) }}
                    autoComplete="new-password"
                    className="w-full rounded-xl px-3 py-2.5 pr-10 text-sm outline-none border"
                    style={{
                      background: 'var(--input-bg)',
                      borderColor: errors.password ? 'rgba(239,68,68,0.45)' : 'var(--border)',
                      color: 'var(--text-primary)',
                    }}
                    placeholder="Enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-[11px] text-red-400">{errors.password}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirm}
                    onChange={e => { setConfirm(e.target.value); setErrors({}) }}
                    autoComplete="new-password"
                    className="w-full rounded-xl px-3 py-2.5 pr-10 text-sm outline-none border"
                    style={{
                      background: 'var(--input-bg)',
                      borderColor: errors.confirm ? 'rgba(239,68,68,0.45)' : 'var(--border)',
                      color: 'var(--text-primary)',
                    }}
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.confirm && (
                  <p className="text-[11px] text-red-400">{errors.confirm}</p>
                )}
              </div>

              {password && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ADMIN_PASSWORD_RULES.map(rule => {
                    const passed = rule.test(password)
                    return (
                      <div key={rule.id} className="flex items-center gap-2">
                        {passed
                          ? <Check className="w-3.5 h-3.5 text-emerald-400" />
                          : <X className="w-3.5 h-3.5 text-red-400" />}
                        <span
                          className="text-[11px]"
                          style={{ color: passed ? 'var(--text-secondary)' : 'var(--text-muted)' }}
                        >
                          {rule.label}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </form>
          ) : (
            <div className="space-y-3">
              <div
                className="rounded-xl px-3 py-3 text-xs leading-relaxed flex items-start gap-2.5"
                style={{
                  background: 'rgba(245,158,11,0.08)',
                  border: '1px solid rgba(245,158,11,0.25)',
                  color: '#fbbf24',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  You are about to permanently change the login password for{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {user.full_name || user.email}
                  </strong>
                  . Their current password will stop working immediately.
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Share the new password with the user through a secure channel. This action cannot be undone.
              </p>
            </div>
          )}
        </div>

        <div
          className="flex gap-2 px-6 py-4"
          style={{ borderTop: '1px solid var(--border)', background: 'var(--hover)' }}
        >
          {step === 'form' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium transition hover:opacity-80"
                style={{
                  background: 'var(--surface-elevated)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleContinue}
                disabled={!canProceed}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition hover:opacity-90 flex items-center justify-center gap-1.5 disabled:opacity-40"
                style={{
                  background: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                Continue
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('form')}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium transition hover:opacity-80 disabled:opacity-50"
                style={{
                  background: 'var(--surface-elevated)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleConfirmChange}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition hover:opacity-90 flex items-center justify-center gap-1.5 disabled:opacity-60"
                style={{
                  background: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                {saving ? 'Updating…' : 'Confirm Change'}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Change Role Modal ─────────────────────────────────────────────────────────
function ChangeRoleModal({
  user,
  roles,
  onClose,
  onSaved,
}: {
  user: EnterpriseUser
  roles: EnterpriseRole[]
  onClose: () => void
  onSaved: (userId: string, newRole: string) => void
}) {
  useBodyScrollLock(true)
  const { toast } = useToast()
  const [selectedRole, setSelectedRole] = useState(user.role)
  const [saving, setSaving] = useState(false)

  const sortedRoles = [...roles].sort((a, b) => a.priority - b.priority)

  const handleSave = async () => {
    if (selectedRole === user.role) { onClose(); return }
    setSaving(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error('Session expired. Please sign in again.')
      const resp = await fetch(
        `${SUPABASE_URL}/functions/v1/admin-permissions?action=update_user_role`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ user_id: user.id, role: selectedRole }),
        }
      )
      const result = await resp.json()
      if (!resp.ok) throw new Error(result.error ?? 'Failed to update role')
      toast({ title: 'Role Updated', description: `${user.full_name || user.email} → ${selectedRole}` })
      onSaved(user.id, selectedRole)
      onClose()
    } catch (e: unknown) {
      toast({ variant: 'destructive', title: 'Failed to update role', description: e instanceof Error ? e.message : String(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--overlay)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 16 }}
        transition={{ duration: 0.2 }}
        onClick={e => e.stopPropagation()}
        className="glass-panel p-6 w-full max-w-sm"
        style={{ backgroundColor: 'var(--surface-elevated)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-white">Change Role</h3>
            <p className="text-xs text-text-muted mt-0.5">{user.full_name || user.email}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 text-text-muted hover:text-white transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current role */}
        <div className="mb-4 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between">
          <span className="text-xs text-text-muted">Current role</span>
          <span className="text-xs font-bold text-white capitalize">{user.role}</span>
        </div>

        {/* Role list */}
        <div className="space-y-2 mb-5 max-h-64 overflow-y-auto pr-1">
          {sortedRoles.map(role => {
            const isSelected = selectedRole === role.role_key
            const isCurrent = user.role === role.role_key
            return (
              <button
                key={role.id}
                onClick={() => setSelectedRole(role.role_key)}
                className={cn(
                  'w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all duration-200',
                  isSelected
                    ? 'border-accent-gold/40 bg-accent-gold/8 ring-1 ring-accent-gold/30'
                    : 'border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.04]'
                )}
              >
                <div className="min-w-0">
                  <p className={cn('text-sm font-semibold truncate', isSelected ? 'text-accent-gold' : 'text-white')}>
                    {role.role_name}
                  </p>
                  {role.description && (
                    <p className="text-[10px] text-text-muted mt-0.5 truncate">{role.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-3">
                  {isCurrent && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-text-muted uppercase tracking-widest">
                      Current
                    </span>
                  )}
                  {isSelected && (
                    <div className="w-4 h-4 rounded-full bg-accent-gold flex items-center justify-center">
                      <UserCheck className="w-2.5 h-2.5 text-background" />
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-white/10 text-text-muted hover:text-white text-sm font-bold transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || selectedRole === user.role}
            className="flex-1 py-2.5 rounded-xl bg-accent-gold text-background text-sm font-bold hover:opacity-90 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
          >
            {saving
              ? <div className="w-4 h-4 border-2 border-background/30 border-t-background rounded-full animate-spin" />
              : <Save className="w-4 h-4" />
            }
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export function UserManagement() {
  const { toast } = useToast()
  const actorRole = useAppStore(s => s.role)
  const canManagePasswords = actorRole === 'admin' || actorRole === 'super_admin'
  const [users, setUsers] = useState<EnterpriseUser[]>([])
  const [roles, setRoles] = useState<EnterpriseRole[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterRole, setFilterRole] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterDept, setFilterDept] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('created_at')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [page, setPage] = useState(0)
  const PAGE_SIZE = 10

  // Change role modal state
  const [roleModalUser, setRoleModalUser] = useState<EnterpriseUser | null>(null)
  const [deleteModalUser, setDeleteModalUser] = useState<EnterpriseUser | null>(null)
  const [passwordModalUser, setPasswordModalUser] = useState<EnterpriseUser | null>(null)

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      // Try with teams join first; fall back without it if migration 031 hasn't run yet
      let usersData: EnterpriseUser[] | null = null
      let usersError: { message: string } | null = null

      const withTeams = await supabase.from('profiles').select(`
        id, email, full_name, employee_id, avatar_url, role, status,
        last_login_at, created_at, department_id, plan_id, team_id,
        departments(name), plans(plan_name), teams(name)
      `).order('created_at', { ascending: false })

      if (withTeams.error) {
        // teams table may not exist yet — retry without it
        const withoutTeams = await supabase.from('profiles').select(`
          id, email, full_name, employee_id, avatar_url, role, status,
          last_login_at, created_at, department_id, plan_id,
          departments(name), plans(plan_name)
        `).order('created_at', { ascending: false })
        usersData = (withoutTeams.data ?? []) as unknown as EnterpriseUser[]
        usersError = withoutTeams.error
      } else {
        usersData = (withTeams.data ?? []) as unknown as EnterpriseUser[]
      }

      const [{ data: rolesData }, { data: deptsData }] = await Promise.all([
        supabase.from('roles').select('*').order('priority'),
        supabase.from('departments').select('*').order('name'),
      ])

      if (usersError) throw usersError

      // Enrich last_login_at with real data from login_events
      const userIds = (usersData ?? []).map((u) => u.id)
      let lastLogins: Record<string, string> = {}
      if (userIds.length > 0) {
        const { data: loginData } = await supabase
          .from('login_events')
          .select('user_id, created_at')
          .in('user_id', userIds)
          .eq('event_type', 'sign_in')
          .order('created_at', { ascending: false })
      if (loginData) {
        for (const row of loginData as { user_id: string; created_at: string }[]) {
            if (!lastLogins[row.user_id]) lastLogins[row.user_id] = row.created_at
          }
        }
      }

      setUsers((usersData ?? []).map((u) => ({
        ...u,
        last_login_at: lastLogins[u.id] || u.last_login_at || null,
        department_name: (u as unknown as { departments?: { name: string } }).departments?.name ?? null,
        plan_name: (u as unknown as { plans?: { plan_name: string } }).plans?.plan_name ?? null,
        team_name: (u as unknown as { teams?: { name: string } }).teams?.name ?? null,
      })))
      setRoles(rolesData ?? [])
      setDepartments(deptsData ?? [])
    } catch (e: unknown) {
      toast({ variant: 'destructive', title: 'Failed to load users', description: e instanceof Error ? e.message : String(e) })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { fetchAll() }, [fetchAll])

  const handleAction = async (action: string, user: EnterpriseUser) => {
    if (action === 'change_role') {
      setRoleModalUser(user)
    } else if (action === 'change_status') {
      const newStatus: UserStatus = user.status === 'active' ? 'inactive' : 'active'
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token) throw new Error('Session expired. Please sign in again.')
        const resp = await fetch(
          `${SUPABASE_URL}/functions/v1/admin-permissions?action=update_user_status`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ user_id: user.id, status: newStatus }),
          }
        )
        const result = await resp.json()
        if (!resp.ok) throw new Error(result.error ?? 'Failed to update status')
        setUsers(prev => prev.map(u => u.id === user.id ? { ...u, status: newStatus } : u))
        toast({ title: 'Status Updated', description: `${user.full_name || user.email} is now ${newStatus}.` })
      } catch (e: unknown) {
        toast({ variant: 'destructive', title: 'Failed', description: e instanceof Error ? e.message : String(e) })
      }
    } else if (action === 'delete') {
      setDeleteModalUser(user)
    } else if (action === 'change_password') {
      if (!canManagePasswords) {
        toast({
          variant: 'destructive',
          title: 'Not allowed',
          description: 'Only Super Admin and Admin can change user passwords.',
        })
        return
      }
      if (user.role === 'super_admin' && actorRole !== 'super_admin') {
        toast({
          variant: 'destructive',
          title: 'Not allowed',
          description: 'Only a Super Admin can change a Super Admin password.',
        })
        return
      }
      setPasswordModalUser(user)
    } else if (action === 'reset_password') {
      if (!canManagePasswords) {
        toast({
          variant: 'destructive',
          title: 'Not allowed',
          description: 'Only Super Admin and Admin can send password reset emails.',
        })
        return
      }
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
          redirectTo: `${window.location.origin}/reset-password`,
        })
        if (error) throw error
        toast({
          title: 'Password Reset Email Sent',
          description: `A reset link was sent to ${user.email}.`,
        })
      } catch (e: unknown) {
        toast({ variant: 'destructive', title: 'Failed to send reset email', description: e instanceof Error ? e.message : String(e) })
      }
    }
  }

  const handleRoleSaved = (userId: string, newRole: string) => {
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u))
  }

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
    setPage(0)
  }

  const uniqueRoles = useMemo(() => [...new Set(users.map(u => u.role))].sort(), [users])

  const filtered = useMemo(() => {
    let list = [...users]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(u =>
        (u.full_name ?? '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.employee_id ?? '').toLowerCase().includes(q)
      )
    }
    if (filterRole) list = list.filter(u => u.role === filterRole)
    if (filterStatus) list = list.filter(u => u.status === filterStatus)
    if (filterDept) list = list.filter(u => u.department_id === filterDept)
    list.sort((a, b) => {
      const av = (a as unknown as Record<string, unknown>)[sortKey] ?? ''
      const bv = (b as unknown as Record<string, unknown>)[sortKey] ?? ''
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av))
    })
    return list
  }, [users, search, filterRole, filterStatus, filterDept, sortKey, sortDir])

  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)

  const SortIcon = ({ k }: { k: SortKey }) => sortKey === k
    ? (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)
    : <ChevronUp className="w-3 h-3 opacity-20" />

  const stats = useMemo(() => ({
    total: users.length,
    active: users.filter(u => u.status === 'active').length,
    suspended: users.filter(u => u.status === 'suspended').length,
    pending: users.filter(u => u.status === 'pending').length,
  }), [users])

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Users', value: stats.total, icon: Users, color: 'text-white' },
          { label: 'Active', value: stats.active, icon: UserCheck, color: 'text-emerald-400' },
          { label: 'Suspended', value: stats.suspended, icon: UserX, color: 'text-red-400' },
          { label: 'Pending', value: stats.pending, icon: Clock, color: 'text-yellow-400' },
        ].map(s => (
          <GlassCard key={s.label} hoverEffect={false} className="py-5 flex flex-col items-center gap-2">
            <s.icon className={cn('w-5 h-5', s.color)} />
            <span className="text-2xl font-bold text-white">{s.value}</span>
            <span className="text-[10px] uppercase tracking-widest text-text-muted">{s.label}</span>
          </GlassCard>
        ))}
      </div>

      <GlassCard hoverEffect={false}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-accent-gold" /> All Users
          </h3>
          <button onClick={fetchAll} className="p-2 rounded-xl hover:bg-white/5 text-text-muted hover:text-white transition-all self-end sm:self-auto">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0) }}
              placeholder="Search name, email, ID…"
              className="field-input pl-9 h-10 text-sm"
            />
          </div>
          <select value={filterRole} onChange={e => { setFilterRole(e.target.value); setPage(0) }} className="field-input h-10 text-sm w-36">
            <option value="">All Roles</option>
            {uniqueRoles.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(0) }} className="field-input h-10 text-sm w-36">
            <option value="">All Status</option>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select value={filterDept} onChange={e => { setFilterDept(e.target.value); setPage(0) }} className="field-input h-10 text-sm w-40">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-6 h-6 border-2 border-accent-gold/30 border-t-accent-gold rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto -mx-6 px-6">
              <table className="w-full text-sm min-w-[800px]">
                <thead>
                  <tr className="border-b border-white/5">
                    {[
                      { key: 'full_name' as SortKey, label: 'User' },
                      { key: 'role' as SortKey, label: 'Role' },
                      { key: 'status' as SortKey, label: 'Status' },
                    ].map(col => (
                      <th key={col.key} className="text-left py-3 pr-4 text-text-muted font-semibold text-[10px] uppercase tracking-widest">
                        <button onClick={() => handleSort(col.key)} className="flex items-center gap-1 hover:text-white transition-colors">
                          {col.label} <SortIcon k={col.key} />
                        </button>
                      </th>
                    ))}
                    <th className="text-left py-3 pr-4 text-text-muted font-semibold text-[10px] uppercase tracking-widest">Department</th>
                    <th className="text-left py-3 pr-4 text-text-muted font-semibold text-[10px] uppercase tracking-widest">Team</th>
                    <th className="text-left py-3 pr-4 text-text-muted font-semibold text-[10px] uppercase tracking-widest">Plan</th>
                    <th className="text-left py-3 pr-4 text-text-muted font-semibold text-[10px] uppercase tracking-widest">
                      <button onClick={() => handleSort('last_login_at')} className="flex items-center gap-1 hover:text-white transition-colors">
                        Last Login <SortIcon k="last_login_at" />
                      </button>
                    </th>
                    <th className="text-right py-3 text-text-muted font-semibold text-[10px] uppercase tracking-widest">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.03]">
                  {paginated.length === 0 ? (
                    <tr><td colSpan={8} className="text-center py-16 text-text-muted">No users found</td></tr>
                  ) : paginated.map((user, i) => (
                    <motion.tr
                      key={user.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="group hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-4 pr-4">
                        <div className="flex items-center gap-3">
                          <Avatar user={user} />
                          <div className="min-w-0">
                            <p className="text-white font-semibold truncate">{user.full_name || '—'}</p>
                            <p className="text-text-muted text-xs truncate">{user.email}</p>
                            {user.employee_id && <p className="text-text-muted text-[10px]">#{user.employee_id}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 pr-4">
                        {/* Inline role badge — click to open change role modal */}
                        <button
                          onClick={() => setRoleModalUser(user)}
                          className="group/role flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 hover:border-accent-gold/40 hover:bg-accent-gold/5 transition-all"
                          title="Click to change role"
                        >
                          <span className="text-xs font-bold text-white capitalize group-hover/role:text-accent-gold transition-colors">
                            {user.role}
                          </span>
                          <UserCog className="w-3 h-3 text-text-muted group-hover/role:text-accent-gold transition-colors" />
                        </button>
                      </td>
                      <td className="py-4 pr-4"><StatusBadge status={user.status} /></td>
                      <td className="py-4 pr-4 text-text-secondary text-xs">{user.department_name || '—'}</td>
                      <td className="py-4 pr-4">
                        {(user as any).team_name ? (
                          <span className="px-2.5 py-1 rounded-lg bg-accent-gold/10 border border-accent-gold/20 text-accent-gold text-xs font-bold">
                            {(user as any).team_name}
                          </span>
                        ) : <span className="text-text-muted text-xs">—</span>}
                      </td>
                      <td className="py-4 pr-4">
                        {user.plan_name ? (
                          <span className={cn('px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-widest', PLAN_CONFIG[user.plan_name.toLowerCase()]?.color ?? 'text-text-muted bg-white/5 border-white/10')}>
                            {user.plan_name}
                          </span>
                        ) : <span className="text-text-muted text-xs">—</span>}
                      </td>
                      <td className="py-4 pr-4 text-text-muted text-xs">
                        {user.last_login_at
                          ? new Date(user.last_login_at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
                          : 'Never'}
                      </td>
                      <td className="py-4 text-right">
                        <ActionMenu
                          user={user}
                          onAction={handleAction}
                          canManagePasswords={canManagePasswords}
                        />
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-4 border-t border-white/5">
                <span className="text-xs text-text-muted">
                  {filtered.length} users · Page {page + 1} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-white/10 text-text-muted hover:text-white hover:border-white/20 disabled:opacity-30 transition-all"
                  >
                    Prev
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-white/10 text-text-muted hover:text-white hover:border-white/20 disabled:opacity-30 transition-all"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </GlassCard>

      {/* Change Role Modal */}
      <AnimatePresence>
        {roleModalUser && (
          <ChangeRoleModal
            user={roleModalUser}
            roles={roles}
            onClose={() => setRoleModalUser(null)}
            onSaved={handleRoleSaved}
          />
        )}
      </AnimatePresence>

      {/* Delete User Modal — dependency notes for admins */}
      <AnimatePresence>
        {deleteModalUser && (
          <DeleteUserModal
            user={deleteModalUser}
            onClose={() => setDeleteModalUser(null)}
            onDeleted={(userId) => setUsers(prev => prev.filter(u => u.id !== userId))}
          />
        )}
      </AnimatePresence>

      {/* Change Password Modal — Super Admin / Admin only */}
      <AnimatePresence>
        {passwordModalUser && (
          <ChangePasswordModal
            user={passwordModalUser}
            onClose={() => setPasswordModalUser(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
