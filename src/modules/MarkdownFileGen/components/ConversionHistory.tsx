// src/modules/MarkdownFileGen/components/ConversionHistory.tsx
import React, { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { History, FileText, FileSpreadsheet, Download, Trash2, Eye, RefreshCw, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMarkdownFileGenStore } from '../store'
import { formatFileSize } from '../conversionEngine'
import { useToast } from '@/hooks/use-toast'
import type { ConversionHistory as ConversionHistoryType } from '../types'

const FORMAT_ICONS: Record<string, React.ElementType> = {
  pdf: FileText,
  doc: FileText,
  docx: FileText,
  xls: FileSpreadsheet,
  xlsx: FileSpreadsheet,
}

const FORMAT_COLORS: Record<string, string> = {
  pdf: '#ef4444',
  doc: '#3b82f6',
  docx: '#3b82f6',
  xls: '#10b981',
  xlsx: '#10b981',
}

function HistoryItem({ 
  item, 
  onView, 
  onDownload, 
  onDelete,
  canExport,
  canDelete,
}: {
  item: ConversionHistoryType
  onView: () => void
  onDownload: () => void
  onDelete: () => void
  canExport: boolean
  canDelete: boolean
}) {
  const Icon = FORMAT_ICONS[item.file_format] || FileText
  const color = FORMAT_COLORS[item.file_format] || '#6366f1'
  const date = new Date(item.created_at)
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="rounded-xl p-3 transition-all hover:scale-[1.005]"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: `${color}18` }}
        >
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>
            {item.original_filename}
          </p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase"
              style={{ background: `${color}18`, color }}
            >
              {item.file_format}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {formatFileSize(item.file_size_bytes)}
            </span>
            <span className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Clock className="w-3 h-3" />
              {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onView}
            className="p-2 rounded-lg transition-colors hover:bg-[var(--hover)]"
            style={{ color: 'var(--text-muted)' }}
            title="View"
          >
            <Eye className="w-4 h-4" />
          </button>
          {canExport && (
            <button
              onClick={onDownload}
              className="p-2 rounded-lg transition-colors hover:bg-[var(--hover)]"
              style={{ color: 'var(--text-muted)' }}
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          {canDelete && (
            <button
              onClick={onDelete}
              className="p-2 rounded-lg transition-colors hover:bg-red-500/10"
              style={{ color: 'var(--text-muted)' }}
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export function ConversionHistory({ canExport, canDelete }: { canExport: boolean; canDelete: boolean }) {
  const { history, historyLoading, loadHistory, loadFromHistory, deleteFromHistory, setPreviewMode } = useMarkdownFileGenStore()
  const { toast } = useToast()
  
  useEffect(() => {
    loadHistory()
  }, [loadHistory])
  
  const handleView = (item: ConversionHistoryType) => {
    loadFromHistory(item)
    setPreviewMode('preview')
    toast({ title: 'Loaded', description: `Viewing ${item.original_filename}` })
  }
  
  const handleDownload = (item: ConversionHistoryType) => {
    const blob = new Blob([item.markdown_content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = item.markdown_filename
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: 'Downloaded', description: `Saved as ${item.markdown_filename}` })
  }
  
  const handleDelete = async (item: ConversionHistoryType) => {
    if (!confirm(`Delete conversion history for "${item.original_filename}"?`)) return
    await deleteFromHistory(item.id)
    toast({ title: 'Deleted', description: 'Conversion removed from history' })
  }
  
  if (historyLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-6 h-6 animate-spin" style={{ color: 'var(--text-muted)' }} />
      </div>
    )
  }
  
  if (history.length === 0) {
    return (
      <div
        className="rounded-2xl p-8 flex flex-col items-center justify-center text-center"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
      >
        <History className="w-10 h-10 mb-3" style={{ color: 'var(--text-muted)' }} />
        <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>
          No conversion history
        </p>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Your converted documents will appear here
        </p>
      </div>
    )
  }
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {history.length} conversion{history.length !== 1 ? 's' : ''}
        </span>
        <button
          onClick={loadHistory}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>
      
      <AnimatePresence mode="popLayout">
        {history.map(item => (
          <HistoryItem
            key={item.id}
            item={item}
            onView={() => handleView(item)}
            onDownload={() => handleDownload(item)}
            onDelete={() => handleDelete(item)}
            canExport={canExport}
            canDelete={canDelete}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}
