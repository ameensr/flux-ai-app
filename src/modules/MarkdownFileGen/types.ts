// src/modules/MarkdownFileGen/types.ts

export type SupportedFormat = 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx'

export interface UploadedFile {
  id: string
  file: File
  name: string
  format: SupportedFormat
  size: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  markdown?: string
  error?: string
}

export interface ConversionHistory {
  id: string
  user_id: string
  original_filename: string
  file_format: SupportedFormat
  file_size_bytes: number
  markdown_content: string
  markdown_filename: string
  status: 'processing' | 'completed' | 'failed'
  error_message?: string
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface ConversionResult {
  success: boolean
  markdown: string
  metadata: {
    pageCount?: number
    sheetCount?: number
    wordCount?: number
    extractedAt: string
  }
  error?: string
}
