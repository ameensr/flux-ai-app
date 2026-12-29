// src/hooks/useTicketBowl.ts
// React hook encapsulating state, progressive loading, queries, sync, and interactions for Ticket Bowl

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '@/hooks/use-toast'
import { ROUTES } from '@/lib/routes'
import type { OpenProjectConfig } from '@/services/openproject'
import {
  queryTicketBowlWorkPackages,
  fetchTicketForwardingHistory,
  fetchTicketTestingStatusHistory,
  fetchTicketBowlDashboardStats,
  quickFetchByForwardedDate,
} from '@/services/ticketbowl-service'
import type {
  TicketBowlWorkPackage,
  TicketBowlForwardingEvent,
  TicketBowlTestingStatusEvent,
  TicketBowlFilters,
  TicketBowlDashboardStats,
  ForwardingHistoryVerification,
  QuickSearchResult,
  QuickSearchProgress,
} from '@/modules/TicketBowl/types'

export interface UseTicketBowlOptions {
  projectId: string
  opProjectId?: number | null
  config?: OpenProjectConfig | null
  autoLoad?: boolean
}

const DEFAULT_FILTERS: Omit<TicketBowlFilters, 'projectId'> = {
  opProjectId: null,
  forwardedFrom: null,
  forwardedTo: null,
  typeName: null,
  statusName: null,
  priorityName: null,
  testingStatus: null,
  isQAMissed: null,
  authorName: null,
  assigneeName: null,
  historyVerificationStatus: null,
  search: null,
  pageSize: 25,
  page: 1,
}

const EMPTY_STATS: TicketBowlDashboardStats = {
  totalUniqueTickets: 0,
  totalForwardingEvents: 0,
  repeatForwardedTickets: 0,
  unavailableHistoryTickets: 0,
  currentTestingStatusCounts: {},
  qaMissedCounts: {},
  typeCounts: {},
  statusCounts: {},
  priorityCounts: {},
  historyVerificationCounts: {},
}

