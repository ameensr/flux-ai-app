import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import type { AuthUser, Profile } from '@/store/useAppStore'
import { useAppStore } from '@/store/useAppStore'
import { supabase, isSessionExpired, markSessionStart, clearSessionStart } from '@/lib/supabase'
import {
  clearRecoverySessionMarker,
  hasMatchingRecoveryMarker,
  hasRecoveryUrlParams,
  isJwtRecoveryAmr,
  parseRecoveryUrlError,
  persistRecoverySessionMarker,
} from '@/lib/authRecovery'
import { Toaster } from '@/components/ui/toaster'
import { toast } from '@/hooks/use-toast'
import { loadPermissionsForRole, FALLBACK_MAPS } from '@/lib/rbac'
import { ProtectedRoute } from '@/components/router/ProtectedRoute'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ROUTES } from '@/lib/routes'
import { useIdleTimeout } from '@/hooks/useIdleTimeout'
import { IdleContext } from '@/context/IdleContext'
import { logLoginEvent } from '@/services/loginActivity'
import { useMaintenanceStore } from '@/store/useMaintenanceStore'
import { useAIPlatformStore } from '@/store/useAIPlatformStore'
import { ConfirmProvider } from '@/components/ui/ConfirmDialog'
import { FloatingThemeToggle } from '@/components/ui/FloatingThemeToggle'
import { QubePageLoader, QubeFullPageLoader } from '@/components/ui/QubeLoader'

export { useRegisterActiveOperation } from '@/context/IdleContext'

// ── Lazy-loaded public & authenticated shells ─────────────────────────────────
const LandingPage = lazy(() => import('@/pages/LandingPage').then(m => ({ default: m.LandingPage })))
const AuthPage = lazy(() => import('@/pages/AuthPage').then(m => ({ default: m.AuthPage })))
const DashboardWrapper = lazy(() =>
  import('@/components/layout/AuthenticatedShell').then(m => ({ default: m.DashboardWrapper })),
)
const PandaIdleNotification = lazy(() =>
  import('@/components/LazyPanda/PandaIdleNotification').then(m => ({ default: m.PandaIdleNotification })),
)
const AIRestrictedModal = lazy(() =>
  import('@/components/ai/AIRestrictedModal').then(m => ({ default: m.AIRestrictedModal })),
)
const SessionTimeoutWarning = lazy(() =>
  import('@/components/ui/SessionTimeoutWarning').then(m => ({ default: m.SessionTimeoutWarning })),
)

// ── Lazy-loaded page modules ──────────────────────────────────────────────────
const Dashboard = lazy(() => import('@/pages/Dashboard').then(m => ({ default: m.Dashboard })))
const ProjectHub = lazy(() => import('@/modules/ProjectHub').then(m => ({ default: m.ProjectHub })))
const ProjectDetail = lazy(() => import('@/modules/ProjectHub/ProjectDetail').then(m => ({ default: m.ProjectDetail })))
const ProjectDropdownConfig = lazy(() => import('@/modules/ProjectHub/components/ProjectDropdownConfig').then(m => ({ default: m.ProjectDropdownConfig })))
const BugRefiner = lazy(() => import('@/modules/BugRefiner').then(m => ({ default: m.BugRefiner })))
const TestCaseGenerator = lazy(() => import('@/modules/TestCaseGenerator').then(m => ({ default: m.TestCaseGenerator })))
const WritingAssistant = lazy(() => import('@/modules/WritingAssistant').then(m => ({ default: m.WritingAssistant })))
const QAWeeklyReport = lazy(() => import('@/modules/QAWeeklyReport').then(m => ({ default: m.QAWeeklyReport })))
const QAReportConfig = lazy(() => import('@/modules/QAWeeklyReport/QAReportConfig').then(m => ({ default: m.QAReportConfig })))

