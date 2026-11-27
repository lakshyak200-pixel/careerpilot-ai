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
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className="h-72 w-72 rounded-full blur-3xl opacity-70"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 207, 255, 0.14) 0%, rgba(150, 133, 255, 0.08) 50%, transparent 72%)',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative z-10 flex flex-col items-center gap-4 text-center"
      >
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-[var(--border-strong)]" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[var(--accent-primary)] border-r-[var(--accent-secondary)]" />
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ui-surface)] border border-[var(--border-strong)]">
            <Rocket className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-base font-semibold tracking-tight text-[var(--text-primary)]">{label}</p>
          {sublabel && <p className="font-mono text-xs text-[var(--text-muted)]">{sublabel}</p>}
        </div>
      </motion.div>
    </div>
  )
}
