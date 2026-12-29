// src/modules/MarkdownFileGen/store.ts
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { UploadedFile, ConversionHistory, SupportedFormat } from './types'
import { convertToMarkdown, generateMarkdownFilename, getFileFormat } from './conversionEngine'

// Maximum number of conversion history entries per user
const MAX_HISTORY_COUNT = 10

interface MarkdownFileGenState {
  // Upload state
  files: UploadedFile[]
  isConverting: boolean
  
  // Preview state
  activeFileId: string | null
  previewMode: 'source' | 'preview'
  editedMarkdown: string
  
  // History state
  history: ConversionHistory[]
  historyLoading: boolean
  
  // Actions
  addFiles: (files: File[]) => void
  removeFile: (id: string) => void
  clearFiles: () => void
  convertFile: (id: string) => Promise<void>
  convertAllFiles: () => Promise<void>
  
  setActiveFile: (id: string | null) => void
  setPreviewMode: (mode: 'source' | 'preview') => void
  setEditedMarkdown: (markdown: string) => void
  
  loadHistory: () => Promise<void>
  saveToHistory: (file: UploadedFile) => Promise<void>
  deleteFromHistory: (id: string) => Promise<void>
  loadFromHistory: (item: ConversionHistory) => void
}

export const useMarkdownFileGenStore = create<MarkdownFileGenState>((set, get) => ({
  files: [],
  isConverting: false,
  activeFileId: null,
  previewMode: 'source',
  editedMarkdown: '',
  history: [],
  historyLoading: false,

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
      return { files: newFiles, activeFileId: newActiveId }
    })
  },

  clearFiles: () => {
    set({ files: [], activeFileId: null, editedMarkdown: '' })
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

    // Simulate progress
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
        }))
        
        // Auto-save to history
        const updatedFile = get().files.find(f => f.id === id)
        if (updatedFile) {
          await get().saveToHistory(updatedFile)
        }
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
    })
  },

  setPreviewMode: (mode: 'source' | 'preview') => {
    set({ previewMode: mode })
  },

  setEditedMarkdown: (markdown: string) => {
    set({ editedMarkdown: markdown })
  },

  loadHistory: async () => {
    set({ historyLoading: true })
    try {
      const { data, error } = await supabase
        .from('markdown_conversions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(MAX_HISTORY_COUNT)
      
      if (error) throw error
      set({ history: data || [] })
    } catch (error) {
      console.error('Failed to load history:', error)
    } finally {
      set({ historyLoading: false })
    }
  },

  saveToHistory: async (file: UploadedFile) => {
    if (!file.markdown) return
    
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      
      // Auto-rotate: delete oldest entries if at limit
      const { data: existingCount } = await supabase
        .from('markdown_conversions')
        .select('id, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      
      if (existingCount && existingCount.length >= MAX_HISTORY_COUNT) {
        // Delete oldest entries to make room (keep MAX_HISTORY_COUNT - 1 to allow new one)
        const idsToDelete = existingCount
          .slice(MAX_HISTORY_COUNT - 1)
          .map(r => r.id)
        
        if (idsToDelete.length > 0) {
          await supabase
            .from('markdown_conversions')
            .delete()
            .in('id', idsToDelete)
        }
      }
      
      // Insert new conversion
      const { error } = await supabase
        .from('markdown_conversions')
        .insert({
          user_id: user.id,
          original_filename: file.name,
          file_format: file.format,
          file_size_bytes: file.size,
          markdown_content: file.markdown,
          markdown_filename: generateMarkdownFilename(file.name),
          status: 'completed',
          metadata: {},
        })
      
      if (error) throw error
      
      // Reload history
      await get().loadHistory()
    } catch (error) {
      console.error('Failed to save to history:', error)
    }
  },

  deleteFromHistory: async (id: string) => {
    try {
      const { error } = await supabase
        .from('markdown_conversions')
        .delete()
        .eq('id', id)
      
      if (error) throw error
      
      set(state => ({
        history: state.history.filter(h => h.id !== id),
      }))
    } catch (error) {
      console.error('Failed to delete from history:', error)
    }
  },

  loadFromHistory: (item: ConversionHistory) => {
    set({
      editedMarkdown: item.markdown_content,
      previewMode: 'source',
      activeFileId: null,
    })
  },
}))
