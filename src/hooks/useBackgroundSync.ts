// src/hooks/useBackgroundSync.ts
// Hook for managing background synchronization with non-blocking UI

import { useState, useEffect, useCallback, useRef } from 'react'
import { useToast } from '@/hooks/use-toast'
import type { OpenProjectConfig } from '@/services/openproject'
import {
  syncTicketBowlData,
  fetchTicketBowlSyncStatus,
} from '@/services/ticketbowl-service'
import type {
  TicketBowlSyncStatus,
  TicketBowlSyncProgress,
} from '@/modules/TicketBowl/types'
import {
  createSyncJob,
  getActiveSyncJob,
  updateSyncJob,
  startSyncJob,
  completeSyncJob,
  failSyncJob,
  cancelSyncJob,
  subscribeSyncJob,
  unsubscribeSyncJob,
  type SyncJob,
} from '@/services/syncJobService'
import { emitSyncEvent } from '@/lib/syncReminderEvents'
import { setLastSyncTimestamp } from '@/lib/syncReminderConfig'
import { useAppStore } from '@/store/useAppStore'

export interface UseBackgroundSyncOptions {
  projectId: string
  opProjectId?: number | null
  opProjectName?: string | null
  config?: OpenProjectConfig | null
  autoRestoreJob?: boolean
}

export interface BackgroundSyncState {
  isSyncing: boolean
  isCancelling: boolean
  syncProgress: TicketBowlSyncProgress | null
  showProgressIndicator: boolean
  showSuccessNotification: boolean
  showErrorNotification: boolean
  syncResult: {
    totalSynced: number
    eventsFound: number
    errorMessage?: string
  } | null
  currentJob: SyncJob | null
}

