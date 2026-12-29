import React, { Suspense, lazy } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { useMaintenanceStore } from '@/store/useMaintenanceStore'
import { usePermissions } from '@/hooks/usePermissions'
import { useIdleTimeout } from '@/hooks/useIdleTimeout'
import { IdleContext } from '@/context/IdleContext'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { TicketBowlSyncProvider } from '@/context/TicketBowlSyncContext'
import { SessionTimeoutWarning } from '@/components/ui/SessionTimeoutWarning'
import { QubePageLoader } from '@/components/ui/QubeLoader'
import { ROUTES } from '@/lib/routes'

const AICopilot = lazy(() =>
  import('@/components/ai/AICopilot').then((m) => ({ default: m.AICopilot })),
)

export function DashboardWrapper() {
  const { phase, secondsLeft, stayLoggedIn, logoutNow, registerOperation } = useIdleTimeout()
  const role = useAppStore((s) => s.role)
  const isRoleLocked = useMaintenanceStore((s) => s.isRoleLocked)
  const maintenanceLoading = useMaintenanceStore((s) => s.loading)
  const { can, permissionsLoaded } = usePermissions()

  if (maintenanceLoading) return <QubePageLoader />

  if (isRoleLocked(role)) {
    return <Navigate to={ROUTES.maintenance} replace />
  }

  const canUseCopilot = permissionsLoaded && can('hybrid-copilot', 'can_view')

  return (
    <IdleContext.Provider value={registerOperation}>
      <TicketBowlSyncProvider>
        <DashboardLayout>
          <Suspense fallback={<QubePageLoader />}>
            <Outlet />
          </Suspense>
          {canUseCopilot && (
            <Suspense fallback={null}>
              <AICopilot />
            </Suspense>
          )}
        </DashboardLayout>
        <SessionTimeoutWarning
          visible={phase === 'warning'}
          secondsLeft={secondsLeft}
          onStay={stayLoggedIn}
          onLogout={logoutNow}
        />
      </TicketBowlSyncProvider>
    </IdleContext.Provider>
  )
}
