import React from 'react'
import { motion } from 'framer-motion'
import { GlassCard } from '@/components/ui/GlassCard'
import { ProfileCard } from '@/components/ProfileCard'
import { ProjectMembershipCard } from '@/modules/DailyUpdateReport/components/ProjectMembershipCard'
import { Shield, Sparkles, CheckCircle2, Sun, Moon, Monitor, PawPrint } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'
import { SecuritySettings } from '@/components/SecuritySettings'
import { usePandaEnabled } from '@/components/LazyPanda'

// ── Appearance mode card ──────────────────────────────────────────────────────
const ModeCard = ({
  id, label, description, icon: Icon, active, onClick,
}: {
  id: string
  label: string
  description: string
  icon: React.ElementType
  active: boolean
  onClick: () => void
}) => (
  <button
    onClick={onClick}
    aria-pressed={active}
    className={cn(
      'w-full text-left rounded-2xl p-4 transition-all duration-200 group',
      'flex items-start gap-4 border backdrop-blur-md',
    )}
    style={{
      background: active ? 'rgba(120, 152, 186, 0.14)' : 'var(--surface)',
      borderColor: active ? '#142B4A' : 'var(--border)',
      boxShadow: active ? '0 8px 24px -6px rgba(20, 43, 74, 0.16)' : 'var(--shadow-sm)',
    }}
  >
    {/* Icon */}
    <div
      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors"
      style={{
        background: active ? '#142B4A' : 'var(--surface-secondary)',
        color: active ? '#FFFFFF' : 'var(--text-muted)',
        border: '1px solid var(--border)',
      }}
    >
      <Icon className="w-4 h-4" />
    </div>

    {/* Text */}
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-sm font-semibold"
          style={{ color: active ? 'var(--text-primary)' : 'var(--text-secondary)' }}
        >
          {label}
        </span>
        {/* Radio indicator */}
        <div
          className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all"
          style={{
            borderColor: active ? 'var(--accent)' : 'var(--border)',
            background: active ? 'var(--accent)' : 'transparent',
            boxShadow: active ? '0 0 8px rgba(120, 152, 186, 0.45)' : 'none',
          }}
        >
          {active && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
        </div>
      </div>
      <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {description}
      </p>
    </div>
  </button>
)

// ── Lazy Panda Toggle ─────────────────────────────────────────────────────────
const LazyPandaToggle = () => {
  const [enabled, setEnabled] = usePandaEnabled()
  return (
    <GlassCard hoverEffect={false}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: 'rgba(120, 152, 186, 0.14)' }}
          >
            <PawPrint className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Lazy Panda Animations
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Interactive mascot on the login page.
            </p>
          </div>
        </div>
        <button
          onClick={() => setEnabled(!enabled)}
          className="relative w-11 h-6 rounded-full transition-colors duration-200"
          style={{
            background: enabled ? 'var(--accent)' : 'var(--hover)',
            border: `1px solid ${enabled ? 'var(--accent)' : 'var(--border)'}`,
          }}
          aria-label={enabled ? 'Disable Lazy Panda' : 'Enable Lazy Panda'}
          role="switch"
          aria-checked={enabled}
        >
          <span
            className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200"
            style={{ transform: enabled ? 'translateX(20px)' : 'translateX(0)' }}
          />
        </button>
      </div>
    </GlassCard>
  )
}

// ── Settings ──────────────────────────────────────────────────────────────────
export const Settings = () => {
  const { theme, setTheme } = useTheme()

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.3 }}
      className="py-6 sm:py-10"
    >
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight mb-1" style={{ color: 'var(--text-primary)' }}>
          Settings
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Manage your workspace preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
        {/* ── Left: Profile Card & Projects ── */}
        <div className="lg:sticky lg:top-8 space-y-5">
          <ProfileCard />
          <ProjectMembershipCard />
        </div>

        {/* ── Right: Settings ── */}
        <div className="flex flex-col gap-5">

          {/* ── Appearance ── */}
          <GlassCard hoverEffect={false}>
            <div className="flex items-center gap-3 mb-5">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: 'rgba(120, 152, 186, 0.14)' }}
              >
                <Monitor className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              </div>
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Appearance
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Choose your preferred interface mode. You can also use the floating toggle in the bottom-right corner.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <ModeCard
                id="light"
                label="Light Mode"
                description="Clean workspace with bright surfaces. Ideal for well-lit environments."
                icon={Sun}
                active={theme === 'light'}
                onClick={() => setTheme('light')}
              />
              <ModeCard
                id="dark"
                label="Dark Mode"
                description="Optimized for focus and low-light environments. Easier on the eyes."
                icon={Moon}
                active={theme === 'dark'}
                onClick={() => setTheme('dark')}
              />
            </div>
          </GlassCard>

          {/* ── Lazy Panda ── */}
          <LazyPandaToggle />

          {/* ── AI Platform ── */}
          <GlassCard hoverEffect={false}>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: 'rgba(34,197,94,0.1)' }}>
                <Sparkles className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  AI — Platform Managed
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No configuration needed.</p>
              </div>
            </div>

            <div
              className="rounded-xl p-4 space-y-2.5"
              style={{ background: 'rgba(34,197,94,0.05)', border: '1px solid rgba(34,197,94,0.12)' }}
            >
              {[
                'AI runs on the FastAPI backend (Groq → Gemini → Kimi)',
                'Your requests are authenticated with your session token',
                'API keys are never stored in your browser or exposed to clients',
                'Bug Refiner, Test Case Gen, and Writing Assistant share the same provider chain',
              ].map(item => (
                <div key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                  <p className="text-xs leading-relaxed text-emerald-400/80">{item}</p>
                </div>
              ))}
            </div>

            <div
              className="mt-4 p-3 rounded-lg flex items-start gap-2.5"
              style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}
            >
              <Shield className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                This platform operates like Cursor AI or ChatGPT Teams — AI infrastructure is managed for you.
                Contact your admin if you experience any AI issues.
              </p>
            </div>
          </GlassCard>


          {/* ── Security ── */}
          <SecuritySettings />

          {/* ── Upgrade ── */}
          <div
            className="rounded-xl p-5"
            style={{
              background: 'linear-gradient(135deg, rgba(20,43,74,0.08) 0%, rgba(120,152,186,0.14) 100%)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Qub.ai Pro
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Unlimited cloud history, collaborative workspaces, and priority AI access.
                </p>
              </div>
              <button
                className="shrink-0 px-4 py-2 rounded-lg text-xs font-semibold transition-all hover:opacity-90"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Upgrade
              </button>
            </div>
          </div>

        </div>
      </div>
    </motion.div>
  )
}
