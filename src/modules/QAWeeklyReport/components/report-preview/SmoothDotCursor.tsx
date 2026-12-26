import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

interface SmoothDotCursorProps {
  enabled: boolean
  theme: 'light' | 'dark'
}

/**
 * Premium Smooth Dot Cursor for /report-preview
 *
 * Features:
 * - Fluid requestAnimationFrame lerp interpolation with zero React re-renders on pointermove
 * - Subtle ambient shadow glow that blooms softly while moving
 * - Adapts cleanly to dark and light backgrounds
 * - Respects prefers-reduced-motion (snaps without interpolation lag)
 * - Auto-disabled on touch devices (pointer: coarse)
 * - Tactile micro-interactions on interactive hover and click
 * - portal-mounted to document.body for unaffected fixed positioning
 */
export const SmoothDotCursor: React.FC<SmoothDotCursorProps> = ({ enabled, theme }) => {
  const cursorRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!enabled) return

    // Disable completely on touch / mobile devices with coarse pointer
    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        (!window.matchMedia('(pointer: fine)').matches && 'ontouchstart' in window))

    if (isTouchDevice) return

    const cursorEl = cursorRef.current
    if (!cursorEl) return

    // Add global class to hide system cursor everywhere (including portals/modals)
    document.documentElement.classList.add('qaly-custom-cursor-active')

    // Inject global style into head to ensure it has highest priority
    const styleId = 'qaly-custom-cursor-style'
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style')
      style.id = styleId
      style.textContent = `
        html.qaly-custom-cursor-active,
        html.qaly-custom-cursor-active body,
        html.qaly-custom-cursor-active *,
        html.qaly-custom-cursor-active *::before,
        html.qaly-custom-cursor-active *::after {
          cursor: none !important;
        }
      `
      document.head.appendChild(style)
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let targetX = -100
    let targetY = -100
    let currentX = -100
    let currentY = -100
    let lastX = -100
    let lastY = -100
    let velocityX = 0
    let velocityY = 0
    let isMoving = false
    let isVisible = false
    let stopTimeout: number | null = null
    let rafId: number | null = null
    let lastTime = performance.now()

    // Smoother lerp with velocity-based adaptive smoothing
    const BASE_LERP = prefersReducedMotion ? 1 : 0.18
    const MAX_LERP = prefersReducedMotion ? 1 : 0.35

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return

      targetX = e.clientX
      targetY = e.clientY

      if (!isVisible) {
        isVisible = true
        // Initialize position on first detected move inside viewport
        if (currentX < 0) {
          currentX = targetX
          currentY = targetY
        }
        cursorEl.style.opacity = '1'
      }

      // Check movement delta for "subtle shadow glow while moving"
      const delta = Math.hypot(targetX - lastX, targetY - lastY)
      if (delta > 1.2) {
        if (!isMoving) {
          isMoving = true
          cursorEl.setAttribute('data-moving', 'true')
        }
        if (stopTimeout) window.clearTimeout(stopTimeout)
        stopTimeout = window.setTimeout(() => {
          isMoving = false
          cursorEl.removeAttribute('data-moving')
        }, 110)
        lastX = targetX
        lastY = targetY
      }
    }

    const handlePointerOver = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      const interactive = target.closest(
        'button, a, input, textarea, select, [role="button"], [role="tab"], [role="switch"], [tabindex]:not([tabindex="-1"])'
      )
      if (interactive) {
        cursorEl.setAttribute('data-interactive', 'true')
      } else {
        cursorEl.removeAttribute('data-interactive')
      }
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      cursorEl.setAttribute('data-pressed', 'true')
    }

    const handlePointerUp = () => {
      cursorEl.removeAttribute('data-pressed')
    }

    const handleMouseLeave = () => {
      isVisible = false
      cursorEl.style.opacity = '0'
      cursorEl.removeAttribute('data-moving')
      cursorEl.removeAttribute('data-interactive')
      cursorEl.removeAttribute('data-pressed')
    }

    const handleMouseEnter = () => {
      isVisible = true
      cursorEl.style.opacity = '1'
    }

    // Animation loop for fluid 60-144fps tracking with adaptive smoothing
    const updateCursor = () => {
      const now = performance.now()
      const dt = Math.min((now - lastTime) / 16.67, 2) // Normalize to ~60fps, cap at 2x
      lastTime = now

      if (prefersReducedMotion) {
        currentX = targetX
        currentY = targetY
      } else {
        // Calculate velocity for adaptive lerp
        const dx = targetX - currentX
        const dy = targetY - currentY
        const distance = Math.sqrt(dx * dx + dy * dy)
        
        // Adaptive lerp: faster when far, smoother when close
        const adaptiveLerp = BASE_LERP + Math.min(distance / 200, 1) * (MAX_LERP - BASE_LERP)
        const smoothedLerp = 1 - Math.pow(1 - adaptiveLerp, dt)
        
        // Apply velocity smoothing for extra fluidity
        velocityX = velocityX * 0.7 + dx * smoothedLerp * 0.3
        velocityY = velocityY * 0.7 + dy * smoothedLerp * 0.3
        
        currentX += dx * smoothedLerp + velocityX * 0.15
        currentY += dy * smoothedLerp + velocityY * 0.15
      }

      cursorEl.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`
      rafId = window.requestAnimationFrame(updateCursor)
    }

    rafId = window.requestAnimationFrame(updateCursor)

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerover', handlePointerOver, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    window.addEventListener('pointerup', handlePointerUp, { passive: true })
    document.documentElement.addEventListener('mouseleave', handleMouseLeave)
    document.documentElement.addEventListener('mouseenter', handleMouseEnter)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      if (stopTimeout) window.clearTimeout(stopTimeout)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerover', handlePointerOver)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointerup', handlePointerUp)
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave)
      document.documentElement.removeEventListener('mouseenter', handleMouseEnter)
      // Remove global cursor hiding class and style
      document.documentElement.classList.remove('qaly-custom-cursor-active')
      const style = document.getElementById('qaly-custom-cursor-style')
      if (style) style.remove()
    }
  }, [enabled])

  if (!enabled || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <>
      <style>{`
        .qaly-smooth-dot-cursor {
          position: fixed;
          top: 0;
          left: 0;
          z-index: 999999;
          pointer-events: none !important;
          user-select: none;
          contain: layout style;
          will-change: transform, opacity;
          transform: translate3d(-100px, -100px, 0) translate(-50%, -50%);
          transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .qaly-smooth-dot-cursor .qaly-cursor-aura {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 26px;
          height: 26px;
          transform: translate(-50%, -50%) scale(0.8);
          border-radius: 50%;
          pointer-events: none;
          opacity: 0.35;
          transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1),
                      opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .qaly-smooth-dot-cursor[data-moving="true"] .qaly-cursor-aura {
          transform: translate(-50%, -50%) scale(1.35);
          opacity: 0.8;
        }

        .qaly-smooth-dot-cursor.theme-dark .qaly-cursor-aura {
          background: radial-gradient(circle, rgba(221, 245, 58, 0.52) 0%, rgba(158, 176, 120, 0.24) 45%, transparent 70%);
          filter: blur(1.5px);
        }

        .qaly-smooth-dot-cursor.theme-dark .qaly-cursor-dot {
          background: radial-gradient(circle at 35% 35%, #f4ff8c 0%, #DDF53A 62%, #b2cf1c 100%);
          box-shadow:
            0 0 6px 1.5px rgba(221, 245, 58, 0.78),
            0 0 16px 3px rgba(186, 214, 38, 0.42),
            0 2px 6px rgba(0, 0, 0, 0.75);
        }

        .qaly-smooth-dot-cursor.theme-dark[data-moving="true"] .qaly-cursor-dot {
          box-shadow:
            0 0 10px 2.5px rgba(221, 245, 58, 0.95),
            0 0 24px 6px rgba(186, 214, 38, 0.62),
            0 3px 10px rgba(0, 0, 0, 0.85);
        }

        .qaly-smooth-dot-cursor.theme-light .qaly-cursor-aura {
          background: radial-gradient(circle, rgba(221, 245, 58, 0.62) 0%, rgba(124, 139, 92, 0.22) 48%, transparent 72%);
          filter: blur(1.5px);
        }

        .qaly-smooth-dot-cursor.theme-light .qaly-cursor-dot {
          background: radial-gradient(circle at 35% 35%, #eaff66 0%, #DDF53A 62%, #8ea816 100%);
          box-shadow:
            0 0 0 1.25px rgba(17, 17, 17, 0.72),
            0 2px 8px rgba(110, 128, 30, 0.35),
            0 0 14px rgba(221, 245, 58, 0.65);
        }

        .qaly-smooth-dot-cursor.theme-light[data-moving="true"] .qaly-cursor-dot {
          box-shadow:
            0 0 0 1.5px rgba(17, 17, 17, 0.85),
            0 4px 14px rgba(110, 128, 30, 0.45),
            0 0 20px rgba(221, 245, 58, 0.85);
        }

        .qaly-cursor-dot {
          position: relative;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          pointer-events: none;
          transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1),
                      box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                      background-color 0.2s ease;
        }

        .qaly-smooth-dot-cursor[data-interactive="true"] .qaly-cursor-dot {
          transform: scale(1.3);
        }

        .qaly-smooth-dot-cursor[data-interactive="true"] .qaly-cursor-aura {
          transform: translate(-50%, -50%) scale(1.45);
          opacity: 0.85;
        }

        .qaly-smooth-dot-cursor[data-pressed="true"] .qaly-cursor-dot {
          transform: scale(0.85);
        }

        @media (pointer: coarse) {
          .qaly-smooth-dot-cursor {
            display: none !important;
          }
        }

        @media print {
          .qaly-smooth-dot-cursor {
            display: none !important;
          }
        }
      `}</style>
      <div
        ref={cursorRef}
        className={`qaly-smooth-dot-cursor ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        {/* Ambient shadow glow aura — soft bloom while moving */}
        <div className="qaly-cursor-aura" />
        {/* Precision core dot */}
        <div className="qaly-cursor-dot" />
      </div>
    </>,
    document.body
  )
}
