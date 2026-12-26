import React, { useEffect, useRef } from 'react'

type ThemeId = 'light' | 'dark'

export interface ReportNavItem {
  id: string
  label: string
  show?: boolean
}

interface ReportNavigatorProps {
  theme: ThemeId
  items: ReportNavItem[]
  activeSection: string
  onNavigate: (sectionId: string) => void
}

/**
 * Soft Modern Fintech capsule navigator — ensures the active pill selection has crisp contrast
 * in both Light Mode (#111111 pill with #FFFFFF text + #DDF53A dot, bypassing global `.light .text-white`)
 * and Dark Mode (#DDF53A lime pill with #111111 text), and stays scrolled into view.
 */
export const ReportNavigator: React.FC<ReportNavigatorProps> = ({
  theme,
  items,
  activeSection,
  onNavigate
}) => {
  const visibleItems = items.filter(item => item.show !== false)
  const navRef = useRef<HTMLDivElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  useEffect(() => {
    const activeBtn = btnRefs.current[activeSection]
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
    }
  }, [activeSection])

  return (
    <nav
      ref={navRef}
      className={`flex items-center gap-1 overflow-x-auto scrollbar-none py-1 px-1.5 rounded-full w-full max-w-full transition-colors duration-200 ${
        theme === 'dark'
          ? 'bg-white/[0.04] border border-white/[0.07]'
          : 'bg-[#EAEAE6] border border-black/[0.05]'
      }`}
      aria-label="Report sections"
    >
      {visibleItems.map(item => {
        const isActive = activeSection === item.id
        return (
          <button
            key={item.id}
            ref={el => {
              btnRefs.current[item.id] = el
            }}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-current={isActive ? 'page' : undefined}
            style={
              isActive
                ? theme === 'dark'
                  ? { backgroundColor: '#DDF53A', color: '#111111' }
                  : { backgroundColor: '#111111', color: '#FFFFFF' }
                : undefined
            }
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all duration-200 select-none ${
              isActive
                ? 'font-semibold shadow-sm'
                : theme === 'dark'
                  ? 'text-[#A8A8A0] hover:text-[#F5F5F3] hover:bg-white/[0.06] font-normal'
                  : 'text-[#5C5C56] hover:text-[#111111] hover:bg-black/[0.05] font-normal'
            }`}
          >
            {isActive && (
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: theme === 'dark' ? '#111111' : '#DDF53A' }}
              />
            )}
            {item.label}
          </button>
        )
      })}
    </nav>
  )
}