export function useTicketBowl({
  projectId,
  opProjectId,
  config,
  autoLoad = true,
}: UseTicketBowlOptions) {
  const { toast } = useToast()
  const navigate = useNavigate()

  // Filters State
  const [filters, setFiltersState] = useState<TicketBowlFilters>({
    projectId,
    ...DEFAULT_FILTERS,
    opProjectId: opProjectId || null,
  })

  // Synchronize projectId and opProjectId when changed externally
  useEffect(() => {
    setFiltersState(prev => ({
      ...prev,
      projectId,
      opProjectId: opProjectId || null,
      page: 1,
    }))
  }, [projectId, opProjectId])

  // Data Loading States
  const [tickets, setTickets] = useState<TicketBowlWorkPackage[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [listReady, setListReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Dashboard Stats State
  const [stats, setStats] = useState<TicketBowlDashboardStats>(EMPTY_STATS)
  const [statsLoading, setStatsLoading] = useState(false)
  const [statsError, setStatsError] = useState<string | null>(null)

  // Keep type options from the unfiltered cache even when a filter narrows stats.
  const [availableTypes, setAvailableTypes] = useState<Array<{ id: number; name: string }>>([])
  useEffect(() => {
    activeStatsRequestIdRef.current++
    setAvailableTypes([])
    setStats(EMPTY_STATS)
  }, [projectId])

  // History Modal State
  const [selectedTicketForHistory, setSelectedTicketForHistory] = useState<TicketBowlWorkPackage | null>(null)
  const [historyEvents, setHistoryEvents] = useState<TicketBowlForwardingEvent[]>([])
  const [testingStatusHistory, setTestingStatusHistory] = useState<TicketBowlTestingStatusEvent[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  // Selected Tickets for Batch Export
  const [selectedTicketIds, setSelectedTicketIds] = useState<Set<number>>(new Set())

  // Quick Search State
  const [quickSearchMode, setQuickSearchMode] = useState(false)
  const [quickSearchResults, setQuickSearchResults] = useState<QuickSearchResult[]>([])
  const [quickSearchLoading, setQuickSearchLoading] = useState(false)
  const [quickSearchProgress, setQuickSearchProgress] = useState<QuickSearchProgress | null>(null)
  const [quickSearchError, setQuickSearchError] = useState<string | null>(null)

  // Request race-condition guard
  const activeRequestIdRef = useRef(0)
  const activeStatsRequestIdRef = useRef(0)

  useEffect(() => setListReady(false), [projectId, opProjectId])

  // PROGRESSIVE STEP 2: Load cached ticket data fast (first page independent of analytics)
  const loadTickets = useCallback(async () => {
    if (!projectId) return
    const currentRequestId = ++activeRequestIdRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await queryTicketBowlWorkPackages(filters)
      // Discard stale response if a newer search was initiated
      if (currentRequestId === activeRequestIdRef.current) {
        setTickets(result.items)
        setTotal(result.total)
        setTotalPages(result.totalPages)
        setListReady(true)
      }
    } catch (err) {
      if (currentRequestId === activeRequestIdRef.current) {
        const msg = err instanceof Error ? err.message : 'Failed to query tickets'
        setError(msg)
        setTickets([])
        setTotal(0)
        setTotalPages(1)
        setListReady(true)
      }
    } finally {
      if (currentRequestId === activeRequestIdRef.current) {
        setLoading(false)
      }
    }
  }, [filters, projectId])

  // PROGRESSIVE STEP 3: Load summary analytics in parallel
  const statsFilters = useMemo(() => ({ ...filters, page: 1, pageSize: DEFAULT_FILTERS.pageSize }), [
    filters.projectId, filters.opProjectId, filters.forwardedFrom, filters.forwardedTo,
    filters.typeName, filters.statusName, filters.priorityName, filters.testingStatus,
    filters.isQAMissed, filters.authorName, filters.assigneeName,
    filters.historyVerificationStatus, filters.search,
  ])

  const loadDashboardStats = useCallback(async () => {
    if (!projectId) return
    const currentRequestId = ++activeStatsRequestIdRef.current
    setStatsLoading(true)
    setStatsError(null)
    try {
      const statsData = await fetchTicketBowlDashboardStats(statsFilters)
      if (currentRequestId === activeStatsRequestIdRef.current) {
        setStats(statsData)
        setAvailableTypes(previous => {
          const names = new Set([...previous.map(type => type.name), ...Object.keys(statsData.typeCounts)])
          return [...names].sort().map((name, id) => ({ id, name }))
        })
      }
    } catch (err) {
      if (currentRequestId === activeStatsRequestIdRef.current) {
        console.warn('[Ticket Bowl] Failed to load dashboard stats:', err)
        setStatsError(err instanceof Error ? err.message : 'Failed to load dashboard statistics')
        setStats(EMPTY_STATS)
      }
    } finally {
      if (currentRequestId === activeStatsRequestIdRef.current) setStatsLoading(false)
    }
  }, [statsFilters, projectId])

  useEffect(() => {
    if (autoLoad && projectId && filters.projectId === projectId && filters.opProjectId === (opProjectId || null)) {
      loadTickets()
    }
  }, [autoLoad, projectId, opProjectId, filters, loadTickets])

  useEffect(() => {
    if (autoLoad && listReady && projectId && statsFilters.projectId === projectId && statsFilters.opProjectId === (opProjectId || null)) {
      loadDashboardStats()
    }
  }, [autoLoad, listReady, projectId, opProjectId, statsFilters, loadDashboardStats])

  // Set individual filters and reset to page 1
  const setFilters = useCallback((updates: Partial<TicketBowlFilters>) => {
    setFiltersState(prev => ({
      ...prev,
      ...updates,
      page: updates.page ?? 1,
    }))
  }, [])

  // Reset all filters to defaults
  const resetFilters = useCallback(() => {
    setFiltersState({
      projectId,
      ...DEFAULT_FILTERS,
      opProjectId: opProjectId || null,
    })
    setSelectedTicketIds(new Set())
  }, [projectId, opProjectId])

  // Toggle filter to view only unavailable history tickets
  const toggleViewUnavailableHistory = useCallback(() => {
    setFiltersState(prev => ({
      ...prev,
      historyVerificationStatus:
        prev.historyVerificationStatus === 'unavailable' ? null : 'unavailable',
      page: 1,
    }))
  }, [])

  // Page navigation
  const setPage = useCallback((newPage: number) => {
    setFiltersState(prev => ({ ...prev, page: Math.max(1, newPage) }))
  }, [])

  // Page size selection (10, 25, 50, 100)
  const setPageSize = useCallback((newPageSize: number) => {
    setFiltersState(prev => ({ ...prev, pageSize: newPageSize, page: 1 }))
  }, [])

  // PROGRESSIVE STEP 4: On-demand Forwarding History inspection
  const openHistoryModal = useCallback(async (wp: TicketBowlWorkPackage) => {
    setSelectedTicketForHistory(wp)
    setHistoryLoading(true)
    try {
      const [events, statusHistory] = await Promise.all([
        fetchTicketForwardingHistory(wp.project_id, wp.work_package_id),
        fetchTicketTestingStatusHistory(wp.project_id, wp.work_package_id),
      ])
      setHistoryEvents(events)
      setTestingStatusHistory(statusHistory)
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  const closeHistoryModal = useCallback(() => {
    setSelectedTicketForHistory(null)
    setHistoryEvents([])
    setTestingStatusHistory([])
  }, [])

  // Toggle Quick Search Mode
  const toggleQuickSearchMode = useCallback(() => {
    setQuickSearchMode(prev => {
      if (prev) {
        // Exiting quick search mode - clear results
        setQuickSearchResults([])
        setQuickSearchError(null)
        setQuickSearchProgress(null)
      }
      return !prev
    })
  }, [])

  // Execute Quick Search
  const executeQuickSearch = useCallback(async () => {
    if (!config?.openproject_url || !config?.openproject_api_key) {
      toast({
        title: 'OpenProject Not Configured',
        description: 'Please configure your OpenProject API credentials first.',
        variant: 'destructive',
      })
      return
    }

    if (!filters.forwardedFrom || !filters.forwardedTo) {
      toast({
        title: 'Date Range Required',
        description: 'Please select both From and To dates for Quick Search.',
        variant: 'destructive',
      })
      return
    }

    setQuickSearchLoading(true)
    setQuickSearchError(null)
    setQuickSearchResults([])

    try {
      const { results, totalInspected, source } = await quickFetchByForwardedDate(
        config,
        filters.forwardedFrom,
        filters.forwardedTo,
        opProjectId,
        progress => setQuickSearchProgress(progress),
        projectId // Pass projectId for local DB query
      )

      setQuickSearchResults(results)
      const sourceText = source === 'local' ? 'from local database' : 'from OpenProject'
      toast({
        title: 'Quick Search Complete',
        description: `Found ${results.length} tickets ${sourceText} (${totalInspected} checked).`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quick search failed'
      setQuickSearchError(msg)
      toast({
        title: 'Quick Search Failed',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setQuickSearchLoading(false)
      setQuickSearchProgress(null)
    }
  }, [config, filters.forwardedFrom, filters.forwardedTo, opProjectId, projectId, toast])

  // Clear Quick Search Results
  const clearQuickSearch = useCallback(() => {
    setQuickSearchResults([])
    setQuickSearchError(null)
    setQuickSearchProgress(null)
  }, [])

  // Toggle Ticket Selection
  const toggleSelectTicket = useCallback((wpId: number) => {
    setSelectedTicketIds(prev => {
      const next = new Set(prev)
      if (next.has(wpId)) next.delete(wpId)
      else next.add(wpId)
      return next
    })
  }, [])

  const selectAllCurrentPage = useCallback(() => {
    setSelectedTicketIds(prev => {
      const next = new Set(prev)
      tickets.forEach(t => next.add(t.work_package_id))
      return next
    })
  }, [tickets])

  const clearSelection = useCallback(() => {
    setSelectedTicketIds(new Set())
  }, [])

  // Export to Release Task Tracker
  const exportToReleaseTracker = useCallback((itemsToExport?: TicketBowlWorkPackage[]) => {
    const targets = itemsToExport || tickets.filter(t => selectedTicketIds.has(t.work_package_id))
    if (targets.length === 0) {
      toast({
        title: 'No Tickets Selected',
        description: 'Please select at least one ticket to export to Release Task Tracker.',
      })
      return
    }

    const payload = targets.map(t => ({
      openproject_id: t.work_package_id,
      product_name: t.op_project_name || 'OpenProject',
      release_version: t.release_tag || t.version_name || 'Release 1.0',
      description: `[OP#${t.work_package_id}] ${t.subject}`,
      priority: t.priority_name || 'Medium',
      received_date_time: t.matched_forwarded_at || t.latest_forwarded_at || new Date().toISOString(),
    }))

    sessionStorage.setItem('ticketbowl_export_release', JSON.stringify(payload))
    sessionStorage.setItem('storypot_export_release', JSON.stringify(payload))
    toast({
      title: 'Exported to Release Task Tracker',
      description: `${payload.length} ticket(s) prepared for Release Task Tracker.`,
    })
    navigate(`${ROUTES.releaseTracker}?import=ticketbowl`)
  }, [tickets, selectedTicketIds, toast, navigate])

  // Export to Support Issue Tracker
  const exportToSupportTracker = useCallback((itemsToExport?: TicketBowlWorkPackage[]) => {
    const targets = itemsToExport || tickets.filter(t => selectedTicketIds.has(t.work_package_id))
    if (targets.length === 0) {
      toast({
        title: 'No Tickets Selected',
        description: 'Please select at least one ticket to export to Support Issue Tracker.',
      })
      return
    }

    const payload = targets.map(t => ({
      openproject_id: t.work_package_id,
      product_name: t.op_project_name || 'OpenProject',
      description: `[OP#${t.work_package_id}] ${t.subject}`,
      received_date: (t.matched_forwarded_at || t.latest_forwarded_at || new Date().toISOString()).split('T')[0],
      is_qa_missed: t.is_qa_missed === 'Yes' ? 'Yes' : 'No',
    }))

    sessionStorage.setItem('ticketbowl_export_support', JSON.stringify(payload))
    sessionStorage.setItem('storypot_export_support', JSON.stringify(payload))
    toast({
      title: 'Exported to Support Issue Tracker',
      description: `${payload.length} ticket(s) prepared for Support Issue Tracker.`,
    })
    navigate(`${ROUTES.supportTracker}?import=ticketbowl`)
  }, [tickets, selectedTicketIds, toast, navigate])

  // Export every ticket matching the current filters, not just the visible page.
  const exportToCsv = useCallback(async () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`

    const headers = [
      'Ticket ID',
      'Subject',
      'Type',
      'Priority',
      'Status',
      'Testing Status',
      'Is QA Missed',
      'History Verification',
      'Last Forwarded Date',
      'Last Forwarded By',
      'Forwarding Count',
      'Author',
      'Assignee',
    ]

    try {
      const allTickets: TicketBowlWorkPackage[] = []
      let exportPage = 1
      let totalPages = 1
      do {
        const result = await queryTicketBowlWorkPackages({ ...filters, page: exportPage, pageSize: 500 })
        allTickets.push(...result.items)
        totalPages = result.totalPages
        exportPage++
      } while (exportPage <= totalPages)

      if (allTickets.length === 0) {
        toast({ title: 'No Data', description: 'No tickets match the current filters.' })
        return
      }

    const rows = allTickets.map(t => [
      t.work_package_id,
      t.subject,
      t.type_name,
      t.priority_name,
      t.status_name,
      t.testing_status || '',
      t.is_qa_missed || 'N/A',
      t.history_verification_status || 'unavailable',
      t.matched_forwarded_at ? new Date(t.matched_forwarded_at).toLocaleString() : '',
      t.matched_forwarded_by || 'Unknown',
      t.forwarding_count,
      t.author_name || '',
      t.assignee_name || '',
    ])

    const csvContent = '\uFEFF' + [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `ticket_bowl_export_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    } catch (err) {
      toast({ variant: 'destructive', title: 'CSV Export Failed', description: err instanceof Error ? err.message : 'Could not export tickets.' })
    }
  }, [filters, toast])

  return {
    filters,
    setFilters,
    resetFilters,
    toggleViewUnavailableHistory,
    page: filters.page,
    pageSize: filters.pageSize,
    setPage,
    setPageSize,
    tickets,
    total,
    totalPages,
    loading,
    error,
    stats,
    statsLoading,
    statsError,
    availableTypes,
    selectedTicketForHistory,
    historyEvents,
    testingStatusHistory,
    historyLoading,
    openHistoryModal,
    closeHistoryModal,
    selectedTicketIds,
    toggleSelectTicket,
    selectAllCurrentPage,
    clearSelection,
    exportToReleaseTracker,
    exportToSupportTracker,
    exportToCsv,
    refreshTickets: loadTickets,
    refreshStats: loadDashboardStats,
    // Quick Search
    quickSearchMode,
    toggleQuickSearchMode,
    quickSearchResults,
    quickSearchLoading,
    quickSearchProgress,
    quickSearchError,
    executeQuickSearch,
    clearQuickSearch,
  }
}
