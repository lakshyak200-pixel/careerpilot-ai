import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const DEFAULT_DURATION = 4500

const VARIANT_CONFIG = {
  success: {
    icon: CheckCircle2,
    border: 'border-emerald-500/35',
    iconBg: 'bg-emerald-500/15 text-emerald-400',
    accentBar: 'bg-emerald-500',
  },
  error: {
    icon: AlertCircle,
    border: 'border-rose-500/35',
    iconBg: 'bg-rose-500/15 text-rose-400',
    accentBar: 'bg-rose-500',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-500/35',
    iconBg: 'bg-amber-500/15 text-amber-400',
    accentBar: 'bg-amber-500',
  },
  info: {
    icon: Info,
    border: 'border-brand-500/35',
    iconBg: 'bg-brand-500/15 text-brand-400',
    accentBar: 'bg-brand-500',
  },
}

function normalizeToastPayload(input, variant) {
  if (typeof input === 'string') {
    return { title: input, description: '', variant, duration: DEFAULT_DURATION }
  }
  return {
    title: input?.title || '',
    description: input?.description || '',
    variant: input?.variant || variant,
    duration: typeof input?.duration === 'number' ? input.duration : DEFAULT_DURATION,
  }
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timersRef = useRef(new Map())

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const clearToasts = useCallback(() => {
    timersRef.current.forEach((timer) => clearTimeout(timer))
    timersRef.current.clear()
    setToasts([])
  }, [])

  const addToast = useCallback(
    (payload, variant = 'info') => {
      const normalized = normalizeToastPayload(payload, variant)
      if (!normalized.title && !normalized.description) return null

      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const entry = { id, ...normalized }

      setToasts((prev) => [...prev.slice(-4), entry])

      if (normalized.duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id)
        }, normalized.duration)
        timersRef.current.set(id, timer)
      }

      return id
    },
    [dismissToast]
  )

  const toast = useMemo(
    () => ({
      success: (payload) => addToast(payload, 'success'),
      error: (payload) => addToast(payload, 'error'),
      warning: (payload) => addToast(payload, 'warning'),
      info: (payload) => addToast(payload, 'info'),
      dismiss: dismissToast,
      clear: clearToasts,
    }),
    [addToast, dismissToast, clearToasts]
  )

  const value = useMemo(
    () => ({
      toast,
      addToast,
      dismissToast,
      clearToasts,
    }),
    [toast, addToast, dismissToast, clearToasts]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Accessible Floating Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const config = VARIANT_CONFIG[item.variant] || VARIANT_CONFIG.info
            const Icon = config.icon

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.96 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                role="status"
                className={`pointer-events-auto relative overflow-hidden rounded-xl border bg-surface/95 p-3.5 shadow-2xl backdrop-blur-md ${config.border}`}
              >
                <div className={`absolute top-0 bottom-0 left-0 w-1 ${config.accentBar}`} />

                <div className="flex items-start gap-3 pl-1.5">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${config.iconBg}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    {item.title && (
                      <p className="text-[15.5px] font-semibold leading-snug text-ink-primary">
                        {item.title}
                      </p>
                    )}
                    {item.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => dismissToast(item.id)}
                    aria-label="Dismiss notification"
                    className="rounded-lg p-1 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink-primary cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

export default ToastProvider

