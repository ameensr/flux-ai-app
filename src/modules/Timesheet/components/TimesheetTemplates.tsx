import React from 'react'
import { FileSpreadsheet, Upload, Star, Trash2 } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { useTimesheetStore } from '../store'

export function TimesheetTemplates() {
  const { templates, references } = useTimesheetStore()

  return (
    <div className="space-y-6">
      {/* Templates Section */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Export Templates
          </h3>
        </div>
        
        {templates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <FileSpreadsheet className="w-10 h-10 mb-3" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              No custom templates yet. The default template will be used for exports.
            </p>
            <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
              Template customization coming soon.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {templates.map(template => (
              <div
                key={template.id}
                className="flex items-center justify-between p-3 rounded-xl"
                style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{template.name}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{template.fileName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {template.isDefault && (
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* References Section */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Approved References
          </h3>
        </div>
        
        {references.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Upload className="w-10 h-10 mb-3" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              No approved reference timesheets yet.
            </p>
            <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
              Upload a previously approved timesheet to use as a reference format.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {references.map(ref => (
              <div
                key={ref.id}
                className="flex items-center justify-between p-3 rounded-xl"
                style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center gap-3">
                  <Upload className="w-5 h-5" style={{ color: ref.isApproved ? '#10b981' : 'var(--text-muted)' }} />
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{ref.name}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {ref.month + 1}/{ref.year} • {ref.isApproved ? 'Approved' : 'Pending'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Info Card */}
      <GlassCard className="p-4" style={{ background: 'var(--accent)', opacity: 0.1 }}>
        <div className="p-4 rounded-xl" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 20%, transparent)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--accent)' }}>Coming Soon</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Template customization and reference management features are under development.
          </p>
        </div>
      </GlassCard>
    </div>
  )
}
