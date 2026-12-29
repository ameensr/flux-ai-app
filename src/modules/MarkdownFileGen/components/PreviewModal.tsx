// src/modules/MarkdownFileGen/components/PreviewModal.tsx
import React, { useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Code, Eye, Copy, Download, Check, FileText, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMarkdownFileGenStore } from '../store'
import { useToast } from '@/hooks/use-toast'
import { generateMarkdownFilename } from '../conversionEngine'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'

function renderMarkdown(markdown: string): string {
  let html = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2" style="color: var(--text-primary)">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-5 mb-2" style="color: var(--text-primary)">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-6 mb-3" style="color: var(--text-primary)">$1</h1>')
    .replace(/^> (.+)$/gm, '<blockquote class="border-l-2 pl-3 my-2 italic" style="border-color: var(--accent); color: var(--text-muted)">$1</blockquote>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="rounded-lg p-3 my-2 overflow-x-auto text-sm" style="background: var(--hover); border: 1px solid var(--border)"><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded text-sm" style="background: var(--hover); color: var(--accent)">$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="underline" style="color: var(--accent)">$1</a>')
    .replace(/^- (.+)$/gm, '<li class="ml-4">$1</li>')
    .replace(/^(\* )(.+)$/gm, '<li class="ml-4">$2</li>')
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal">$1</li>')
    .replace(/^---$/gm, '<hr class="my-4" style="border-color: var(--divider)">')
    .replace(/^\|(.+)\|$/gm, (match, content) => {
      const cells = content.split('|').map((c: string) => c.trim())
      if (cells.every((c: string) => /^-+$/.test(c))) return ''
      const cellClass = 'px-3 py-2 text-sm'
      return `<tr style="border-bottom: 1px solid var(--divider)">${cells.map((c: string) => `<td class="${cellClass}" style="color: var(--text-secondary)">${c}</td>`).join('')}</tr>`
    })
    .replace(/(<tr[^>]*>[\s\S]*?<\/tr>)+/g, '<div class="overflow-x-auto my-3"><table class="w-full" style="border: 1px solid var(--border); border-radius: 8px; overflow: hidden">$&</table></div>')
    .replace(/\n\n/g, '</p><p class="my-2" style="color: var(--text-secondary)">')
  
  return `<div class="prose max-w-none"><p class="my-2" style="color: var(--text-secondary)">${html}</p></div>`
}

