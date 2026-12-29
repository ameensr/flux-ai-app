import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useBackgroundSync } from '@/hooks/useBackgroundSync'
import { useToast } from '@/hooks/use-toast'
import { SyncNotification } from '@/components/LazyPanda'
import { getSyncProgressPercent } from '@/modules/TicketBowl/syncProgress'
import { beginIdleOperation } from '@/lib/idleOperations'
import { ROUTES } from '@/lib/routes'
import type { OpenProjectConfig } from '@/services/openproject'

interface SyncTarget {
  projectId: string
  opProjectId: number | null
  opProjectName: string | null
  config: OpenProjectConfig | null
}

type SyncState = ReturnType<typeof useBackgroundSync>
interface TicketBowlSyncContextValue extends SyncState {
  activeProjectId: string | null
  startSyncFor: (target: SyncTarget) => void
}

const TicketBowlSyncContext = createContext<TicketBowlSyncContextValue | null>(null)

export function useTicketBowlSync() {
  const context = useContext(TicketBowlSyncContext)
  if (!context) throw new Error('Ticket Bowl sync provider is missing')
  return context
}

export function TicketBowlSyncProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const [target, setTarget] = useState<SyncTarget | null>(null)
  const [startRequested, setStartRequested] = useState(false)
  const requestPending = useRef(false)
  const sync = useBackgroundSync({
    projectId: target?.projectId || '',
    opProjectId: target?.opProjectId,
    opProjectName: target?.opProjectName,
    config: target?.config,
    autoRestoreJob: false,
  })

  const startSyncFor = useCallback((nextTarget: SyncTarget) => {
    if (requestPending.current || sync.isSyncing) {
      toast({ title: 'Sync Already Running', description: 'A Ticket Bowl sync is already in progress.' })
      return
    }
    sync.dismissSuccessNotification()
    sync.dismissErrorNotification()
    requestPending.current = true
    setTarget(nextTarget)
    setStartRequested(true)
  }, [sync.isSyncing, sync.dismissSuccessNotification, sync.dismissErrorNotification, toast])

  useEffect(() => {
    if (!startRequested || !target) return
    setStartRequested(false)
    void sync.startSync().finally(() => { requestPending.current = false })
  }, [startRequested, target, sync.startSync])

  useEffect(() => {
    if (!sync.isSyncing) return
    return beginIdleOperation('ticket-bowl-sync')
  }, [sync.isSyncing])

  const progress = sync.syncProgress
  const percent = progress ? getSyncProgressPercent(progress) : 0

  const activeProjectId = target?.projectId || null
  const contextValue = useMemo<TicketBowlSyncContextValue>(
    () => ({ ...sync, activeProjectId, startSyncFor }),
    [sync, activeProjectId, startSyncFor],
  )

  return (
    <TicketBowlSyncContext.Provider value={contextValue}>
      {children}
      {sync.isSyncing && (
        <Link
          to={ROUTES.ticketBowl}
          className="fixed bottom-5 right-5 z-50 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 shadow-xl"
          aria-label={`Syncing Ticket Bowl, approximately ${percent} percent. View Ticket Bowl`}
        >
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
            <span className="flex-1 text-xs font-semibold text-[var(--text-primary)]">Syncing Ticket Bowl</span>
            <span className="text-xs tabular-nums text-[var(--accent)]">{percent}%</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--hover)]" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${percent}%` }} />
          </div>
        </Link>
      )}
      <SyncNotification
        type="success"
        isVisible={sync.showSuccessNotification}
        onDismiss={sync.dismissSuccessNotification}
        totalSynced={sync.syncResult?.totalSynced || 0}
        eventsFound={sync.syncResult?.eventsFound || 0}
        autoHideDelay={8000}
      />
      <SyncNotification
        type="error"
        isVisible={sync.showErrorNotification}
        onDismiss={sync.dismissErrorNotification}
        onRetry={sync.retrySync}
        errorMessage={sync.syncResult?.errorMessage}
        autoHideDelay={0}
      />
    </TicketBowlSyncContext.Provider>
  )
}
