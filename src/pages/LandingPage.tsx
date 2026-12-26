import React from 'react'
import { motion } from "framer-motion"
import { useNavigate } from 'react-router-dom'
import { FloatingButton } from "@/components/ui/FloatingButton"
import { AmbientGlow } from "@/components/ui/AmbientGlow"
import { Zap, Shield, Globe, ChevronRight } from "lucide-react"
import { Logo } from "@/components/ui/Logo"
import { BRAND } from "@/lib/brand"
import { ROUTES } from '@/lib/routes'

export const LandingPage = () => {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex flex-col items-center justify-center px-5 sm:px-8">
      <AmbientGlow size="xl" color="accent-gold" className="top-[-20%] opacity-[0.16]" />
      <AmbientGlow size="lg" color="white" className="bottom-[-10%] left-[-10%] opacity-[0.12]" />

      <nav className="absolute top-0 left-0 right-0 px-5 sm:px-8 py-5 sm:py-8 flex items-center justify-between max-w-7xl mx-auto w-full z-50">
        <Logo size="large" />

        <FloatingButton onClick={() => navigate(ROUTES.login)} className="h-9 sm:h-10 px-5 sm:px-6 text-xs">
          Launch App
        </FloatingButton>
      </nav>

      {/* Hero Section */}
      <div className="relative z-10 max-w-5xl w-full text-center flex flex-col items-center pt-24 pb-32 sm:pt-0 sm:pb-0">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="w-full"
        >
          <div className="inline-flex items-center gap-2 sm:gap-3 px-4 py-2 rounded-full bg-surface border border-border shadow-sm mb-6 sm:mb-8 backdrop-blur-xl">
            <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>QA Intelligence</span>
            <div className="h-3 w-px bg-border hidden sm:block" />
            <span className="text-[10px] sm:text-[11px] font-medium text-text-secondary uppercase tracking-wider hidden sm:block">Enterprise Suite</span>
          </div>

          <h1 className="text-[clamp(2.5rem,9vw,6.2rem)] font-bold tracking-tight text-text-primary leading-[1.04] mb-6 sm:mb-8">
            The IQ behind <br />
            <span
              className="text-transparent bg-clip-text"
              style={{ backgroundImage: 'linear-gradient(135deg, #142B4A 0%, #5B82AC 55%, #7898BA 100%)' }}
            >
              your QA
            </span>
          </h1>

          <p className="text-base sm:text-xl text-text-secondary max-w-2xl mx-auto leading-relaxed mb-8 sm:mb-12 px-2">
            {BRAND.name} transforms messy requirements and rough notes into refined enterprise QA infrastructure. Faster, smarter, and deeper than ever before.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6">
            <FloatingButton onClick={() => navigate(ROUTES.login)} className="h-12 px-8 sm:px-10 text-sm w-full sm:w-auto max-w-xs">
              Get Started <ChevronRight className="w-4 h-4 ml-1" />
            </FloatingButton>
          </div>
        </motion.div>
      </div>

      {/* Background Cinematic Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(120,152,186,0.1)_0,transparent_68%)]" />
        <div className="absolute bottom-0 left-0 right-0 h-[300px] sm:h-[480px] bg-gradient-to-t from-background to-transparent" />
      </div>

      {/* Floating Features */}
      <div className="absolute bottom-6 sm:bottom-10 left-0 right-0 flex flex-wrap justify-center gap-5 sm:gap-12 md:gap-20 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-text-muted z-10 px-4">
        <div className="flex items-center gap-2"><Shield className="w-3.5 h-3.5" style={{ color: '#7898BA' }} /> SECURE BY DEFAULT</div>
        <div className="flex items-center gap-2"><Globe className="w-3.5 h-3.5" style={{ color: '#7898BA' }} /> MULTI-MODEL SYNC</div>
        <div className="flex items-center gap-2"><Zap className="w-3.5 h-3.5" style={{ color: '#7898BA' }} /> SUB-SECOND LATENCY</div>
      </div>
    </div>
  )
}
