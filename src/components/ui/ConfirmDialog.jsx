import { useEffect, useId } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Info, ShieldAlert, X } from 'lucide-react'

const VARIANT_STYLES = {
  danger: {
    icon: ShieldAlert,
    iconWrap: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    confirmBtn:
      'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40',
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    confirmBtn:
      'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-950/30',
  },
  primary: {
    icon: Info,
    iconWrap: 'bg-brand-500/15 text-brand-400 border-brand-500/30',
    confirmBtn:
      'bg-brand-500 hover:bg-brand-400 text-slate-950 shadow-lg shadow-brand-500/20',
  },
}

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm action',
  description = 'Are you sure you want to proceed with this action?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
}) {
  const titleId = useId()
  const descId = useId()
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.danger
  const Icon = styles.icon

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose?.()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isLoading, onClose])

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descId}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !isLoading && onClose?.()}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Dialog Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--ui-surface)] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-4">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${styles.iconWrap}`}
              >
                <Icon className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 id={titleId} className="text-lg font-semibold text-[var(--text-primary)]">
                    {title}
                  </h3>
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isLoading}
                    aria-label="Close dialog"
                    className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--ui-surface-raised)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p id={descId} className="mt-1.5 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                  {description}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="earth-btn-secondary px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className={`min-h-[44px] rounded-[10px] px-4 py-2 text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer ${styles.confirmBtn}`}
              >
                {isLoading ? 'Processing...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

