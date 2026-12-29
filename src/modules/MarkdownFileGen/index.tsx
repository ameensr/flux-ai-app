// src/modules/MarkdownFileGen/index.tsx
import React, { useMemo } from 'react'
import { FileDown } from 'lucide-react'
import { usePermissions } from '@/hooks/usePermissions'
import { FileUpload, PreviewModal } from './components'

const MODULE_KEY = 'markdown-file-gen'

export function MarkdownFileGen() {
  const { can } = usePermissions()
  
  const permissions = useMemo(() => ({
    canView: can(MODULE_KEY, 'can_view'),
    canCreate: can(MODULE_KEY, 'can_create'),
    canEdit: can(MODULE_KEY, 'can_edit'),
    canExport: can(MODULE_KEY, 'can_export'),
    canDelete: can(MODULE_KEY, 'can_delete'),
  }), [can])
  
  return (
    <div className="relative py-6 max-w-3xl mx-auto">
      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 20%, transparent), color-mix(in srgb, var(--accent) 8%, transparent))',
              border: '1px solid var(--glass-border)',
              boxShadow: '0 8px 24px color-mix(in srgb, var(--accent) 15%, transparent)',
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
        
        {/* File Upload */}
        <FileUpload canCreate={permissions.canCreate} />
        
        {/* Preview Modal */}
        <PreviewModal canEdit={permissions.canEdit} canExport={permissions.canExport} />
      </div>
    </div>
  )
}

export default MarkdownFileGen