const ReportPreviewDashboard = lazy(() => import('@/modules/QAWeeklyReport/components/ReportPreviewDashboard').then(m => ({ default: m.ReportPreviewDashboard })))
const Settings = lazy(() => import('@/pages/Settings').then(m => ({ default: m.Settings })))
const AdminPanel = lazy(() => import('@/pages/AdminPanel').then(m => ({ default: m.AdminPanel })))
const EnterpriseAdmin = lazy(() => import('@/pages/EnterpriseAdmin').then(m => ({ default: m.EnterpriseAdmin })))
const RequireFullNameGate = lazy(() =>
  import('@/components/ai/RequireFullNameGate').then(m => ({ default: m.RequireFullNameGate })),
)
const DailyUpdateReport = lazy(() => import('@/modules/DailyUpdateReport').then(m => ({ default: m.DailyUpdateReport })))
const BugStatus = lazy(() => import('@/modules/BugStatus').then(m => ({ default: m.BugStatus })))
const TicketBowl = lazy(() => import('@/modules/TicketBowl'))
const Timesheet = lazy(() => import('@/modules/Timesheet'))
const MarkdownFileGen = lazy(() => import('@/modules/MarkdownFileGen'))
const SupportIssueTracker = lazy(() => import('@/modules/SupportIssueTracker').then(m => ({ default: m.SupportIssueTracker })))
const ReleaseTaskTracker = lazy(() => import('@/modules/ReleaseTaskTracker').then(m => ({ default: m.ReleaseTaskTracker })))
const AINews = lazy(() => import('@/pages/AINews').then(m => ({ default: m.AINews })))
const MaintenancePage = lazy(() => import('@/pages/MaintenancePage').then(m => ({ default: m.MaintenancePage })))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })))
const QalyAiEngine404 = lazy(() => import('@/pages/qalyaiengine404/App'))
const QalyAiEngine401 = lazy(() => import('@/pages/qalyaiengine401/App'))

const AuthReadyContext = React.createContext<boolean>(false)

function hasFastPublicSkip(): boolean {
  try {
    if (typeof window === 'undefined') return false
    const path = window.location.pathname
    const isPublic =
      path === ROUTES.landing ||
      path === ROUTES.login ||
      path === ROUTES.signup ||
      path === ROUTES.qalyAiEngine404 ||
      path === ROUTES.qalyAiEngine401
    if (!isPublic) return false
    const hasAuthCallback =
      window.location.hash.includes('access_token=') ||
      window.location.hash.includes('error=') ||
      window.location.search.includes('code=') ||
      window.location.search.includes('type=recovery') ||
      window.location.search.includes('error=')
    if (hasAuthCallback) return false
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && /^sb-.*-auth-token$/.test(k)) {
        return false
      }
    }
    return true
  } catch {
    return false
  }
}

// ── Loaders ───────────────────────────────────────────────────────────────────
function PageLoader() {
  return <QubePageLoader />
}

function FullPageLoader() {
  return <QubeFullPageLoader />
}

// ── Auth guard ────────────────────────────────────────────────────────────────
function RequireAuth({ children }: { children: React.ReactNode }) {
  const authReady = React.useContext(AuthReadyContext)
  const isAuthenticated = useAppStore((s) => s.isAuthenticated)
  const location = useLocation()
  if (!authReady) {
    return <FullPageLoader />
  }
  if (!isAuthenticated) {
    return <Navigate to={ROUTES.login} state={{ from: location }} replace />
  }
  return <>{children}</>
}

function RedirectIfAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated)
  const isPasswordRecovery = useAppStore((s) => s.isPasswordRecovery)
  if (isPasswordRecovery) {
    return <Navigate to={ROUTES.resetPassword} replace />
  }
  if (isAuthenticated) {
    return <Navigate to={ROUTES.dashboard} replace />
  }
  return <>{children}</>
}

function RecoveryRouteGuard() {
  const isPasswordRecovery = useAppStore((s) => s.isPasswordRecovery)
  const recoveryError = useAppStore((s) => s.recoveryError)
  const location = useLocation()
  const navigate = useNavigate()

  React.useEffect(() => {
    if ((isPasswordRecovery || recoveryError) && location.pathname !== ROUTES.resetPassword) {
      navigate(ROUTES.resetPassword, { replace: true })
    }
  }, [isPasswordRecovery, recoveryError, location.pathname, navigate])

  return null
}

// ── Maintenance guard for standalone routes (e.g. /report-preview) ─────────
function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const role = useAppStore((s) => s.role)
  const isRoleLocked = useMaintenanceStore((s) => s.isRoleLocked)
  const maintenanceLoading = useMaintenanceStore((s) => s.loading)
  if (maintenanceLoading) return <PageLoader />
  if (isRoleLocked(role)) return <Navigate to={ROUTES.maintenance} replace />
  return <>{children}</>
}

