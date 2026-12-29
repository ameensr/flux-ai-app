// src/modules/MarkdownFileGen/conversionEngine.ts
import type { ConversionResult, SupportedFormat } from './types'

const SUPPORTED_EXTENSIONS: Record<string, SupportedFormat> = {
  pdf: 'pdf',
  doc: 'doc',
  docx: 'docx',
  xls: 'xls',
  xlsx: 'xlsx',
}

export function getFileFormat(filename: string): SupportedFormat | null {
  const ext = filename.split('.').pop()?.toLowerCase()
  return ext ? SUPPORTED_EXTENSIONS[ext] ?? null : null
}

export function isSupported(filename: string): boolean {
  return getFileFormat(filename) !== null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// PDF Conversion using pdfjs-dist
async function convertPdfToMarkdown(file: File): Promise<ConversionResult> {
  try {
    const pdfjsLib = await import('pdfjs-dist')
    
    // Set worker source
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`
    
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    const numPages = pdf.numPages
    
    const markdownParts: string[] = []
    markdownParts.push(`# ${file.name.replace(/\.pdf$/i, '')}\n`)
    markdownParts.push(`> Converted from PDF · ${numPages} page${numPages !== 1 ? 's' : ''}\n`)
    
    for (let i = 1; i <= numPages; i++) {
      const page = await pdf.getPage(i)
      const textContent = await page.getTextContent()
      
      if (numPages > 1) {
        markdownParts.push(`\n## Page ${i}\n`)
      }
      
      let currentParagraph = ''
      let lastY: number | null = null
      const lineThreshold = 12
      
      for (const item of textContent.items) {
        if ('str' in item && item.str) {
          const text = item.str.trim()
          if (!text) continue
          
          const y = 'transform' in item ? item.transform[5] : 0
          
          // Detect paragraph breaks based on Y position changes
          if (lastY !== null && Math.abs(y - lastY) > lineThreshold) {
            if (currentParagraph) {
              // Detect headings (short lines that might be titles)
              if (currentParagraph.length < 80 && !currentParagraph.includes('.')) {
                markdownParts.push(`\n### ${currentParagraph}\n`)
              } else {
                markdownParts.push(`\n${currentParagraph}\n`)
              }
              currentParagraph = ''
            }
          }
          
          currentParagraph += (currentParagraph ? ' ' : '') + text
          lastY = y
        }
      }
      
      // Add remaining paragraph
      if (currentParagraph) {
        markdownParts.push(`\n${currentParagraph}\n`)
      }
      
      // Check for images/scanned content
      const ops = await page.getOperatorList()
      const hasImages = ops.fnArray.some(fn => fn === pdfjsLib.OPS.paintImageXObject || fn === pdfjsLib.OPS.paintXObject)
      
      if (hasImages && textContent.items.length < 10) {
        markdownParts.push(`\n> ⚠️ **Note:** This page appears to contain scanned images. OCR processing may be required for full text extraction.\n`)
      }
    }
    
    const markdown = markdownParts.join('')
    const wordCount = markdown.split(/\s+/).filter(Boolean).length
    
    return {
      success: true,
      markdown,
      metadata: {
        pageCount: numPages,
        wordCount,
        extractedAt: new Date().toISOString(),
      },
    }
  } catch (error: any) {
    return {
      success: false,
      markdown: '',
      metadata: { extractedAt: new Date().toISOString() },
      error: error.message || 'Failed to convert PDF',
    }
  }
}

// Word Document Conversion using mammoth
async function convertWordToMarkdown(file: File): Promise<ConversionResult> {
  try {
    const mammoth = await import('mammoth')
    const arrayBuffer = await file.arrayBuffer()
    
    const result = await mammoth.convertToHtml({ arrayBuffer })
    
    // Convert HTML to Markdown
    let markdown = result.value
      // Convert headers
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n\n')
      // Convert paragraphs
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      // Convert bold and italic
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
      .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
      .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
      // Convert lists
      .replace(/<ul[^>]*>/gi, '')
      .replace(/<\/ul>/gi, '\n')
      .replace(/<ol[^>]*>/gi, '')
      .replace(/<\/ol>/gi, '\n')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      // Convert links
      .replace(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)')
      // Convert line breaks
      .replace(/<br\s*\/?>/gi, '\n')
      // Remove remaining HTML tags
      .replace(/<[^>]+>/g, '')
      // Decode HTML entities
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
    
    // Add document title
    const title = file.name.replace(/\.(docx?|doc)$/i, '')
    markdown = `# ${title}\n\n> Converted from Word Document\n\n${markdown}`
    
    // Clean up markdown
    markdown = markdown
      .replace(/\n{3,}/g, '\n\n') // Remove excessive newlines
      .replace(/^\s+|\s+$/g, '') // Trim
    
    const wordCount = markdown.split(/\s+/).filter(Boolean).length
    
    // Log any conversion messages/warnings
    if (result.messages.length > 0) {
      console.log('[Word Conversion] Messages:', result.messages)
    }
    
    return {
      success: true,
      markdown,
      metadata: {
        wordCount,
        extractedAt: new Date().toISOString(),
      },
    }
  } catch (error: any) {
    // Check for password-protected documents
    if (error.message?.includes('password') || error.message?.includes('encrypted')) {
      return {
        success: false,
        markdown: '',
        metadata: { extractedAt: new Date().toISOString() },
        error: 'This document is password-protected. Please remove the password and try again.',
      }
    }
    
    return {
      success: false,
      markdown: '',
      metadata: { extractedAt: new Date().toISOString() },
      error: error.message || 'Failed to convert Word document',
    }
  }
}

// Excel Conversion using xlsx
async function convertExcelToMarkdown(file: File): Promise<ConversionResult> {
  try {
    const XLSX = await import('xlsx')
    const arrayBuffer = await file.arrayBuffer()
    
    const workbook = XLSX.read(arrayBuffer, { type: 'array' })
    const sheetNames = workbook.SheetNames
    
    const markdownParts: string[] = []
    const title = file.name.replace(/\.(xlsx?|xls)$/i, '')
    markdownParts.push(`# ${title}\n`)
    markdownParts.push(`> Converted from Excel · ${sheetNames.length} worksheet${sheetNames.length !== 1 ? 's' : ''}\n`)
    
    for (const sheetName of sheetNames) {
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]
      
      if (data.length === 0) continue
      
      markdownParts.push(`\n## ${sheetName}\n`)
      
      // Find the actual data range (skip empty rows at start)
      let startRow = 0
      while (startRow < data.length && data[startRow].every(cell => !cell)) {
        startRow++
      }
      
      if (startRow >= data.length) {
        markdownParts.push('\n*Empty worksheet*\n')
        continue
      }
      
      // Get max columns
      const maxCols = Math.max(...data.slice(startRow).map(row => row.length))
      if (maxCols === 0) continue
      
      // Build markdown table
      const headerRow = data[startRow]
      const headers = Array.from({ length: maxCols }, (_, i) => 
        String(headerRow[i] ?? `Column ${i + 1}`).trim() || `Column ${i + 1}`
      )
      
      // Table header
      markdownParts.push(`\n| ${headers.join(' | ')} |`)
      markdownParts.push(`| ${headers.map(() => '---').join(' | ')} |`)
      
      // Table rows
      for (let i = startRow + 1; i < data.length; i++) {
        const row = data[i]
        if (row.every(cell => !cell)) continue // Skip empty rows
        
        const cells = Array.from({ length: maxCols }, (_, j) => {
          const cell = row[j]
          if (cell === null || cell === undefined) return ''
          // Escape pipe characters in cell content
          return String(cell).replace(/\|/g, '\\|').trim()
        })
        markdownParts.push(`| ${cells.join(' | ')} |`)
      }
      
      markdownParts.push('')
    }
    
    const markdown = markdownParts.join('\n')
    const wordCount = markdown.split(/\s+/).filter(Boolean).length
    
    return {
      success: true,
      markdown,
      metadata: {
        sheetCount: sheetNames.length,
        wordCount,
        extractedAt: new Date().toISOString(),
      },
    }
  } catch (error: any) {
    // Check for password-protected documents
    if (error.message?.includes('password') || error.message?.includes('encrypt')) {
      return {
        success: false,
        markdown: '',
        metadata: { extractedAt: new Date().toISOString() },
        error: 'This spreadsheet is password-protected. Please remove the password and try again.',
      }
    }
    
    return {
      success: false,
      markdown: '',
      metadata: { extractedAt: new Date().toISOString() },
      error: error.message || 'Failed to convert Excel file',
    }
  }
}

