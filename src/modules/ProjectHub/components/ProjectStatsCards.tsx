// src/modules/ProjectHub/components/ProjectStatsCards.tsx
// Creative Cinematic Fintech statistics cards for Project Hub with light/dark mode support

import React from 'react'
import { motion } from 'framer-motion'
import { FolderKanban, FolderOpen, CheckCircle2, Users } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import type { ProjectStats } from '../types'

interface ProjectStatsCardsProps {
  stats: ProjectStats
}

export function ProjectStatsCards({ stats }: ProjectStatsCardsProps) {
  const { isDark } = useTheme()

  const cards = [
    {
      label: 'Total Projects',
      value: stats.total_projects,
      icon: FolderKanban,
      bgColor: isDark ? 'rgba(120, 152, 186, 0.14)' : 'rgba(20, 43, 74, 0.08)',
      iconColor: isDark ? '#9EB8D4' : '#142B4A',
    },
    {
      label: 'Active Projects',
      value: stats.active_projects,
      icon: FolderOpen,
      bgColor: isDark ? 'rgba(78, 173, 135, 0.14)' : 'rgba(47, 122, 93, 0.09)',
      iconColor: isDark ? '#4EAD87' : '#2F7A5D',
    },
    {
      label: 'Completed',
      value: stats.completed_projects,
      icon: CheckCircle2,
      bgColor: isDark ? 'rgba(120, 152, 186, 0.14)' : 'rgba(120, 152, 186, 0.14)',
      iconColor: isDark ? '#7898BA' : '#537396',
    },
    {
      label: 'Team Members',
      value: stats.total_members,
      icon: Users,
      bgColor: isDark ? 'rgba(223, 170, 82, 0.14)' : 'rgba(198, 138, 50, 0.10)',
      iconColor: isDark ? '#DFAA52' : '#B57B24',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05, duration: 0.25 }}
            className="glass-panel group relative overflow-hidden rounded-[22px] p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div className="relative flex items-start justify-between">
              <div className="flex-1">
                <p
                  className="text-[11px] font-semibold uppercase tracking-wider mb-2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {card.label}
                </p>
                <p
                  className="text-3xl font-bold tracking-tight tabular-nums"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {card.value}
                </p>
              </div>

              <div
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                style={{
                  background: card.bgColor,
                  border: '1px solid var(--border)',
                }}
              >
                <Icon className="w-5 h-5" style={{ color: card.iconColor }} />
              </div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