// ── Report Preview wrapper (standalone, no sidebar) ───────────────────────────
function ReportPreviewWrapper() {
  const { phase, secondsLeft, stayLoggedIn, logoutNow, registerOperation } = useIdleTimeout()
  return (
    <IdleContext.Provider value={registerOperation}>
      <ErrorBoundary>
        <Suspense fallback={<FullPageLoader />}>
          <ReportPreviewDashboard />
        </Suspense>
      </ErrorBoundary>
      {phase === 'warning' && (
        <Suspense fallback={null}>
          <SessionTimeoutWarning
            visible
            secondsLeft={secondsLeft}
            onStay={stayLoggedIn}
            onLogout={logoutNow}
          />
        </Suspense>
      )}
    </IdleContext.Provider>
  )
}

// ── Auth initializer ──────────────────────────────────────────────────────────
function AuthInitializer({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated)
  const [authReady, setAuthReady] = React.useState(false)
  const [canRenderShell, setCanRenderShell] = React.useState(() => hasFastPublicSkip())
  const initPromiseRef = React.useRef<Promise<void> | null>(null)

  React.useEffect(() => {
    const {
      setUser,
      setProfile,
      setPermissionMap,
      setPermissionsLoaded,
      setPasswordRecovery,
      setRecoveryError,
      initSession,
    } = useAppStore.getState()

    const handleSession = (user: User, isNewLogin = false): Promise<void> => {
      if (initPromiseRef.current) return initPromiseRef.current

      initPromiseRef.current = (async () => {
        try {
          if (!isNewLogin && isSessionExpired()) {
            clearSessionStart()
            await supabase.auth.signOut()
            toast({
              title: 'Session expired',
              description: 'Your session has expired. Please sign in again.',
            })
            return
          }

          if (isNewLogin) {
            markSessionStart()
          }

          const [{ data: rpcRows, error: rpcError }] = await Promise.all([
            supabase.rpc('get_my_profile'),
            useMaintenanceStore.getState().fetchConfig(),
            useAIPlatformStore.getState().fetchConfig(),
          ])

          if (rpcError) {
            console.warn('[App] get_my_profile RPC error:', rpcError)
          }

          let data = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows

          if (!data) {
            const { data: row, error: profileError } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', user.id)
              .maybeSingle()
            if (profileError) console.warn('[App] profile fetch error:', profileError)
            data = row
          }

          if (!data) {
            const { data: healed, error: createError } = await supabase
              .from('profiles')
              .upsert(
                {
                  id: user.id,
                  email: user.email ?? '',
                  full_name:
                    user.user_metadata?.full_name ??
                    user.user_metadata?.name ??
                    null,
                  status: 'active',
                },
                { onConflict: 'id' },
              )
              .select('*')
              .maybeSingle()
            if (createError) console.warn('[App] profile create error:', createError)
            data = healed
          }

          if (data && data.status === 'inactive') {
            await supabase.auth.signOut()
            toast({
              variant: 'destructive',
              title: 'Account Disabled',
              description: 'Your account has been disabled. Please contact support.',
            })
            return
          }

          const role = (data?.role as Profile['role']) ?? 'free'
          if (data) setProfile(data as Profile)
          else setProfile(null)

          const map = await loadPermissionsForRole(role)
          initSession(user as unknown as AuthUser, map)
        } catch (e) {
          console.warn('[App] session setup error:', e)
          initSession(user as unknown as AuthUser, FALLBACK_MAPS.free)
        } finally {
          initPromiseRef.current = null
        }
      })()

      return initPromiseRef.current
    }

    const checkInitialSession = async () => {
      try {
        const urlErr = parseRecoveryUrlError(window.location.search, window.location.hash)
        if (urlErr) {
          clearRecoverySessionMarker()
          setPasswordRecovery(false)
          setRecoveryError(urlErr)
          window.history.replaceState(null, '', ROUTES.resetPassword)
          setAuthReady(true)
          setCanRenderShell(true)
          return
        }

        const { data: { session } } = await supabase.auth.getSession()
        if (session?.user) {
          const isRecovery =
            isJwtRecoveryAmr(session) ||
            hasMatchingRecoveryMarker(session.user.id, session.expires_at) ||
            hasRecoveryUrlParams(window.location.search, window.location.hash)

          if (isRecovery) {
            persistRecoverySessionMarker(session.user.id, session.expires_at)
            setPasswordRecovery(true)
            setRecoveryError(null)
          }

          if (!isRecovery && isSessionExpired()) {
            clearSessionStart()
            await supabase.auth.signOut()
            setAuthReady(true)
            setCanRenderShell(true)
            return
          }
          await handleSession(session.user, false)
        }
      } catch (e) {
        console.warn('[App] getSession error:', e)
      } finally {
        setAuthReady(true)
        setCanRenderShell(true)
      }
    }
    void checkInitialSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return
      if (event === 'PASSWORD_RECOVERY' && session?.user) {
        persistRecoverySessionMarker(session.user.id, session.expires_at)
        setPasswordRecovery(true)
        setRecoveryError(null)
        handleSession(session.user, true).then(() => {
          setAuthReady(true)
          setCanRenderShell(true)
        })
      } else if (event === 'SIGNED_IN' && session?.user) {
        const isRecoverySignIn =
          isJwtRecoveryAmr(session) ||
          hasMatchingRecoveryMarker(session.user.id, session.expires_at) ||
          hasRecoveryUrlParams(window.location.search, window.location.hash)

        if (isRecoverySignIn) {
          persistRecoverySessionMarker(session.user.id, session.expires_at)
          setPasswordRecovery(true)
          setRecoveryError(null)
        } else {
          clearRecoverySessionMarker()
          setPasswordRecovery(false)
          setRecoveryError(null)
        }

        handleSession(session.user, true).then(() => {
          setAuthReady(true)
          setCanRenderShell(true)
        })
        if (!isRecoverySignIn) {
          logLoginEvent(session.user.id, 'sign_in')
        }
      } else if (event === 'TOKEN_REFRESHED' && session?.user) {
        if (isSessionExpired()) {
          clearSessionStart()
          supabase.auth.signOut()
          return
        }
        // Only update auth user token; profile/config updates flow via store TTL and Realtime channels
        setUser(session.user as unknown as AuthUser)
      } else if (event === 'SIGNED_OUT') {
        initPromiseRef.current = null
        clearSessionStart()
        clearRecoverySessionMarker()
        setPasswordRecovery(false)
        setUser(null)
        setProfile(null)
        setPermissionMap({})
        setPermissionsLoaded(false)
        setAuthReady(true)
        setCanRenderShell(true)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // Subscribe to Realtime config updates only for authenticated sessions
  React.useEffect(() => {
    if (!isAuthenticated) return

    const maintenanceChannel = supabase
      .channel('maintenance_config_changes')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'maintenance_config' }, () => {
        void useMaintenanceStore.getState().fetchConfig(true)
      })
      .subscribe()

    const aiPlatformChannel = supabase
      .channel('ai_platform_config_changes')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ai_platform_config' }, () => {
        void useAIPlatformStore.getState().fetchConfig(true)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(maintenanceChannel)
      supabase.removeChannel(aiPlatformChannel)
    }
  }, [isAuthenticated])

  if (!canRenderShell) return <FullPageLoader />
  return (
    <AuthReadyContext.Provider value={authReady}>
      {isAuthenticated && (
        <Suspense fallback={null}>
          <RequireFullNameGate />
        </Suspense>
      )}
      {children}
      <FloatingThemeToggle />
      <Toaster />
      {isAuthenticated && (
        <Suspense fallback={null}>
          <AIRestrictedModal />
        </Suspense>
      )}
      <SessionExpiredToast />
      {isAuthenticated && (
        <Suspense fallback={null}>
          <PandaIdleNotification />
        </Suspense>
      )}
    </AuthReadyContext.Provider>
  )
}

