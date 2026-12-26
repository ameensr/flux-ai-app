import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, EyeOff, Play, Download, Printer, FileText, LayoutGrid, Copy, X, MousePointer, MousePointer2 } from 'lucide-react'

type ThemeId = 'light' | 'dark'

interface ReportActionBarProps {
  theme: ThemeId
  cursorEnabled: boolean
  onToggleCursor: () => void
  clientMode: boolean
  onToggleClientMode: () => void
  onPresent: () => void
  showExportMenu: boolean
  onToggleExportMenu: () => void
  onPrint: () => void
  onPrintFriendly: () => void
  onDownloadHTML: () => void
  onDownloadMarkdown: () => void
  onClose: () => void
}

/**
 * Soft Modern Fintech action bar for report-preview capsule nav bar.
 */
export const ReportActionBar: React.FC<ReportActionBarProps> = ({
  theme,
  cursorEnabled,
  onToggleCursor,
  clientMode,
  onToggleClientMode,
  onPresent,
  showExportMenu,
  onToggleExportMenu,
  onPrint,
  onPrintFriendly,
  onDownloadHTML,
  onDownloadMarkdown,
  onClose
}) => {
  const neutralBtn =
    theme === 'dark'
      ? 'bg-white/[0.05] hover:bg-white/[0.1] text-[#D4D4CE] hover:text-[#F5F5F3] border-white/[0.08]'
      : 'bg-[#F2F2F0] hover:bg-[#E6E6E2] text-[#3A3A36] hover:text-[#111111] border-black/[0.06]'

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {/* Cursor toggle */}
      <button
        onClick={onToggleCursor}
        title={cursorEnabled ? 'Switch to Original Cursor' : 'Enable Smooth Cursor'}
        aria-label={cursorEnabled ? 'Switch to Original Cursor' : 'Enable Smooth Cursor'}
        className={`relative flex items-center justify-center w-8 h-8 rounded-full border overflow-hidden transition-all duration-200 ${
          cursorEnabled
            ? theme === 'dark'
              ? 'bg-[#DDF53A]/15 border-[#DDF53A]/35 text-[#DDF53A] hover:bg-[#DDF53A]/25'
              : 'bg-[#DDF53A]/70 border-[#C6DE22] text-[#111111] hover:bg-[#DDF53A]'
            : neutralBtn
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {cursorEnabled ? (
            <motion.span
              key="custom-cursor"
              initial={{ opacity: 0, rotate: -25, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 25, scale: 0.6 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="flex items-center justify-center relative"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
            </motion.span>
          ) : (
            <motion.span
              key="system-cursor"
              initial={{ opacity: 0, rotate: 25, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: -25, scale: 0.6 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="flex items-center justify-center"
            >
              <MousePointer className="w-3.5 h-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Client Mode toggle */}
      <button
        onClick={onToggleClientMode}
        title={clientMode ? 'Client Mode: hiding confidential notes' : 'Client Mode: showing full view'}
        className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border transition-all text-xs font-medium ${
          clientMode
            ? theme === 'dark'
              ? 'bg-[#9EB078]/20 border-[#9EB078]/40 text-[#B4C68E]'
              : 'bg-[#EEF2E4] border-[#7C8B5C]/30 text-[#4C5A32]'
            : neutralBtn
        }`}
      >
        {clientMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        <span className="hidden 2xl:inline">Client</span>
      </button>

      {/* Present Mode Button */}
      <button
        onClick={onPresent}
        title="Enter presentation mode"
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all duration-200 ${neutralBtn}`}
      >
        <Play className="w-3 h-3 opacity-80" />
        <span className="hidden sm:inline">Present</span>
      </button>

      {/* Export Menu Button */}
      <div className="relative">
        <button
          onClick={onToggleExportMenu}
          title="Export report"
          aria-label="Export report"
          style={
            showExportMenu
              ? theme === 'dark'
                ? { backgroundColor: '#DDF53A', color: '#111111', borderColor: '#DDF53A' }
                : { backgroundColor: '#111111', color: '#FFFFFF', borderColor: '#111111' }
              : undefined
          }
          className={`relative flex items-center justify-center w-8 h-8 rounded-full border transition-all duration-200 ${
            showExportMenu
              ? ''
              : neutralBtn
          }`}
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        <AnimatePresence>
          {showExportMenu && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className={`absolute right-0 mt-2.5 w-52 border rounded-2xl overflow-hidden shadow-xl z-50 ${
                theme === 'dark'
                  ? 'bg-[#161716] border-white/[0.1] text-[#F5F5F3]'
                  : 'bg-white border-black/[0.08] text-[#111111]'
              }`}
            >
              <div className="p-1.5 flex flex-col gap-0.5">
                <button
                  onClick={onPrint}
                  className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/[0.06] text-[#F5F5F3]' : 'hover:bg-[#F2F2F0] text-[#111111]'
                  }`}
                >
                  <Printer className="w-4 h-4 text-[#7C8B5C]" /> Print to PDF
                </button>
                <button
                  onClick={onPrintFriendly}
                  className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/[0.06] text-[#F5F5F3]' : 'hover:bg-[#F2F2F0] text-[#111111]'
                  }`}
                >
                  <FileText className="w-4 h-4 text-[#D47A5B]" /> Print Friendly Report
                </button>
                <button
                  onClick={onDownloadHTML}
                  className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/[0.06] text-[#F5F5F3]' : 'hover:bg-[#F2F2F0] text-[#111111]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 text-[#D69CA6]" /> Standalone HTML
                </button>
                <button
                  onClick={onDownloadMarkdown}
                  className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/[0.06] text-[#F5F5F3]' : 'hover:bg-[#F2F2F0] text-[#111111]'
                  }`}
                >
                  <Copy className="w-4 h-4 text-[#8C8C87]" /> Markdown File
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Close Button */}
      <button
        onClick={onClose}
        title="Close report"
        className={`flex items-center justify-center w-8 h-8 rounded-full border transition-all duration-200 ${
          theme === 'dark'
            ? 'bg-white/[0.05] border-white/[0.08] text-[#8C8C84] hover:bg-[#E27A64]/15 hover:text-[#F09A86] hover:border-[#E27A64]/30'
            : 'bg-[#F2F2F0] border-black/[0.06] text-[#6E6E68] hover:bg-[#FBEAE6] hover:text-[#9E3D28] hover:border-[#C85E47]/25'
        }`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
