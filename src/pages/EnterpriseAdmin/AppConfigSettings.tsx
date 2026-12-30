// src/pages/EnterpriseAdmin/AppConfigSettings.tsx
// Super Admin configuration for app-wide features

import React, { Suspense, lazy, useEffect, useState } from 'react'
import { GlassCard } from '@/components/ui/GlassCard'
import { cn } from '@/lib/utils'
import {
  useAppConfigStore,
  WEATHER_MODES,
  WEATHER_QUALITIES,
  type WeatherMode,
  type WeatherQuality,
} from '@/store/useAppConfigStore'
import { useMaintenanceStore, type MaintenanceType } from '@/store/useMaintenanceStore'
import { usePandaConfigStore, type PandaFeatureToggles } from '@/components/LazyPanda/pandaConfig'
import { supabase } from '@/lib/supabase'
import { toast } from '@/hooks/use-toast'
import {
  Cloud, CloudRain, Wrench, PawPrint, Settings2, MapPin, AlertTriangle,
  CheckCircle2, Save, Shield, Users, Timer, Mail, Eye, RotateCcw, ChevronDown,
} from 'lucide-react'

const AdminPandaConfig = lazy(() =>
  import('@/components/LazyPanda/AdminPandaConfig').then(m => ({ default: m.AdminPandaConfig })),
)

// ── Toggle Component ──────────────────────────────────────────────────────────
function Toggle({ enabled, onChange, disabled }: {
  enabled: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      onClick={() => !disabled && onChange(!enabled)}
      disabled={disabled}
      className={cn(
        'relative w-11 h-6 rounded-full shrink-0 transition-colors duration-200',
        disabled && 'opacity-50 cursor-not-allowed'
      )}
      style={{
        background: enabled ? 'var(--accent)' : 'var(--hover)',
        border: `1px solid ${enabled ? 'var(--accent)' : 'var(--border)'}`,
      }}
      role="switch"
      aria-checked={enabled}
    >
      <span
        className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200"
        style={{ transform: enabled ? 'translateX(20px)' : 'translateX(0)' }}
      />
    </button>
  )
}

