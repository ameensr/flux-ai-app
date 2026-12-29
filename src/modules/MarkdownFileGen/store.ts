// src/modules/MarkdownFileGen/store.ts
import { create } from 'zustand'
import type { UploadedFile } from './types'
import { convertToMarkdown, getFileFormat } from './conversionEngine'

interface MarkdownFileGenState {
  // Upload state
  files: UploadedFile[]
  isConverting: boolean
  
  // Preview state
  activeFileId: string | null
  previewMode: 'source' | 'preview'
  editedMarkdown: string
  showPreviewModal: boolean
  
  // Actions
  addFiles: (files: File[]) => void
  removeFile: (id: string) => void
  clearFiles: () => void
  convertFile: (id: string) => Promise<void>
  convertAllFiles: () => Promise<void>
  
  setActiveFile: (id: string | null) => void
  setPreviewMode: (mode: 'source' | 'preview') => void
  setEditedMarkdown: (markdown: string) => void
  setShowPreviewModal: (show: boolean) => void
}

export const useMarkdownFileGenStore = create<MarkdownFileGenState>((set, get) => ({
  files: [],
  isConverting: false,
  activeFileId: null,
  previewMode: 'source',
  editedMarkdown: '',
  showPreviewModal: false,

  addFiles: (newFiles: File[]) => {
    const validFiles = newFiles.filter(f => {
      const format = getFileFormat(f.name)
      return format !== null
    })
    
    const uploadedFiles: UploadedFile[] = validFiles.map(file => ({
      id: crypto.randomUUID(),
      file,
      name: file.name,
      format: getFileFormat(file.name)!,
      size: file.size,
      status: 'pending',
      progress: 0,
    }))
    
    set(state => ({ files: [...state.files, ...uploadedFiles] }))
  },

  removeFile: (id: string) => {
    set(state => {
      const newFiles = state.files.filter(f => f.id !== id)
      const newActiveId = state.activeFileId === id ? null : state.activeFileId
      return { files: newFiles, activeFileId: newActiveId, showPreviewModal: newActiveId ? state.showPreviewModal : false }
    })
  },

  clearFiles: () => {
    set({ files: [], activeFileId: null, editedMarkdown: '', showPreviewModal: false })
  },

  convertFile: async (id: string) => {
    const { files } = get()
    const file = files.find(f => f.id === id)
    if (!file) return

    set(state => ({
      files: state.files.map(f => 
        f.id === id ? { ...f, status: 'processing', progress: 10 } : f
      ),
      isConverting: true,
    }))

    const progressInterval = setInterval(() => {
      set(state => ({
        files: state.files.map(f => 
          f.id === id && f.status === 'processing' 
            ? { ...f, progress: Math.min(f.progress + 15, 85) } 
            : f
        ),
      }))
    }, 200)

    try {
      const result = await convertToMarkdown(file.file)
      
      clearInterval(progressInterval)
      
      if (result.success) {
        set(state => ({
          files: state.files.map(f => 
            f.id === id 
              ? { ...f, status: 'completed', progress: 100, markdown: result.markdown } 
              : f
          ),
          activeFileId: id,
          editedMarkdown: result.markdown,
          previewMode: 'source',
          showPreviewModal: true,
        }))
      } else {
        set(state => ({
          files: state.files.map(f => 
            f.id === id 
              ? { ...f, status: 'failed', progress: 0, error: result.error } 
              : f
          ),
        }))
      }
    } catch (error: any) {
      clearInterval(progressInterval)
      set(state => ({
        files: state.files.map(f => 
          f.id === id 
            ? { ...f, status: 'failed', progress: 0, error: error.message || 'Conversion failed' } 
            : f
        ),
      }))
    } finally {
      set({ isConverting: false })
    }
  },

  convertAllFiles: async () => {
    const { files, convertFile } = get()
    const pendingFiles = files.filter(f => f.status === 'pending')
    
    for (const file of pendingFiles) {
      await convertFile(file.id)
    }
  },

  setActiveFile: (id: string | null) => {
    const { files } = get()
    const file = id ? files.find(f => f.id === id) : null
    set({ 
      activeFileId: id, 
      editedMarkdown: file?.markdown || '',
      previewMode: 'source',
      showPreviewModal: id !== null && !!file?.markdown,
    })
  },

  setPreviewMode: (mode: 'source' | 'preview') => {
    set({ previewMode: mode })
  },

  setEditedMarkdown: (markdown: string) => {
    set({ editedMarkdown: markdown })
  },

  setShowPreviewModal: (show: boolean) => {
    set({ showPreviewModal: show })
  },
}))