// Main conversion function
export async function convertToMarkdown(file: File): Promise<ConversionResult> {
  const format = getFileFormat(file.name)
  
  if (!format) {
    return {
      success: false,
      markdown: '',
      metadata: { extractedAt: new Date().toISOString() },
      error: 'Unsupported file format',
    }
  }
  
  // File size limit: 50MB
  if (file.size > 50 * 1024 * 1024) {
    return {
      success: false,
      markdown: '',
      metadata: { extractedAt: new Date().toISOString() },
      error: 'File size exceeds 50MB limit',
    }
  }
  
  switch (format) {
    case 'pdf':
      return convertPdfToMarkdown(file)
    case 'doc':
    case 'docx':
      return convertWordToMarkdown(file)
    case 'xls':
    case 'xlsx':
      return convertExcelToMarkdown(file)
    default:
      return {
        success: false,
        markdown: '',
        metadata: { extractedAt: new Date().toISOString() },
        error: 'Unsupported file format',
      }
  }
}

// Generate markdown filename
export function generateMarkdownFilename(originalFilename: string): string {
  const baseName = originalFilename.replace(/\.[^.]+$/, '')
  const safeName = baseName.replace(/[^a-zA-Z0-9-_]/g, '-').replace(/-+/g, '-')
  return `${safeName}.md`
}
