import React from 'react'
import { ROUTES } from '@/lib/routes'

interface Props { children: React.ReactNode; fallback?: React.ReactNode }
interface State { hasError: boolean; error: Error | null }

const CHUNK_RELOAD_KEY = 'qaly-chunk-reload-attempted'

/**
 * Returns true if the error looks like a Vite/Rollup chunk load failure.
 * This happens when the browser has stale cached assets after a redeployment.
 */
function isChunkLoadError(error: Error | null): boolean {
  if (!error) return false
  const msg = error.message ?? ''
  const name = error.name ?? ''
  return (
    name === 'ChunkLoadError' ||
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Loading chunk \d+ failed/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg)
  )
}

/** Default error fallback UI - shows inline error instead of redirecting */
function DefaultErrorFallback({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-center">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
        style={{ background: 'rgba(239, 68, 68, 0.1)' }}
      >
        <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <h2 className="text-xl font-semibold text-text-primary mb-2">Something went wrong</h2>
      <p className="text-sm text-text-muted mb-4 max-w-md">
        {error?.message || 'An unexpected error occurred. Please try again.'}
      </p>
      <div className="flex gap-3">
        <button
          onClick={onRetry}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-[#142B4A] dark:bg-[#7898BA] text-white dark:text-[#09111C] hover:opacity-90 transition-opacity"
        >
          Try Again
        </button>
        <button
          onClick={() => window.location.href = ROUTES.dashboard}
          className="px-4 py-2 text-sm font-medium rounded-lg border border-border text-text-secondary hover:bg-surface-secondary transition-colors"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  )
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const safeMsg = String(error?.message ?? '').replace(/[\r\n]/g, ' ')
    const safeStack = String(info.componentStack ?? '').replace(/[\r\n]/g, ' ')
    console.error('[ErrorBoundary]', safeMsg, safeStack)

    // Stale cached chunks after a redeployment cause "Failed to fetch dynamically
    // imported module" errors in browsers with a warm cache (not incognito).
    // Auto-reload once to let the browser fetch the fresh assets.
    if (isChunkLoadError(error)) {
      try {
        const alreadyRetried = sessionStorage.getItem(CHUNK_RELOAD_KEY)
        if (!alreadyRetried) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, '1')
          window.location.reload()
        }
      } catch {
        // sessionStorage unavailable — just fall through to the error UI
      }
    }
  }

  handleRetry = () => {
    // Clear the reload guard so a manual retry can trigger a fresh reload if needed
    try { sessionStorage.removeItem(CHUNK_RELOAD_KEY) } catch { /* ignore */ }
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (!this.state.hasError) return this.props.children
    if (this.props.fallback) return this.props.fallback
    // Show inline error UI instead of redirecting to 404
    return <DefaultErrorFallback error={this.state.error} onRetry={this.handleRetry} />
  }
}

/** Lightweight inline boundary — shows nothing on failure, just removes the broken subtree */
export class SilentBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, error: null }
  static getDerivedStateFromError(error: Error): State { return { hasError: true, error } }
  componentDidCatch(error: Error) {
    const safeMsg = String(error?.message ?? '').replace(/[\r\n]/g, ' ')
    console.error('[SilentBoundary]', safeMsg)
  }
  render() { return this.state.hasError ? (this.props.fallback ?? null) : this.props.children }
}
