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
