import React from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { GenerationStep } from '../types'

interface Props {
  steps: GenerationStep[]
  currentStep: number
  onStepClick?: (idx: number) => void
}

export function StepIndicator({ steps, currentStep, onStepClick }: Props) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
      {steps.map((step, idx) => {
        const isCompleted = step.status === 'completed'
        const isActive = idx === currentStep
        const isPending = step.status === 'pending'
        const canClick = isCompleted || idx <= currentStep

        return (
          <React.Fragment key={step.id}>
            <button
              onClick={() => canClick && onStepClick?.(idx)}
              disabled={!canClick}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg transition-all shrink-0',
                isActive && 'bg-[var(--accent)] text-[var(--accent-fg)]',
                isCompleted && !isActive && 'bg-emerald-500/10 text-emerald-400',
                isPending && !isActive && 'bg-[var(--hover)] text-[var(--text-muted)]',
                canClick && 'cursor-pointer hover:scale-[1.02]',
                !canClick && 'cursor-not-allowed opacity-50'
              )}
            >
              <div className={cn(
                'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold',
                isActive && 'bg-white/20',
                isCompleted && !isActive && 'bg-emerald-500/20',
                isPending && !isActive && 'bg-[var(--border)]'
              )}>
                {isCompleted ? <Check className="w-3 h-3" /> : idx + 1}
              </div>
              <span className="text-xs font-medium whitespace-nowrap">{step.label}</span>
            </button>
            {idx < steps.length - 1 && (
              <div className="w-6 h-px shrink-0" style={{ background: isCompleted ? 'var(--accent)' : 'var(--border)' }} />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}
