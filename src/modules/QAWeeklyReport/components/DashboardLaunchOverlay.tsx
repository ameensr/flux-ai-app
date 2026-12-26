import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { DotMatrixLaunchLoader } from './DotMatrixLaunchLoader'
import { CinematicBoardroomIntro } from '@/components/CinematicBoardroomIntro'
import type { ReportHeroScreenData } from '@/components/CinematicBoardroomIntro/reportHeroScreen'
import {
  DEFAULT_BOARDROOM_ANIMATION_ENABLED,
  fetchProjectBoardroomConfig,
  getCachedBoardroomAnimationEnabled,
} from '@/modules/ProjectHub/projectConfig'

const ENABLE_DOT_MATRIX_LAUNCH = false

interface DashboardLaunchOverlayProps {
  open: boolean
  projectId?: string
  projectConfigPending?: boolean
  projectName?: string
  seniorName?: string
  meetingWith?: string
  teamMembers?: string[]
  supportEmailsCount?: number
  newFeaturesCount?: number
  weekStart?: string
  weekEnd?: string
  onComplete: () => void
  children?: React.ReactNode
  heroScreen?: ReportHeroScreenData
}

export const DashboardLaunchOverlay: React.FC<DashboardLaunchOverlayProps> = ({
  open,
  projectId,
  projectConfigPending = false,
  projectName,
  seniorName,
  meetingWith,
  teamMembers,
  supportEmailsCount = 0,
  newFeaturesCount = 0,
  weekStart,
  weekEnd,
  onComplete,
  children,
  heroScreen,
}) => {
  const [dotMatrixDone, setDotMatrixDone] = useState(false)
  const [finishing, setFinishing] = useState(false)

  // Determine initial configuration synchronously if cached or if no project lookup is required
  const [configState, setConfigState] = useState<'checking' | 'enabled' | 'disabled'>(() => {
    if (projectConfigPending) return 'checking'
    if (!projectId && !projectName) return DEFAULT_BOARDROOM_ANIMATION_ENABLED ? 'enabled' : 'disabled'
    const cached = getCachedBoardroomAnimationEnabled({ projectId, projectName })
    if (cached === undefined) return 'checking'
    return cached ? 'enabled' : 'disabled'
  })

  const skippedRef = useRef(false)

  useEffect(() => {
    if (open) {
      setDotMatrixDone(false)
      skippedRef.current = false
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    if (projectConfigPending) {
      setConfigState('checking')
      return
    }
    if (!projectId && !projectName) {
      setConfigState(DEFAULT_BOARDROOM_ANIMATION_ENABLED ? 'enabled' : 'disabled')
      return
    }

    let cancelled = false
    const cached = getCachedBoardroomAnimationEnabled({ projectId, projectName })
    if (cached !== undefined) {
      setConfigState(cached ? 'enabled' : 'disabled')
    } else {
      setConfigState('checking')
    }

    fetchProjectBoardroomConfig({ projectId, projectName }).then(enabled => {
      if (cancelled) return
      setConfigState(enabled ? 'enabled' : 'disabled')
    })

    return () => {
      cancelled = true
    }
  }, [open, projectConfigPending, projectId, projectName])

  // When Boardroom Animation is disabled for this project, skip immediately without mounting Boardroom
  useEffect(() => {
    if (open && configState === 'disabled' && !skippedRef.current) {
      skippedRef.current = true
      onComplete()
    }
  }, [open, configState, onComplete])

  useEffect(() => {
    if (open || !finishing) return
    const timer = window.setTimeout(() => setFinishing(false), 680)
    return () => window.clearTimeout(timer)
  }, [open, finishing])

  const shouldShowOverlay = (open && configState !== 'disabled') || finishing
  const shouldRenderBoardroom = open && configState === 'enabled'
  const title = projectName || 'Executive Briefing'
  const subtitle = weekStart && weekEnd
    ? `QA Report Sprint: ${weekStart} – ${weekEnd}`
    : 'Executive QA & Engineering Overview'
  const finishLaunch = () => {
    setFinishing(true)
    onComplete()
  }

  return (
    <>
      {/* Keep the dashboard mounted while the boardroom covers it. */}
      <div aria-hidden={shouldShowOverlay} inert={shouldShowOverlay}>{children}</div>
      {shouldShowOverlay && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000000, overflow: 'hidden', isolation: 'isolate', background: 'var(--bg, #090F18)', opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none', transition: 'opacity 580ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
          <AnimatePresence>
            {shouldRenderBoardroom && ENABLE_DOT_MATRIX_LAUNCH && !dotMatrixDone && (
              <DotMatrixLaunchLoader
                open={!dotMatrixDone}
                onComplete={() => setDotMatrixDone(true)}
                durationMs={1100}
                label="INITIALIZING..."
                sublabel={projectName ? `SP • DEV  //  ${projectName.toUpperCase()}` : 'SP • DEV'}
              />
            )}
          </AnimatePresence>
          {shouldRenderBoardroom && (!ENABLE_DOT_MATRIX_LAUNCH || dotMatrixDone) && (
            <CinematicBoardroomIntro
              projectName={projectName}
              seniorPersonName={seniorName}
              meetingWith={meetingWith}
              teamMembers={teamMembers}
              supportEmailsCount={supportEmailsCount}
              newFeaturesCount={newFeaturesCount}
              weekStart={weekStart}
              weekEnd={weekEnd}
              title={title}
              subtitle={subtitle}
              onComplete={finishLaunch}
              heroScreen={heroScreen}
            />
          )}
        </div>
      )}
    </>
  )
}