/** Shows the idle-logout flash message after a hard redirect to /login */
function SessionExpiredToast() {
  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem('qaly-session-expired')
      if (!raw) return
      sessionStorage.removeItem('qaly-session-expired')
      const payload = JSON.parse(raw) as { title?: string; description?: string }
      toast({
        title: payload.title || 'Session expired',
        description: payload.description || 'You have been logged out due to inactivity.',
      })
    } catch { /* ignore */ }
  }, [])
  return null
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <ConfirmProvider>
        <AuthInitializer>
          <RecoveryRouteGuard />
          <Suspense fallback={<FullPageLoader />}>
            <Routes>
              {/* Public routes */}
              <Route path={ROUTES.landing} element={<RedirectIfAuth><LandingPage /></RedirectIfAuth>} />
              <Route path={ROUTES.login} element={<RedirectIfAuth><AuthPage /></RedirectIfAuth>} />
              <Route path={ROUTES.signup} element={<RedirectIfAuth><AuthPage /></RedirectIfAuth>} />
              <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
              <Route path={ROUTES.qalyAiEngine404} element={<QalyAiEngine404 />} />
              <Route path={ROUTES.qalyAiEngine401} element={<QalyAiEngine401 />} />

              {/* Report Preview — standalone page, no sidebar */}
              <Route path={ROUTES.reportPreview} element={<RequireAuth><ProtectedRoute moduleKey="qa-report"><MaintenanceGuard><ReportPreviewWrapper /></MaintenanceGuard></ProtectedRoute></RequireAuth>} />

              {/* Maintenance page — standalone, no sidebar */}
              <Route path={ROUTES.maintenance} element={<RequireAuth><MaintenancePage /></RequireAuth>} />

              {/* Protected dashboard routes — uses lazy AuthenticatedShell with sidebar */}
              <Route element={<RequireAuth><ProtectedRoute><DashboardWrapper /></ProtectedRoute></RequireAuth>}>
                <Route path={ROUTES.dashboard} element={<Dashboard />} />
                <Route path={ROUTES.projectHub} element={<ProjectHub />} />
                <Route path={`${ROUTES.projectHub}/:projectId`} element={<ProjectDetail />} />
                <Route path={`${ROUTES.projectHub}/:projectId/dropdown-config`} element={<ProtectedRoute moduleKey="project-hub"><ProjectDropdownConfig /></ProtectedRoute>} />
                <Route path={ROUTES.bugRefiner} element={<BugRefiner />} />
                <Route path={ROUTES.testGenerator} element={<TestCaseGenerator />} />
                <Route path={ROUTES.writingAssistant} element={<WritingAssistant />} />
                <Route path={ROUTES.qaReport} element={<QAWeeklyReport />} />
                <Route path={ROUTES.dailyReport} element={<DailyUpdateReport />} />
                <Route path={ROUTES.bugStatus} element={<BugStatus />} />
                <Route path={ROUTES.ticketBowl} element={<ProtectedRoute moduleKey="ticket-bowl"><TicketBowl /></ProtectedRoute>} />
                <Route path={ROUTES.timesheet} element={<ProtectedRoute moduleKey="timesheet"><Timesheet /></ProtectedRoute>} />
                <Route path={ROUTES.markdownFileGen} element={<ProtectedRoute moduleKey="markdown-file-gen"><MarkdownFileGen /></ProtectedRoute>} />
                <Route path="/story-pot" element={<Navigate to={ROUTES.ticketBowl} replace />} />
                <Route path={ROUTES.supportTracker} element={<ProtectedRoute moduleKey="support-tracker"><SupportIssueTracker /></ProtectedRoute>} />
                <Route path="/support-issue-tracker" element={<Navigate to={ROUTES.supportTracker} replace />} />
                <Route path={ROUTES.releaseTracker} element={<ProtectedRoute moduleKey="release-tracker"><ReleaseTaskTracker /></ProtectedRoute>} />
                <Route path="/release-task-tracker" element={<Navigate to={ROUTES.releaseTracker} replace />} />
                <Route path={ROUTES.qaReportConfig} element={<QAReportConfig />} />

                <Route path={ROUTES.aiNews} element={<AINews />} />
                <Route path={ROUTES.settings} element={<Settings />} />
                <Route path={ROUTES.admin} element={<ProtectedRoute adminOnly><AdminPanel /></ProtectedRoute>} />
                <Route path={`${ROUTES.admin}/*`} element={<ProtectedRoute adminOnly><AdminPanel /></ProtectedRoute>} />
                <Route path={`${ROUTES.enterprise}/*`} element={<ProtectedRoute adminOnly><EnterpriseAdmin /></ProtectedRoute>} />
              </Route>

              {/* Unknown URLs — public 404 (no auth required) */}
              <Route path="*" element={<QalyAiEngine404 />} />
            </Routes>
          </Suspense>
        </AuthInitializer>
      </ConfirmProvider>
    </BrowserRouter>
  )
}