export function useBackgroundSync({
  projectId,
  opProjectId,
  opProjectName,
  config,
  autoRestoreJob = true,
}: UseBackgroundSyncOptions) {
  const { toast } = useToast()
  const user = useAppStore(s => s.user)

  const [state, setState] = useState<BackgroundSyncState>({
    isSyncing: false,
    isCancelling: false,
    syncProgress: null,
    showProgressIndicator: false,
    showSuccessNotification: false,
    showErrorNotification: false,
    syncResult: null,
    currentJob: null,
  })

  const currentJobIdRef = useRef<string | null>(null)
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const syncPromiseRef = useRef<Promise<void> | null>(null)

  // Load sync status
  const [syncStatus, setSyncStatus] = useState<TicketBowlSyncStatus | null>(null)

  const loadSyncStatus = useCallback(async () => {
    if (!projectId) return // Guard against empty projectId
    const status = await fetchTicketBowlSyncStatus(projectId, opProjectId)
    setSyncStatus(status)
  }, [projectId, opProjectId])

  useEffect(() => {
    loadSyncStatus()
  }, [loadSyncStatus])

  // Check for existing active job on mount
  useEffect(() => {
    if (!autoRestoreJob || !projectId) return

    const checkActiveJob = async () => {
      // Check if user previously cancelled a job (stored in sessionStorage)
      const cancelledJobId = sessionStorage.getItem(`cancelled_sync_job_${projectId}`)
      
      const activeJob = await getActiveSyncJob(projectId)

      // Don't restore if:
      // 1. No active job found
      // 2. Job was previously cancelled by user in this session
      // 3. Job status is not running/pending
      if (!activeJob) return
      if (activeJob.status !== 'running' && activeJob.status !== 'pending') return
      if (cancelledJobId === activeJob.id) {
        // User cancelled this job - mark it as cancelled in DB and don't restore
        console.log('[useBackgroundSync] Skipping restore of cancelled job:', activeJob.id)
        await cancelSyncJob(activeJob.id)
        sessionStorage.removeItem(`cancelled_sync_job_${projectId}`)
        return
      }

      // Check if job is stale (created more than 5 minutes ago with no recent updates)
      const jobAge = Date.now() - new Date(activeJob.updated_at || activeJob.created_at).getTime()
      const fiveMinutes = 5 * 60 * 1000
      
      if (jobAge > fiveMinutes && activeJob.status === 'running') {
        // Job appears to be stuck/abandoned - don't restore, mark as failed
        console.log('[useBackgroundSync] Job appears stuck, not restoring:', activeJob.id)
        await failSyncJob(activeJob.id, 'Job was abandoned (no updates for 5+ minutes)')
        return
      }

      // Restore active job state
      currentJobIdRef.current = activeJob.id

      setState(prev => ({
        ...prev,
        isSyncing: true,
        showProgressIndicator: true,
        currentJob: activeJob,
        syncProgress: {
          phase: (activeJob.phase || 'fetching-tickets') as TicketBowlSyncProgress['phase'],
          current: activeJob.progress_current,
          total: activeJob.progress_total,
          message: activeJob.progress_message || 'Synchronizing...',
        },
      }))

      // Subscribe to job updates
      subscribeToJob(activeJob.id)
    }

    checkActiveJob()
  }, [autoRestoreJob, projectId])

  // Subscribe to sync job updates
  const subscribeToJob = useCallback((jobId: string) => {
    // Unsubscribe from previous job if any
    if (unsubscribeRef.current) {
      unsubscribeRef.current()
    }

    const channel = subscribeSyncJob(jobId, (updatedJob) => {
      // Extract totals from result_summary if available
      const totalSynced = updatedJob.result_summary?.totalSynced ?? 0
      const eventsFound = updatedJob.result_summary?.eventsFound ?? 0

      setState(prev => ({
        ...prev,
        currentJob: updatedJob,
        syncProgress: updatedJob.status === 'running' ? {
          phase: (updatedJob.phase || 'fetching-tickets') as TicketBowlSyncProgress['phase'],
          current: updatedJob.progress_current,
          total: updatedJob.progress_total,
          message: updatedJob.progress_message || 'Synchronizing...',
          ticketsSaved: totalSynced,
          eventsFound: eventsFound,
        } : null,
      }))

      // Handle job completion
      if (updatedJob.status === 'completed') {
        handleSyncSuccess(totalSynced, eventsFound)
      } else if (updatedJob.status === 'failed') {
        handleSyncError(updatedJob.error_message || 'Synchronization failed')
      }
    })
    unsubscribeRef.current = () => unsubscribeSyncJob(channel)
  }, [])

  // Cleanup subscription on unmount
  useEffect(() => {
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
      }
    }
  }, [])

  // Handle sync success
  const handleSyncSuccess = useCallback((totalSynced: number, eventsFound: number) => {
    setState(prev => ({
      ...prev,
      isSyncing: false,
      isCancelling: false,
      showProgressIndicator: false,
      showSuccessNotification: true,
      syncResult: { totalSynced, eventsFound },
    }))

    // Update last sync timestamp
    if (user?.id) {
      setLastSyncTimestamp(user.id, new Date().toISOString())
    }

    // Emit success event
    emitSyncEvent('sync:success')

    // Refresh sync status
    loadSyncStatus()

    // Clear job reference
    currentJobIdRef.current = null
  }, [user, loadSyncStatus])

  // Handle sync error
  const handleSyncError = useCallback((errorMessage: string) => {
    setState(prev => ({
      ...prev,
      isSyncing: false,
      isCancelling: false,
      showProgressIndicator: false,
      showErrorNotification: true,
      syncResult: { totalSynced: 0, eventsFound: 0, errorMessage },
    }))

    // Emit failure event
    emitSyncEvent('sync:fail')

    // Clear job reference
    currentJobIdRef.current = null
  }, [])

  // Start background synchronization
  const startSync = useCallback(async () => {
    if (!config?.openproject_url || !config?.openproject_api_key) {
      toast({
        title: 'OpenProject Not Configured',
        description: 'Please configure your OpenProject API credentials in Project Hub first.',
        variant: 'destructive',
      })
      return
    }

    // Check if already syncing
    if (state.isSyncing || currentJobIdRef.current) {
      toast({
        title: 'Sync Already Running',
        description: 'A synchronization is already in progress for this project.',
      })
      return
    }

    // Create sync job
    let job = await createSyncJob({
      projectId,
      opProjectId,
      opProjectName,
    })

    if (job?.status === 'running') {
      const lastUpdate = new Date(job.updated_at || job.created_at).getTime()
      if (Number.isFinite(lastUpdate) && Date.now() - lastUpdate < 5 * 60 * 1000) {
        toast({
          title: 'Sync Already Running',
          description: 'Another sync is active for this project. Please wait for it to finish.',
        })
        return
      }
      // A stale job may belong to another user and cannot always be cleared
      // through row-level security. Run this requested sync without job tracking.
      job = null
    }

    // The sync job table has stricter RLS than Ticket Bowl's import permission
    // in some deployed databases. Sync directly when job tracking is unavailable.
    currentJobIdRef.current = job?.id ?? null

    // Clear any previous cancelled job marker
    sessionStorage.removeItem(`cancelled_sync_job_${projectId}`)

    setState(prev => ({
      ...prev,
      isSyncing: true,
      isCancelling: false,
      showProgressIndicator: true,
      currentJob: job,
      syncProgress: {
        phase: 'fetching-tickets',
        current: 0,
        total: 0,
        message: 'Starting Ticket Bowl synchronization...',
      },
    }))

    // Emit sync start event
    emitSyncEvent('sync:start')

    // Start actual synchronization in background
    const controller = new AbortController()
    abortControllerRef.current = controller
    const syncPromise = performSync(job?.id ?? null, config, controller.signal)
    const trackedPromise = syncPromise.finally(() => {
      if (abortControllerRef.current === controller) abortControllerRef.current = null
      if (syncPromiseRef.current === trackedPromise) syncPromiseRef.current = null
    })
    syncPromiseRef.current = trackedPromise
  }, [config, projectId, opProjectId, opProjectName, state.isSyncing, toast])

  // Perform actual synchronization
  const performSync = async (
    jobId: string | null,
    syncConfig: OpenProjectConfig,
    abortSignal: AbortSignal
  ) => {
    let progressWriteQueue = Promise.resolve()
    let syncJobId = jobId
    try {
      // Mark job as started
      if (syncJobId) {
        try {
          await startSyncJob(syncJobId)
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          if (!message.includes('sync_jobs_unique_running')) throw error

          const runningJob = await getActiveSyncJob(projectId)
          const lastUpdate = runningJob ? new Date(runningJob.updated_at || runningJob.created_at).getTime() : NaN
          if (runningJob?.status === 'running' && Number.isFinite(lastUpdate) && Date.now() - lastUpdate < 5 * 60 * 1000) {
            throw new Error('Another sync is already running for this project. Wait for it to finish before retrying.')
          }

          // The conflicting running row is stale. Continue the user-requested
          // sync without trying to mark another row as running.
          try {
            await failSyncJob(syncJobId, 'Job tracking unavailable: conflicting stale sync job')
          } catch (trackingError) {
            console.warn('[useBackgroundSync] Could not close pending sync job:', trackingError)
          }
          syncJobId = null
          currentJobIdRef.current = null
          setState(prev => ({ ...prev, currentJob: null }))
        }
      }

      // A stop click can arrive while the job-start request is in flight.
      if (abortSignal.aborted) {
        if (syncJobId) await cancelSyncJob(syncJobId)
        return
      }

      let lastDbProgressAt = 0
      let lastDbProgressPhase = ''

      // Perform sync with progress updates
      const result = await syncTicketBowlData(
        syncConfig,
        projectId,
        opProjectId,
        opProjectName,
        async (progress) => {
          if (abortSignal.aborted) return
          // Update local state immediately for responsive UI
          setState(prev => ({
            ...prev,
            syncProgress: {
              phase: progress.phase,
              current: progress.current,
              total: progress.total,
              message: progress.message || 'Synchronizing...',
              ticketsSaved: progress.ticketsSaved,
              eventsFound: progress.eventsFound,
            },
          }))

          // Throttle cross-tab DB sync_jobs writes (phase change, completion, or >= 1500ms elapsed)
          const now = Date.now()
          const phaseChanged = progress.phase !== lastDbProgressPhase
          const isTerminal = progress.phase === 'complete' || progress.phase === 'committing'
          if (syncJobId && (phaseChanged || isTerminal || now - lastDbProgressAt >= 1500)) {
            lastDbProgressAt = now
            lastDbProgressPhase = progress.phase
            progressWriteQueue = progressWriteQueue.then(async () => {
              await updateSyncJob(syncJobId!, {
                phase: progress.phase,
                progress_current: progress.current,
                progress_total: progress.total,
                progress_message: progress.message || null,
              })
            }).catch(error => {
              console.warn('[useBackgroundSync] Could not save sync progress:', error)
            })
          }
        },
        {
          useIncrementalActivities: true,
          jobId: syncJobId || undefined, // Use direct writes when job tracking is unavailable
          abortSignal,
        }
      )

      await progressWriteQueue
      if (abortSignal.aborted) return
      if (result.success) {
        // Mark job as completed
        if (syncJobId) {
          try {
            await completeSyncJob(syncJobId, {
              totalSynced: result.totalSynced,
              eventsFound: result.eventsFound,
            })
          } catch (trackingError) {
            console.warn('[useBackgroundSync] Data synced, but job completion could not be recorded:', trackingError)
          }
        }
        if (abortSignal.aborted) return
        handleSyncSuccess(result.totalSynced, result.eventsFound)
      } else {
        // Mark job as failed
        if (syncJobId) {
          try {
            await failSyncJob(syncJobId, result.message)
          } catch (trackingError) {
            console.warn('[useBackgroundSync] Could not record failed sync job:', trackingError)
          }
        }
        if (abortSignal.aborted) return
        handleSyncError(result.message)
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Synchronization failed'
      await progressWriteQueue
      if (abortSignal.aborted) return
      if (syncJobId) {
        try {
          await failSyncJob(syncJobId, errorMsg)
        } catch (trackingError) {
          console.warn('[useBackgroundSync] Could not record failed sync job:', trackingError)
        }
      }
      handleSyncError(errorMsg)
    }
  }

  // Dismiss notifications
  const dismissSuccessNotification = useCallback(() => {
    setState(prev => ({
      ...prev,
      showSuccessNotification: false,
      syncResult: null,
    }))
  }, [])

  const dismissErrorNotification = useCallback(() => {
    setState(prev => ({
      ...prev,
      showErrorNotification: false,
      syncResult: null,
    }))
  }, [])

  // Retry sync after error
  const retrySync = useCallback(() => {
    dismissErrorNotification()
    startSync()
  }, [dismissErrorNotification, startSync])

  // Cancel an active sync job
  const cancelSync = useCallback(async () => {
    if (!state.isSyncing || state.isCancelling) return
    const jobId = currentJobIdRef.current || state.currentJob?.id
    setState(prev => ({
      ...prev,
      isCancelling: true,
      syncProgress: prev.syncProgress ? { ...prev.syncProgress, message: 'Stopping Ticket Bowl sync...' } : null,
    }))

    // Abort the browser requests even when sync-job tracking is unavailable.
    abortControllerRef.current?.abort()
    if (jobId) sessionStorage.setItem(`cancelled_sync_job_${projectId}`, jobId)

    try {
      const cancelJob = jobId ? cancelSyncJob(jobId) : Promise.resolve(true)
      await Promise.all([cancelJob, syncPromiseRef.current])
    } catch (error) {
      console.warn('[useBackgroundSync] Sync stop cleanup failed:', error)
    } finally {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
      currentJobIdRef.current = null
      setState(prev => ({
        ...prev,
        isSyncing: false,
        isCancelling: false,
        showProgressIndicator: false,
        syncProgress: null,
        currentJob: null,
      }))
      emitSyncEvent('sync:fail')
      toast({ title: 'Sync stopped', description: 'Ticket Bowl synchronization has stopped.' })
      void loadSyncStatus()
    }
  }, [toast, state.currentJob, state.isSyncing, state.isCancelling, projectId, loadSyncStatus])

  return {
    // State
    isSyncing: state.isSyncing,
    isCancelling: state.isCancelling,
    syncProgress: state.syncProgress,
    showProgressIndicator: state.showProgressIndicator,
    showSuccessNotification: state.showSuccessNotification,
    showErrorNotification: state.showErrorNotification,
    syncResult: state.syncResult,
    currentJob: state.currentJob,
    canCancelSync: state.isSyncing && !state.isCancelling && !['committing', 'complete'].includes(state.syncProgress?.phase || ''),
    syncStatus,

    // Actions
    startSync,
    cancelSync,
    retrySync,
    dismissSuccessNotification,
    dismissErrorNotification,
    loadSyncStatus,
  }
}

