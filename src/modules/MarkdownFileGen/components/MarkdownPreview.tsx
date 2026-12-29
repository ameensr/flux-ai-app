// src/modules/MarkdownFileGen/components/MarkdownPreview.tsx
import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Code, Eye, Copy, Download, RefreshCw, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMarkdownFileGenStore } from '../store'
import { useToast } from '@/hooks/use-toast'
import { generateMarkdownFilename } from '../conversionEngine'

// Simple markdown renderer
function renderMarkdown(markdown: string): string {
  let html = markdown
    // Escape HTML
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // Headers
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2" style="color: var(--text-primary)">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-5 mb-2" style="color: var(--text-primary)">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-6 mb-3" style="color: var(--text-primary)">$1</h1>')
    // Blockquotes
    .replace(/^> (.+)$/gm, '<blockquote class="border-l-2 pl-3 my-2 italic" style="border-color: var(--accent); color: var(--text-muted)">$1</blockquote>')
    // Bold and italic
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="rounded-lg p-3 my-2 overflow-x-auto text-sm" style="background: var(--hover); border: 1px solid var(--border)"><code>$2</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded text-sm" style="background: var(--hover); color: var(--accent)">$1</code>')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="underline" style="color: var(--accent)">$1</a>')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li class="ml-4">$1</li>')
    .replace(/^(\* )(.+)$/gm, '<li class="ml-4">$2</li>')
    // Ordered lists
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal">$1</li>')
    // Horizontal rules
    .replace(/^---$/gm, '<hr class="my-4" style="border-color: var(--divider)">')
    // Tables
    .replace(/^\|(.+)\|$/gm, (match, content) => {
      const cells = content.split('|').map((c: string) => c.trim())
      if (cells.every((c: string) => /^-+$/.test(c))) {
        return '' // Skip separator row
      }
      const isHeader = cells.some((c: string) => c.includes('---'))
      const tag = isHeader ? 'th' : 'td'
      const cellClass = isHeader 
        ? 'px-3 py-2 text-left text-xs font-semibold uppercase' 
        : 'px-3 py-2 text-sm'
      const cellStyle = isHeader 
        ? 'background: var(--hover); color: var(--text-muted)' 
        : 'color: var(--text-secondary)'
      return `<tr style="border-bottom: 1px solid var(--divider)">${cells.map((c: string) => `<${tag} class="${cellClass}" style="${cellStyle}">${c}</${tag}>`).join('')}</tr>`
    })
    // Wrap tables
    .replace(/(<tr[^>]*>[\s\S]*?<\/tr>)+/g, '<div class="overflow-x-auto my-3"><table class="w-full" style="border: 1px solid var(--border); border-radius: 8px; overflow: hidden">$&</table></div>')
    // Paragraphs
    .replace(/\n\n/g, '</p><p class="my-2" style="color: var(--text-secondary)">')
  
  return `<div class="prose max-w-none"><p class="my-2" style="color: var(--text-secondary)">${html}</p></div>`
}

export function MarkdownPreview({ canEdit, canExport }: { canEdit: boolean; canExport: boolean }) {
  const { 
    files, activeFileId, editedMarkdown, previewMode, 
    setPreviewMode, setEditedMarkdown, convertFile 
  } = useMarkdownFileGenStore()
  const { toast } = useToast()
  const [copied, setCopied] = React.useState(false)
  
  const activeFile = activeFileId ? files.find(f => f.id === activeFileId) : null
  const hasContent = editedMarkdown.trim().length > 0
  
  const renderedHtml = useMemo(() => {
    if (!hasContent) return ''
    return renderMarkdown(editedMarkdown)
  }, [editedMarkdown, hasContent])
  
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
  
  const handleRegenerate = () => {
    if (activeFileId) {
      convertFile(activeFileId)
    }
  }
  
  if (!hasContent) {
    return (
      <div
        className="rounded-2xl p-8 flex flex-col items-center justify-center text-center"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', minHeight: 300 }}
      >
        <Eye className="w-10 h-10 mb-3" style={{ color: 'var(--text-muted)' }} />
        <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>
          No content to preview
        </p>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Upload and convert a document to see the Markdown preview
        </p>
      </div>
    )
  }
  
  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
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
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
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
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
        </div>
        
        {/* Actions */}
        <div className="flex items-center gap-2">
          {activeFile && (
            <button
              onClick={handleRegenerate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate
            </button>
          )}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={{ background: 'var(--hover)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          {canExport && (
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Download className="w-3.5 h-3.5" />
              Download .md
            </button>
          )}
        </div>
      </div>
      
      {/* Content */}
      <motion.div
        key={previewMode}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="rounded-2xl overflow-hidden"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
      >
        {previewMode === 'source' ? (
          <textarea
            value={editedMarkdown}
            onChange={e => canEdit && setEditedMarkdown(e.target.value)}
            readOnly={!canEdit}
            className={cn(
              'w-full min-h-[400px] p-4 text-sm font-mono resize-y outline-none',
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
            className="p-4 min-h-[400px] overflow-auto"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        )}
      </motion.div>
      
      {/* Stats */}
      <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-muted)' }}>
        <span>{editedMarkdown.length.toLocaleString()} characters</span>
        <span>{editedMarkdown.split(/\s+/).filter(Boolean).length.toLocaleString()} words</span>
        <span>{editedMarkdown.split('\n').length.toLocaleString()} lines</span>
      </div>
    </div>
  )
}
