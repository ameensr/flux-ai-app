// src/pages/AdminPanel.tsx

import React, { useEffect, Suspense, lazy } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ROUTES } from '@/lib/routes'
import { CinematicHeading } from '@/components/ui/CinematicHeading'
import { ShieldCheck, Megaphone, PawPrint } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTheme } from '@/context/ThemeContext'
import { useAppStore } from '@/store/useAppStore'
import { usePermissions } from '@/hooks/usePermissions'

const AdminAnnouncements = lazy(() => import('@/modules/Announcements/AdminAnnouncements').then(m => ({ default: m.AdminAnnouncements })))

export const AdminPanel = () => {
  const { theme } = useTheme()
  const { role } = useAppStore()
  const { canView } = usePermissions()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const isSuperAdmin = role === 'super_admin'
  const canViewAnnouncements = canView('announcements')

  type TabItem = {
    path: string
    label: string
    icon: React.ForwardRefExoticComponent<any>
  }

  const baseTabs: TabItem[] = [
    { path: ROUTES.enterprise, label: 'Enterprise RBAC', icon: ShieldCheck },
  ]

  if (canViewAnnouncements) {
    baseTabs.push({ path: ROUTES.adminAnnouncements, label: 'Announcements', icon: Megaphone })
  }

  const TABS = isSuperAdmin
    ? [...baseTabs, { path: ROUTES.enterprisePanda, label: 'Lazy Panda', icon: PawPrint }]
    : baseTabs

  const activeTab = pathname.startsWith(ROUTES.enterprise)
    ? ROUTES.enterprise
    : pathname.startsWith(ROUTES.adminAnnouncements)
      ? ROUTES.adminAnnouncements
      : pathname.startsWith(ROUTES.adminPanda) ||
          pathname.startsWith(ROUTES.adminEvents) ||
          pathname.startsWith(ROUTES.enterprisePanda)
        ? ROUTES.enterprisePanda
        : (TABS.find(t => pathname === t.path)?.path ?? ROUTES.enterprise)

  useEffect(() => {
    if (
      pathname === ROUTES.admin ||
      pathname === ROUTES.adminUsers ||
      pathname === ROUTES.adminPermissions ||
      pathname === ROUTES.adminAI
    ) {
      navigate(ROUTES.enterpriseUsers, { replace: true })
    }
    // Legacy Lazy Panda path → Enterprise tab
    if (pathname === ROUTES.adminPanda || pathname.startsWith(ROUTES.adminEvents)) {
      navigate(ROUTES.enterprisePanda, { replace: true })
    }
  }, [pathname, navigate])

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="py-6 sm:py-12"
    >
      <CinematicHeading
        title="Admin Panel"
        subtitle="Manage users, roles, and organization settings."
        align="left"
      />

      <div className="flex gap-1.5 mb-8 sm:mb-10 p-1.5 rounded-full w-full sm:w-fit overflow-x-auto scrollbar-none border border-border bg-surface shadow-sm">
        {TABS.map(t => (
          <button
            key={t.path}
            onClick={() => navigate(t.path === ROUTES.enterprise ? ROUTES.enterpriseUsers : t.path)}
            className={cn(
              'flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer',
              activeTab === t.path
                ? 'bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-sm'
                : theme === 'dark' ? 'text-text-muted hover:text-text-primary' : 'text-text-secondary hover:text-text-primary'
            )}
          >
            <t.icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === ROUTES.enterprise && <Navigate to={ROUTES.enterpriseUsers} replace />}
      {activeTab === ROUTES.adminAnnouncements && canViewAnnouncements && (
        <Suspense fallback={<div className="flex items-center justify-center py-20"><div className="w-6 h-6 border-2 border-accent-gold/30 border-t-accent-gold rounded-full animate-spin" /></div>}>
          <AdminAnnouncements />
        </Suspense>
      )}
      {activeTab === ROUTES.enterprisePanda && isSuperAdmin && (
        <Navigate to={ROUTES.enterprisePanda} replace />
      )}
    </motion.div>
  )
}
