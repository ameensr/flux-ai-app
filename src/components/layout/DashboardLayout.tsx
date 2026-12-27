import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { useTheme } from '@/context/ThemeContext'
import { Sidebar } from './Sidebar'
import { Footer } from './Footer'
import { MaintenanceBanner } from '../ui/MaintenanceBanner'
import { Bell, Menu, Search, Sparkles } from 'lucide-react'
import { Logo } from '../ui/Logo'
import { ROUTES } from '@/lib/routes'

interface DashboardLayoutProps {
  children: React.ReactNode
}

function resolvePageMeta(pathname: string): { section: string; title: string } {
  if (pathname === ROUTES.dashboard) return { section: 'Workspace', title: 'Overview' }
  if (pathname.startsWith(ROUTES.projectHub)) return { section: 'Workspace', title: 'Project Hub' }
  if (pathname.startsWith(ROUTES.ticketBowl)) return { section: 'QA Operations', title: 'Ticket Bowl' }
  if (pathname.startsWith(ROUTES.supportTracker)) return { section: 'QA Operations', title: 'Support Issue Register' }
  if (pathname.startsWith(ROUTES.releaseTracker)) return { section: 'QA Operations', title: 'Release Task Register' }
  if (pathname.startsWith(ROUTES.dailyReport)) return { section: 'Reporting', title: 'Daily Update Report' }
  if (pathname.startsWith(ROUTES.qaReportConfig)) return { section: 'Reporting', title: 'QA Report Config' }
  if (pathname.startsWith(ROUTES.qaReport)) return { section: 'Reporting', title: 'QA Weekly Report' }
  if (pathname.startsWith(ROUTES.bugStatus)) return { section: 'Analytics', title: "What's the Bug Status?" }
  if (pathname.startsWith(ROUTES.bugRefiner)) return { section: 'AI Suite', title: 'AI Bug Refiner' }
  if (pathname.startsWith(ROUTES.testGenerator)) return { section: 'AI Suite', title: 'Test Case Architect' }
  if (pathname.startsWith(ROUTES.writingAssistant)) return { section: 'AI Suite', title: 'Writing Assistant' }
  if (pathname.startsWith(ROUTES.timesheet)) return { section: 'Operations', title: 'Timesheet' }
  if (pathname.startsWith(ROUTES.aiNews)) return { section: 'Intelligence', title: 'AI News' }
  if (pathname.startsWith(ROUTES.settings)) return { section: 'Account', title: 'Settings' }
  if (pathname.startsWith(ROUTES.adminAnnouncements)) return { section: 'Administration', title: 'Announcements' }
  if (pathname.startsWith(ROUTES.enterprise) || pathname.startsWith(ROUTES.admin)) {
    return { section: 'Administration', title: 'Admin & RBAC' }
  }
  return { section: 'Workspace', title: 'Qub.ai' }
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const { isSidebarOpen, setSidebarOpen, profile } = useAppStore()
  const { isDark } = useTheme()
  const { pathname } = useLocation()

  // Sidebar widths: expanded=244, collapsed=68, plus 14px left offset on desktop
  const marginLeft = isSidebarOpen ? 258 : 82
  const pageMeta = resolvePageMeta(pathname)

  const displayName = profile?.full_name?.trim() || profile?.email?.split('@')[0] || 'User'
  const initials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'Q'

  return (
    <div
      className="min-h-screen relative overflow-x-clip"
      style={{
        background: isDark
          ? 'radial-gradient(circle at 18% 12%, rgba(45, 82, 138, 0.36) 0%, transparent 45%), radial-gradient(circle at 86% 22%, rgba(92, 132, 188, 0.24) 0%, transparent 42%), radial-gradient(circle at 72% 86%, rgba(196, 108, 68, 0.14) 0%, transparent 44%), linear-gradient(155deg, #070D17 0%, #0E1B30 48%, #070C15 100%)'
          : 'var(--bg)',
        color: 'var(--text-primary)',
      }}
    >
      {/* ── Creative Cinematic Fintech Silver-Blue Atmospheric Lighting ── */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden print:hidden" aria-hidden="true">
        {/* Top-center luminous sapphire-slate sheen */}
        <div
          className="absolute -top-[22%] left-[14%] w-[60vw] h-[44vw] rounded-full blur-[95px]"
          style={{
            opacity: isDark ? 0.48 : 0.35,
            background: isDark
              ? 'radial-gradient(circle, rgba(110, 152, 206, 0.42) 0%, rgba(36, 72, 124, 0.26) 46%, transparent 74%)'
              : 'radial-gradient(circle, rgba(120, 152, 186, 0.24) 0%, rgba(203, 214, 228, 0.32) 45%, transparent 72%)',
          }}
        />
        {/* Top-right studio steel-indigo bloom */}
        <div
          className="absolute -top-[14%] right-[2%] w-[40vw] h-[34vw] rounded-full blur-[90px]"
          style={{
            opacity: isDark ? 0.40 : 0.28,
            background: isDark
              ? 'radial-gradient(circle, rgba(96, 140, 204, 0.34) 0%, rgba(26, 54, 96, 0.22) 50%, transparent 74%)'
              : 'radial-gradient(circle, rgba(167, 186, 208, 0.28) 0%, rgba(226, 232, 240, 0.25) 50%, transparent 74%)',
          }}
        />
        {/* Bottom-left delicate warm-copper & deep navy horizon glow */}
        <div
          className="absolute bottom-[0%] -left-[6%] w-[42vw] h-[36vw] rounded-full blur-[105px]"
          style={{
            opacity: isDark ? 0.32 : 0.18,
            background: isDark
              ? 'radial-gradient(circle, rgba(217, 123, 72, 0.20) 0%, rgba(28, 56, 98, 0.34) 48%, transparent 74%)'
              : 'radial-gradient(circle, rgba(120, 152, 186, 0.18) 0%, transparent 70%)',
          }}
        />
      </div>

      <MaintenanceBanner />
      <Sidebar />

      {/* Mobile top bar with clean NexoraPay frosted glass */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-20 flex items-center justify-between px-4 h-14 backdrop-blur-2xl"
        style={{
          backgroundColor: 'var(--nav-bg)',
          borderBottom: '1px solid var(--border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 rounded-full flex items-center justify-center pressable"
            style={{
              color: 'var(--text-primary)',
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <Logo size="small" animate={false} />
        </div>
        <Link
          to={ROUTES.settings}
          className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold"
          style={{
            background: isDark ? 'rgba(120,152,186,0.2)' : '#142B4A',
            color: isDark ? '#F1F5F9' : '#FFFFFF',
          }}
          aria-label="Account settings"
        >
          {initials}
        </Link>
      </div>

      {/* Main column */}
      <main
        className="min-h-screen flex flex-col px-4 pt-20 pb-0 lg:px-8 lg:pt-6 relative z-10 transition-[margin-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ marginLeft: isSidebarOpen ? marginLeft : 82 }}
      >
        {/* Minimal Floating Glass Top Bar (Desktop) */}
        <header
          className="hidden lg:flex items-center justify-between gap-4 w-full max-w-7xl mx-auto mb-5 px-4 py-2.5 rounded-full backdrop-blur-xl print:hidden"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(32, 54, 86, 0.78) 0%, rgba(16, 28, 48, 0.74) 55%, rgba(11, 19, 34, 0.84) 100%)'
              : 'rgba(255, 255, 255, 0.82)',
            border: isDark ? '1px solid rgba(135, 168, 206, 0.22)' : '1px solid var(--glass-border)',
            boxShadow: isDark
              ? '0 12px 32px -8px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.12)'
              : 'var(--shadow-sm)',
          }}
        >
          {/* Left: Brand Logo + Breadcrumb & Page Title */}
          <div className="flex items-center gap-3 min-w-0 pl-1">
            <Link to={ROUTES.dashboard} className="shrink-0 flex items-center" aria-label="Home">
              <Logo size="small" animate={false} />
            </Link>
            <span className="h-4 w-px shrink-0" style={{ backgroundColor: 'var(--border)' }} />
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: 'var(--text-muted)' }}
              >
                <Sparkles className="w-3 h-3" style={{ color: isDark ? '#7898BA' : '#142B4A' }} />
                {pageMeta.section}
              </span>
              <span className="text-xs" style={{ color: 'var(--border)' }}>/</span>
              <span
                className="text-sm font-semibold tracking-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {pageMeta.title}
              </span>
            </div>
          </div>

          {/* Right: Circular Quick Actions & User Pill (NexoraPay top bar style) */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={ROUTES.dashboard}
              title="Command Center"
              aria-label="Command Center"
              className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:-translate-y-0.5"
              style={{
                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F2F5F8',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              <Search className="w-4 h-4" />
            </Link>
            <Link
              to={ROUTES.aiNews}
              title="Updates & AI News"
              aria-label="Updates & AI News"
              className="relative w-9 h-9 rounded-full flex items-center justify-center transition-all hover:-translate-y-0.5"
              style={{
                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F2F5F8',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              <Bell className="w-4 h-4" />
              <span
                className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: '#D47A5B' }}
              />
            </Link>
            <Link
              to={ROUTES.settings}
              title={`${displayName} · Settings`}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full transition-all hover:-translate-y-0.5"
              style={{
                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F2F5F8',
                border: '1px solid var(--border)',
              }}
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
                style={{
                  background: isDark
                    ? 'linear-gradient(135deg, #7898BA 0%, #4A6D94 100%)'
                    : '#142B4A',
                  color: '#FFFFFF',
                }}
              >
                {initials}
              </div>
              <span className="text-xs font-semibold max-w-[130px] truncate" style={{ color: 'var(--text-primary)' }}>
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <div className="flex-1 w-full max-w-7xl mx-auto overflow-x-clip">
          {children}
        </div>
        <Footer />
      </main>
    </div>
  )
}
