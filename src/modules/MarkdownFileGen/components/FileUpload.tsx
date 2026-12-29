// src/modules/MarkdownFileGen/components/FileUpload.tsx
import React, { useCallback, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, FileText, FileSpreadsheet, X, RefreshCw, CheckCircle, AlertCircle, Eye } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMarkdownFileGenStore } from '../store'
import { isSupported, formatFileSize, getFileFormat } from '../conversionEngine'
import type { UploadedFile } from '../types'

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

function FileCard({ file, onRemove, onConvert, onView, isActive }: {
  file: UploadedFile
  onRemove: () => void
  onConvert: () => void
  onView: () => void
  isActive: boolean
}) {
  const Icon = FORMAT_ICONS[file.format] || FileText
  const color = FORMAT_COLORS[file.format] || '#6366f1'
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={cn(
        'relative rounded-xl p-3 transition-all',
        isActive && 'ring-2 ring-[var(--accent)]'
      )}
      style={{
        background: 'var(--card-bg)',
        border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}`,
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: `${color}18` }}
        >
          {file.status === 'processing' ? (
            <RefreshCw className="w-5 h-5 animate-spin" style={{ color }} />
          ) : file.status === 'completed' ? (
            <CheckCircle className="w-5 h-5 text-emerald-400" />
          ) : file.status === 'failed' ? (
            <AlertCircle className="w-5 h-5 text-red-400" />
          ) : (
            <Icon className="w-5 h-5" style={{ color }} />
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>
            {file.name}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase"
              style={{ background: `${color}18`, color }}
            >
              {file.format}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {formatFileSize(file.size)}
            </span>
            {file.status === 'failed' && file.error && (
              <span className="text-xs text-red-400 truncate">{file.error}</span>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 shrink-0">
          {file.status === 'pending' && (
            <button
              onClick={(e) => { e.stopPropagation(); onConvert() }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:scale-[1.02]"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Convert
            </button>
          )}
          {file.status === 'completed' && (
            <button
              onClick={(e) => { e.stopPropagation(); onView() }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:scale-[1.02]"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Eye className="w-3.5 h-3.5" />
              View
            </button>
          )}
          {file.status === 'failed' && (
            <button
              onClick={(e) => { e.stopPropagation(); onConvert() }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{ background: 'var(--hover)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
            >
              Retry
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onRemove() }}
            className="p-1.5 rounded-lg transition-colors hover:bg-red-500/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      {/* Progress bar */}
      {file.status === 'processing' && (
        <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ background: 'var(--hover)' }}>
          <motion.div
            className="h-full rounded-full"
            style={{ background: color }}
            initial={{ width: 0 }}
            animate={{ width: `${file.progress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      )}
    </motion.div>
  )
}

export function FileUpload({ canCreate }: { canCreate: boolean }) {
  const { files, addFiles, removeFile, convertFile, convertAllFiles, setActiveFile, activeFileId, isConverting, setShowPreviewModal } = useMarkdownFileGenStore()
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    
    if (!canCreate) return
    
    const droppedFiles = Array.from(e.dataTransfer.files).filter(f => isSupported(f.name))
    if (droppedFiles.length > 0) {
      addFiles(droppedFiles)
    }
  }, [addFiles, canCreate])
  
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []).filter(f => isSupported(f.name))
    if (selectedFiles.length > 0) {
      addFiles(selectedFiles)
    }
    e.target.value = ''
  }, [addFiles])
  
  const pendingCount = files.filter(f => f.status === 'pending').length
  const completedCount = files.filter(f => f.status === 'completed').length
  
  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); if (canCreate) setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => canCreate && fileInputRef.current?.click()}
        className={cn(
          'relative rounded-2xl p-8 flex flex-col items-center justify-center gap-4 transition-all',
          canCreate ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed',
          isDragging && 'scale-[1.01]'
        )}
        style={{
          background: isDragging ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : 'var(--card-bg)',
          border: `2px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`,
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx"
          multiple
          className="hidden"
          onChange={handleFileSelect}
          disabled={!canCreate}
        />
        
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{
            background: 'linear-gradient(180deg, color-mix(in srgb, var(--accent) 18%, transparent), color-mix(in srgb, var(--accent) 8%, transparent))',
            border: '1px solid var(--glass-border)',
          }}
        >
          <Upload className="w-6 h-6" style={{ color: 'var(--accent)' }} />
        </div>
        
        <div className="text-center">
          <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {canCreate ? 'Drop your documents here' : 'Upload permission required'}
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {canCreate ? (
              <>or click to <span className="font-medium" style={{ color: 'var(--accent)' }}>browse</span> · PDF, Word, Excel</>
            ) : (
              'Contact your administrator for access'
            )}
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {['PDF', 'DOC', 'DOCX', 'XLS', 'XLSX'].map(ext => (
            <span
              key={ext}
              className="px-2 py-1 rounded-lg text-[10px] font-bold"
              style={{ background: 'var(--hover)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
            >
              {ext}
            </span>
          ))}
        </div>
      </div>
      
      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              {files.length} file{files.length !== 1 ? 's' : ''} · {completedCount} converted
            </span>
            {pendingCount > 0 && canCreate && (
              <button
                onClick={convertAllFiles}
                disabled={isConverting}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {isConverting ? 'Converting...' : `Convert All (${pendingCount})`}
              </button>
            )}
          </div>
          
          <AnimatePresence mode="popLayout">
            {files.map(file => (
              <FileCard
                key={file.id}
                file={file}
                onRemove={() => removeFile(file.id)}
                onConvert={() => convertFile(file.id)}
                onView={() => { setActiveFile(file.id); setShowPreviewModal(true) }}
                isActive={activeFileId === file.id}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