// ── Section Header ────────────────────────────────────────────────────────────
function SectionHeader({ icon: Icon, iconColor, title, description, enabled, onToggle, statusLabel, statusColor }: {
  icon: React.ElementType
  iconColor: string
  title: string
  description: string
  enabled: boolean
  onToggle: (v: boolean) => void
  statusLabel: string
  statusColor: string
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: `${iconColor}15`, border: `1px solid ${iconColor}30` }}>
          <Icon className="w-5 h-5" style={{ color: iconColor }} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h3>
            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
              style={{ background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30` }}>
              {statusLabel}
            </span>
          </div>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{description}</p>
        </div>
      </div>
      <Toggle enabled={enabled} onChange={onToggle} />
    </div>
  )
}

// ── Feature Labels for Panda ──────────────────────────────────────────────────
const PANDA_FEATURES: { key: keyof PandaFeatureToggles; label: string; desc: string }[] = [
  { key: 'walking', label: 'Walking Animation', desc: 'Panda walks when idle' },
  { key: 'emailTracking', label: 'Email Tracking', desc: 'Eyes follow cursor on email' },
  { key: 'passwordCover', label: 'Password Cover', desc: 'Covers eyes on password' },
  { key: 'passwordPeek', label: 'Password Peek', desc: 'Peeks when showing password' },
  { key: 'loginSuccess', label: 'Success Animation', desc: 'Celebration on login' },
  { key: 'loginFailure', label: 'Failure Animation', desc: 'Reaction on error' },
  { key: 'idleSleep', label: 'Idle Sleep', desc: 'Falls asleep after 15s' },
  { key: 'cursorTracking', label: 'Cursor Tracking', desc: 'Head follows mouse' },
  { key: 'easterEggs', label: 'Easter Eggs', desc: 'Hidden interactions' },
  { key: 'microAnimations', label: 'Micro Animations', desc: 'Blinking, breathing' },
]

interface RoleOption { key: string; label: string }

// ── Main Component ────────────────────────────────────────────────────────────
export function AppConfigSettings() {
  const { config: appConfig, fetchConfig: fetchAppConfig, updateConfig: updateAppConfig } = useAppConfigStore()
  const { config: maintConfig, loading: maintLoading, fetchConfig: fetchMaint, updateConfig: updateMaint } = useMaintenanceStore()
  const { config: pandaConfig, setEnabled: setPandaEnabled, setFeature: setPandaFeature, resetToDefaults: resetPanda } = usePandaConfigStore()

  const [saving, setSaving] = useState(false)
  const [showAdvancedPanda, setShowAdvancedPanda] = useState(false)
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>([])

  // Maintenance local state
  const [maintEnabled, setMaintEnabled] = useState(maintConfig.enabled)
  const [maintType, setMaintType] = useState<MaintenanceType>(maintConfig.maintenance_type)
  const [maintReason, setMaintReason] = useState(maintConfig.reason)
  const [maintStartTime, setMaintStartTime] = useState(maintConfig.start_time || '')
  const [maintEndTime, setMaintEndTime] = useState(maintConfig.end_time || '')
  const [maintLockedRoles, setMaintLockedRoles] = useState<string[]>(maintConfig.locked_roles)
  const [maintAllowedRoles, setMaintAllowedRoles] = useState<string[]>(maintConfig.allowed_roles)
  const [maintShowCountdown, setMaintShowCountdown] = useState(maintConfig.show_countdown)
  const [maintSupportEmail, setMaintSupportEmail] = useState(maintConfig.support_email)
  const [maintCustomMsg, setMaintCustomMsg] = useState(maintConfig.custom_message || '')

  useEffect(() => {
    fetchAppConfig()
    fetchMaint()
    loadRoles()
  }, [])

  useEffect(() => {
    setMaintEnabled(maintConfig.enabled)
    setMaintType(maintConfig.maintenance_type)
    setMaintReason(maintConfig.reason)
    setMaintStartTime(maintConfig.start_time || '')
    setMaintEndTime(maintConfig.end_time || '')
    setMaintLockedRoles(maintConfig.locked_roles)
    setMaintAllowedRoles(maintConfig.allowed_roles)
    setMaintShowCountdown(maintConfig.show_countdown)
    setMaintSupportEmail(maintConfig.support_email)
    setMaintCustomMsg(maintConfig.custom_message || '')
  }, [maintConfig])

  async function loadRoles() {
    const { data } = await supabase.from('roles').select('role_key, role_name').order('role_name')
    if (data?.length) {
      setAvailableRoles(data.map((r: any) => ({ key: r.role_key, label: r.role_name })))
    } else {
      setAvailableRoles([
        { key: 'super_admin', label: 'Super Admin' },
        { key: 'admin', label: 'Administrator' },
        { key: 'pro', label: 'Pro User' },
        { key: 'free', label: 'Free User' },
      ])
    }
  }

  const toggleLockedRole = (role: string) => {
    if (role === 'super_admin') return
    setMaintLockedRoles(prev => prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role])
  }

  const toggleAllowedRole = (role: string) => {
    if (role === 'super_admin') return
    setMaintAllowedRoles(prev => prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role])
  }

  const handleSaveMaintenance = async () => {
    setSaving(true)
    try {
      await updateMaint({
        enabled: maintEnabled,
        maintenance_type: maintType,
        reason: maintReason,
        start_time: maintStartTime || null,
        end_time: maintEndTime || null,
        locked_roles: maintLockedRoles,
        allowed_roles: maintAllowedRoles,
        show_countdown: maintShowCountdown,
        support_email: maintSupportEmail,
        custom_message: maintCustomMsg || null,
      })
      toast({ variant: 'success', title: 'Maintenance Settings Saved' })
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: e.message })
    } finally {
      setSaving(false)
    }
  }

  const handleWeatherToggle = async (enabled: boolean) => {
    await updateAppConfig({ weatherEnabled: enabled })
    toast({ variant: 'success', title: enabled ? 'Weather Enabled' : 'Weather Disabled' })
  }

  const handleWeatherBadgeToggle = async (show: boolean) => {
    await updateAppConfig({ weatherShowBadge: show })
  }

  const handleWeatherModeChange = async (mode: WeatherMode) => {
    await updateAppConfig({ weatherMode: mode })
    toast({ variant: 'success', title: mode === 'auto' ? 'Auto Weather Mode' : `Weather set to ${mode}` })
  }

  const handleWeatherIntensityChange = async (intensity: number) => {
    await updateAppConfig({ weatherIntensity: intensity })
  }

  const handleWeatherQualityChange = async (quality: WeatherQuality) => {
    await updateAppConfig({ weatherQuality: quality })
    toast({ variant: 'success', title: quality === 'auto' ? 'Quality: Auto' : `Quality set to ${quality}` })
  }

  if (maintLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-accent-gold/30 border-t-accent-gold rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: 'rgba(120,152,186,0.14)', border: '1px solid var(--border)' }}>
          <Settings2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
        </div>
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>App Configuration</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Global settings for landing page and app behavior.</p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 1: LIVE WEATHER EFFECT
      ═══════════════════════════════════════════════════════════════════════ */}
      <GlassCard hoverEffect={false}>
        <SectionHeader
          icon={appConfig.weatherEnabled ? CloudRain : Cloud}
          iconColor="#60a5fa"
          title="Live Weather Effect"
          description="Show weather animations on landing page based on visitor location or forced setting."
          enabled={appConfig.weatherEnabled}
          onToggle={handleWeatherToggle}
          statusLabel={appConfig.weatherEnabled ? 'Active' : 'Off'}
          statusColor={appConfig.weatherEnabled ? '#10b981' : '#6b7280'}
        />

        <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          {/* Weather Mode Selector */}
          <div className="mb-4">
            <label className="text-[10px] font-bold uppercase tracking-widest block mb-2" style={{ color: 'var(--text-muted)' }}>
              Weather Mode
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
              {WEATHER_MODES.map(mode => (
                <button
                  key={mode.value}
                  onClick={() => handleWeatherModeChange(mode.value)}
                  disabled={!appConfig.weatherEnabled}
                  className={cn(
                    'flex flex-col items-center gap-1 p-2 rounded-xl text-center transition-all',
                    !appConfig.weatherEnabled && 'opacity-40 cursor-not-allowed'
                  )}
                  style={{
                    background: appConfig.weatherMode === mode.value ? 'var(--accent)' : 'var(--hover)',
                    color: appConfig.weatherMode === mode.value ? '#fff' : 'var(--text-primary)',
                    border: `1px solid ${appConfig.weatherMode === mode.value ? 'var(--accent)' : 'var(--border)'}`,
                  }}
                >
                  <span className="text-base">{mode.icon}</span>
                  <span className="text-[9px] font-semibold leading-tight">{mode.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] mt-2" style={{ color: 'var(--text-muted)' }}>
              {appConfig.weatherMode === 'auto'
                ? '🌍 Auto mode fetches real weather based on visitor\'s IP location.'
                : `✨ Forced mode: Always shows ${appConfig.weatherMode} effect regardless of actual weather.`}
            </p>
          </div>

          {/* Intensity Slider (only for non-auto modes) */}
          {appConfig.weatherMode !== 'auto' && (
            <div className="mb-4 p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                  Effect Intensity
                </label>
                <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  {Math.round(appConfig.weatherIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                value={appConfig.weatherIntensity}
                onChange={e => handleWeatherIntensityChange(parseFloat(e.target.value))}
                disabled={!appConfig.weatherEnabled}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${appConfig.weatherIntensity * 100}%, var(--border) ${appConfig.weatherIntensity * 100}%, var(--border) 100%)`,
                }}
              />
              <div className="flex justify-between text-[9px] mt-1" style={{ color: 'var(--text-muted)' }}>
                <span>Light</span>
                <span>Heavy</span>
              </div>
            </div>
          )}

          {/* Quality Level Selector */}
          <div className="mb-4">
            <label className="text-[10px] font-bold uppercase tracking-widest block mb-2" style={{ color: 'var(--text-muted)' }}>
              Rendering Quality
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {WEATHER_QUALITIES.map(q => {
                const active = (appConfig.weatherQuality ?? 'auto') === q.value
                return (
                  <button
                    key={q.value}
                    type="button"
                    onClick={() => handleWeatherQualityChange(q.value)}
                    disabled={!appConfig.weatherEnabled}
                    className={cn(
                      'flex flex-col items-start px-3 py-2 rounded-xl text-left transition-all',
                      !appConfig.weatherEnabled && 'opacity-40 cursor-not-allowed'
                    )}
                    style={{
                      background: active ? 'var(--accent)' : 'var(--hover)',
                      color: active ? '#fff' : 'var(--text-primary)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <span className="text-[11px] font-semibold leading-tight">{q.label}</span>
                    <span
                      className="text-[9px] leading-tight mt-0.5"
                      style={{ color: active ? 'rgba(255,255,255,0.82)' : 'var(--text-muted)' }}
                    >
                      {q.desc}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Additional Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                <div>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>Location Badge</span>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Show city & weather icon</span>
                </div>
              </div>
              <Toggle enabled={appConfig.weatherShowBadge} onChange={handleWeatherBadgeToggle} disabled={!appConfig.weatherEnabled} />
            </div>
            <div className="p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Data Sources</span>
              <p className="text-xs mt-1" style={{ color: 'var(--text-primary)' }}>
                Device GPS (if permitted) / ipapi.co / ipinfo.io / GeoJS (geo) • Open-Meteo / wttr.in (weather)
              </p>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 2: MAINTENANCE MODE
      ═══════════════════════════════════════════════════════════════════════ */}
      <GlassCard hoverEffect={false}>
        <SectionHeader
          icon={maintEnabled ? AlertTriangle : Wrench}
          iconColor={maintEnabled ? '#ef4444' : '#f59e0b'}
          title="Maintenance Mode"
          description="Block access for specific user roles during system updates."
          enabled={maintEnabled}
          onToggle={setMaintEnabled}
          statusLabel={maintEnabled ? 'Active' : 'Off'}
          statusColor={maintEnabled ? '#ef4444' : '#6b7280'}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          {/* Left Column */}
          <div className="space-y-4">
            {/* Maintenance Type */}
            <div className="p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <label className="text-[10px] font-bold uppercase tracking-widest block mb-2" style={{ color: 'var(--text-muted)' }}>Type</label>
              <div className="flex gap-2">
                {(['full_lock', 'custom_message'] as MaintenanceType[]).map(t => (
                  <button key={t} onClick={() => setMaintType(t)}
                    className="flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all"
                    style={{
                      background: maintType === t ? 'var(--accent)' : 'transparent',
                      color: maintType === t ? '#fff' : 'var(--text-primary)',
                      border: `1px solid ${maintType === t ? 'var(--accent)' : 'var(--border)'}`,
                    }}>
                    {t === 'full_lock' ? 'Full Lock' : 'Custom Message'}
                  </button>
                ))}
              </div>
            </div>

            {/* Reason & Message */}
            <div className="p-3 rounded-xl space-y-3" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 mb-1">
                <Mail className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Message & Contact</span>
              </div>
              <div>
                <label className="text-[10px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Reason</label>
                <textarea value={maintReason} onChange={e => setMaintReason(e.target.value)}
                  placeholder="e.g. Weekly deployment..." rows={2} className="field-input text-xs w-full resize-none" />
              </div>
              {maintType === 'custom_message' && (
                <div>
                  <label className="text-[10px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Custom Message</label>
                  <textarea value={maintCustomMsg} onChange={e => setMaintCustomMsg(e.target.value)}
                    placeholder="Message shown to users..." rows={2} className="field-input text-xs w-full resize-none" />
                </div>
              )}
              <div>
                <label className="text-[10px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Support Email</label>
                <input type="email" value={maintSupportEmail} onChange={e => setMaintSupportEmail(e.target.value)}
                  placeholder="support@company.com" className="field-input text-xs w-full" />
              </div>
            </div>

            {/* Schedule */}
            <div className="p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Timer className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Schedule (Optional)</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Start</label>
                  <input type="datetime-local" value={maintStartTime ? maintStartTime.slice(0, 16) : ''}
                    onChange={e => setMaintStartTime(e.target.value ? new Date(e.target.value).toISOString() : '')}
                    className="field-input text-xs w-full" />
                </div>
                <div>
                  <label className="text-[10px] font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>End</label>
                  <input type="datetime-local" value={maintEndTime ? maintEndTime.slice(0, 16) : ''}
                    onChange={e => setMaintEndTime(e.target.value ? new Date(e.target.value).toISOString() : '')}
                    className="field-input text-xs w-full" />
                </div>
              </div>
            </div>

            {/* Display Options */}
            <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2">
                <Eye className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Show Countdown</span>
              </div>
              <Toggle enabled={maintShowCountdown} onChange={setMaintShowCountdown} />
            </div>
          </div>

          {/* Right Column - Roles */}
          <div className="space-y-4">
            {/* Locked Roles */}
            <div className="p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-3.5 h-3.5 text-red-400" />
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Locked Roles</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableRoles.filter(r => r.key !== 'super_admin').map(role => (
                  <button key={role.key} onClick={() => toggleLockedRole(role.key)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all"
                    style={{
                      background: maintLockedRoles.includes(role.key) ? 'rgba(239,68,68,0.1)' : 'transparent',
                      color: maintLockedRoles.includes(role.key) ? '#ef4444' : 'var(--text-muted)',
                      border: `1px solid ${maintLockedRoles.includes(role.key) ? 'rgba(239,68,68,0.3)' : 'var(--border)'}`,
                    }}>
                    {role.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Allowed Roles */}
            <div className="p-3 rounded-xl" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Always Allowed</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableRoles.map(role => {
                  const isSA = role.key === 'super_admin'
                  const isAllowed = maintAllowedRoles.includes(role.key)
                  return (
                    <button key={role.key} onClick={() => toggleAllowedRole(role.key)} disabled={isSA}
                      className={cn('px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all', isSA && 'opacity-60 cursor-not-allowed')}
                      style={{
                        background: isAllowed ? 'rgba(16,185,129,0.1)' : 'transparent',
                        color: isAllowed ? '#10b981' : 'var(--text-muted)',
                        border: `1px solid ${isAllowed ? 'rgba(16,185,129,0.3)' : 'var(--border)'}`,
                      }}>
                      {role.label}{isSA ? ' ✓' : ''}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end mt-5 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <button onClick={handleSaveMaintenance} disabled={saving}
            className={cn('flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all',
              saving ? 'opacity-60 cursor-wait' : 'hover:opacity-90')}
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
            {saving ? <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
              : <><Save className="w-3.5 h-3.5" /> Save Maintenance Settings</>}
          </button>
        </div>
      </GlassCard>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 3: LAZY PANDA MASCOT
      ═══════════════════════════════════════════════════════════════════════ */}
      <GlassCard hoverEffect={false}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)' }}>
              <PawPrint className="w-5 h-5" style={{ color: '#a78bfa' }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Lazy Panda Mascot</h3>
                <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
                  style={{
                    background: pandaConfig.enabled ? 'rgba(16,185,129,0.15)' : 'rgba(107,114,128,0.15)',
                    color: pandaConfig.enabled ? '#10b981' : '#6b7280',
                    border: `1px solid ${pandaConfig.enabled ? 'rgba(16,185,129,0.3)' : 'rgba(107,114,128,0.3)'}`,
                  }}>
                  {pandaConfig.enabled ? 'Active' : 'Off'}
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Interactive panda mascot on authentication pages.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={resetPanda}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all"
              style={{ background: 'var(--hover)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
            <Toggle enabled={pandaConfig.enabled} onChange={setPandaEnabled} />
          </div>
        </div>

        <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <label className="text-[10px] font-bold uppercase tracking-widest block mb-3" style={{ color: 'var(--text-muted)' }}>
            Feature Controls
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2">
            {PANDA_FEATURES.map(f => (
              <div key={f.key}
                className="flex items-center justify-between p-2.5 rounded-xl transition-all"
                style={{
                  background: pandaConfig.features[f.key] ? 'rgba(120,152,186,0.08)' : 'var(--hover)',
                  border: `1px solid ${pandaConfig.features[f.key] ? 'rgba(120,152,186,0.2)' : 'var(--border)'}`,
                }}>
                <div className="min-w-0 mr-2">
                  <span className="text-[11px] font-semibold block truncate" style={{ color: 'var(--text-primary)' }}>{f.label}</span>
                  <span className="text-[9px] block truncate" style={{ color: 'var(--text-muted)' }}>{f.desc}</span>
                </div>
                <button
                  onClick={() => setPandaFeature(f.key, !pandaConfig.features[f.key])}
                  disabled={!pandaConfig.enabled}
                  className={cn('w-8 h-5 rounded-full shrink-0 transition-colors duration-200 relative',
                    !pandaConfig.enabled && 'opacity-40 cursor-not-allowed')}
                  style={{
                    background: pandaConfig.features[f.key] ? 'var(--accent)' : 'var(--card-bg)',
                    border: `1px solid ${pandaConfig.features[f.key] ? 'var(--accent)' : 'var(--border)'}`,
                  }}>
                  <span className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200"
                    style={{ transform: pandaConfig.features[f.key] ? 'translateX(12px)' : 'translateX(0)' }} />
                </button>
              </div>
            ))}
          </div>

          {/* Quick Status & Advanced Settings Toggle (kept directly inside App Configuration) */}
          <div className="mt-4 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3" style={{ background: 'rgba(120,152,186,0.06)', border: '1px solid rgba(120,152,186,0.12)' }}>
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>{Object.values(pandaConfig.features).filter(Boolean).length}</strong> of {PANDA_FEATURES.length} features enabled.
                Manage smart messages, event greetings &amp; live preview right here.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvancedPanda(v => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer shrink-0"
              style={{
                background: showAdvancedPanda ? 'var(--accent)' : 'var(--hover)',
                color: showAdvancedPanda ? 'var(--accent-fg)' : 'var(--text-primary)',
                border: `1px solid ${showAdvancedPanda ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              <span>{showAdvancedPanda ? 'Hide Advanced' : 'Messages & Events'}</span>
              <ChevronDown className={cn('w-3.5 h-3.5 transition-transform duration-200', showAdvancedPanda && 'rotate-180')} />
            </button>
          </div>

          {showAdvancedPanda && (
            <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <Suspense
                fallback={
                  <div className="flex items-center justify-center py-10">
                    <div className="w-5 h-5 border-2 border-accent-gold/30 border-t-accent-gold rounded-full animate-spin" />
                  </div>
                }
              >
                <AdminPandaConfig />
              </Suspense>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  )
}
