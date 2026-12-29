// src/modules/MarkdownFileGen/index.tsx
import React, { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { FileDown, Upload, History, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '@/components/ui/GlassCard'
import { usePermissions } from '@/hooks/usePermissions'
import { FileUpload, MarkdownPreview, ConversionHistory } from './components'

const MODULE_KEY = 'markdown-file-gen'

type TabId = 'convert' | 'history'

interface TabConfig {
  id: TabId
  label: string
  icon: React.ElementType
}

const TABS: TabConfig[] = [
  { id: 'convert', label: 'Convert', icon: Upload },
  { id: 'history', label: 'History', icon: History },
]

function PermissionDenied({ message }: { message: string }) {
  return (
    <GlassCard className="p-6">
      <div className="flex flex-col items-center text-center py-4">
        <Lock className="w-8 h-8 text-red-400 mb-3" />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{message}</p>
      </div>
    </GlassCard>
  )
}

export function MarkdownFileGen() {
  const [activeTab, setActiveTab] = useState<TabId>('convert')
  const { can } = usePermissions()
  
  const permissions = useMemo(() => ({
    canView: can(MODULE_KEY, 'can_view'),
    canCreate: can(MODULE_KEY, 'can_create'),
    canEdit: can(MODULE_KEY, 'can_edit'),
    canExport: can(MODULE_KEY, 'can_export'),
    canDelete: can(MODULE_KEY, 'can_delete'),
  }), [can])
  
  const renderContent = () => {
    switch (activeTab) {
      case 'convert':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
                Upload Documents
              </h3>
              <FileUpload canCreate={permissions.canCreate} />
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
                Markdown Output
              </h3>
              <MarkdownPreview canEdit={permissions.canEdit} canExport={permissions.canExport} />
            </div>
          </div>
        )
      case 'history':
        return permissions.canView ? (
          <ConversionHistory canExport={permissions.canExport} canDelete={permissions.canDelete} />
        ) : (
          <PermissionDenied message="You don't have permission to view history." />
        )
      default:
        return null
    }
  }
  
  return (
    <div className="relative py-6 max-w-6xl mx-auto">
      <div className="relative z-10">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 20%, transparent), color-mix(in srgb, var(--accent) 8%, transparent))',
                border: '1px solid var(--glass-border)',
              }}
            >
              <FileDown className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <h1 className="font-bold text-xl tracking-tight" style={{ color: 'var(--text-primary)' }}>
                MarkDown File Gen
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Convert PDF, Word & Excel to Markdown
              </p>
            </div>
          </div>
          
          {/* Tab pills */}
          <div
            className="flex items-center gap-1 p-1 rounded-full"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            {TABS.map(tab => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer',
                    isActive
                      ? 'bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
        
        {/* Content */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          {renderContent()}
        </motion.div>
      </div>
    </div>
  )
}

export default MarkdownFileGen