export function PreviewModal({ canEdit, canExport }: { canEdit: boolean; canExport: boolean }) {
  const { 
    files, activeFileId, editedMarkdown, previewMode, showPreviewModal,
    setPreviewMode, setEditedMarkdown, setShowPreviewModal 
  } = useMarkdownFileGenStore()
  const { toast } = useToast()
  const [copied, setCopied] = React.useState(false)
  
  useBodyScrollLock(showPreviewModal)
  
  const activeFile = activeFileId ? files.find(f => f.id === activeFileId) : null
  const hasContent = editedMarkdown.trim().length > 0
  
  const renderedHtml = useMemo(() => {
    if (!hasContent) return ''
    return renderMarkdown(editedMarkdown)
  }, [editedMarkdown, hasContent])
  
  // Close on Escape
  useEffect(() => {
    if (!showPreviewModal) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPreviewModal(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showPreviewModal, setShowPreviewModal])
  
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedMarkdown)
      setCopied(true)
      toast({ title: 'Copied!', description: 'Markdown copied to clipboard' })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ variant: 'destructive', title: 'Failed to copy' })
    }
  }
  
  const handleDownload = () => {
    if (!canExport) {
      toast({ variant: 'destructive', title: 'Permission denied', description: 'You do not have download permission' })
      return
    }
    
    const filename = activeFile 
      ? generateMarkdownFilename(activeFile.name)
      : 'document.md'
    
    const blob = new Blob([editedMarkdown], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    
    toast({ title: 'Downloaded!', description: `Saved as ${filename}` })
  }
  
  const stats = useMemo(() => ({
    chars: editedMarkdown.length,
    words: editedMarkdown.split(/\s+/).filter(Boolean).length,
    lines: editedMarkdown.split('\n').length,
  }), [editedMarkdown])
  
  return createPortal(
    <AnimatePresence>
      {showPreviewModal && hasContent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowPreviewModal(false)}
            className="absolute inset-0"
            style={{
              background: 'rgba(0, 0, 0, 0.6)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          />
          
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative z-10 w-full max-w-4xl h-[min(85vh,780px)] max-h-[85vh] flex flex-col rounded-3xl overflow-hidden"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--glass-border)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--glass-border), inset 0 1px 0 var(--glass-highlight)',
            }}
          >
            {/* Specular highlight */}
            <div
              className="absolute inset-x-0 top-0 h-px pointer-events-none"
              style={{ background: 'linear-gradient(90deg, transparent, var(--glass-highlight), transparent)' }}
            />
            
            {/* Header */}
            <div
              className="flex items-center justify-between gap-4 px-5 py-4 shrink-0"
              style={{ borderBottom: '1px solid var(--divider)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 20%, transparent), color-mix(in srgb, var(--accent) 8%, transparent))',
                    border: '1px solid var(--glass-border)',
                  }}
                >
                  <Sparkles className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-base truncate" style={{ color: 'var(--text-primary)' }}>
                    {activeFile?.name || 'Markdown Preview'}
                  </h2>
                  <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span>{stats.words.toLocaleString()} words</span>
                    <span>•</span>
                    <span>{stats.chars.toLocaleString()} chars</span>
                    <span>•</span>
                    <span>{stats.lines.toLocaleString()} lines</span>
                  </div>
                </div>
              </div>
              
              <button
                onClick={() => setShowPreviewModal(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-all hover:scale-105"
                style={{
                  background: 'var(--hover)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-muted)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            {/* Toolbar */}
            <div
              className="flex items-center justify-between gap-3 px-5 py-3 shrink-0 flex-wrap"
              style={{ background: 'color-mix(in srgb, var(--surface-secondary) 50%, transparent)' }}
            >
              {/* Mode toggle */}
              <div
                className="flex items-center gap-1 p-1 rounded-xl"
                style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}
              >
                <button
                  onClick={() => setPreviewMode('source')}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                    previewMode === 'source'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Code className="w-3.5 h-3.5" />
                  Source
                </button>
                <button
                  onClick={() => setPreviewMode('preview')}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                    previewMode === 'preview'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview
                </button>
              </div>
              
              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all hover:scale-[1.02]"
                  style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                {canExport && (
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition-all hover:scale-[1.02]"
                    style={{
                      background: 'var(--accent)',
                      color: 'var(--accent-fg)',
                      boxShadow: '0 4px 12px color-mix(in srgb, var(--accent) 30%, transparent)',
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download .md
                  </button>
                )}
              </div>
            </div>
            
            {/* Content */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <motion.div
                key={previewMode}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
                className="flex-1 min-h-0 flex flex-col"
              >
                {previewMode === 'source' ? (
                  <textarea
                    value={editedMarkdown}
                    onChange={e => canEdit && setEditedMarkdown(e.target.value)}
                    readOnly={!canEdit}
                    className={cn(
                      'w-full flex-1 min-h-0 p-5 text-sm font-mono resize-none outline-none overflow-y-auto overscroll-contain',
                      !canEdit && 'cursor-default'
                    )}
                    style={{
                      background: 'transparent',
                      color: 'var(--text-primary)',
                    }}
                    placeholder="Markdown content will appear here..."
                  />
                ) : (
                  <div
                    className="w-full flex-1 min-h-0 overflow-y-auto overscroll-contain p-5"
                    dangerouslySetInnerHTML={{ __html: renderedHtml }}
                  />
                )}
              </motion.div>
            </div>
            
            {/* Footer hint */}
            <div
              className="px-5 py-2.5 text-center text-xs shrink-0"
              style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--divider)' }}
            >
              Press <kbd className="px-1.5 py-0.5 rounded" style={{ background: 'var(--hover)', border: '1px solid var(--border)' }}>Esc</kbd> to close
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
