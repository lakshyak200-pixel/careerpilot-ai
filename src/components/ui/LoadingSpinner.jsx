import { motion } from 'framer-motion'
import { Rocket } from 'lucide-react'

export default function LoadingSpinner({
  fullScreen = true,
  label = 'Loading workspace...',
  sublabel = 'CareerPilot AI',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`relative flex items-center justify-center overflow-hidden bg-canvas text-ink-primary ${
        fullScreen ? 'min-h-screen w-full px-4' : 'min-h-[240px] w-full rounded-2xl p-8'
      }`}
    >
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-64 w-64 rounded-full bg-brand-500/10 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative z-10 flex flex-col items-center gap-4 text-center"
      >
        {/* Dual-ring Brand Loader */}
        <div className="relative flex h-14 w-14 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-navy-700/80" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand-500 border-r-brand-400/60" />
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-elevated border border-white/10 shadow-lg">
            <Rocket className="h-4 w-4 text-brand-400" />
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight text-ink-primary">{label}</p>
          {sublabel && (
            <p className="font-mono text-[11px] uppercase tracking-widest text-ink-secondary">
              {sublabel}
            </p>
          )}
        </div>
      </motion.div>
    </div>
  )
}
