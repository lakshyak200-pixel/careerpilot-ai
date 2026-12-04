import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const DEFAULT_DURATION = 4500

const VARIANT_CONFIG = {
  success: {
    icon: CheckCircle2,
    border: 'border-[#CBEAD5]',
    iconBg: 'bg-[#E8F5EC] text-[#16794C]',
    accentBar: 'bg-[#16794C]',
  },
  error: {
    icon: AlertCircle,
    border: 'border-[#F5C6C6]',
    iconBg: 'bg-[#FCECEC] text-[#C83A3A]',
    accentBar: 'bg-[#C83A3A]',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-[#F3E2AE]',
    iconBg: 'bg-[#FFF9E8] text-[#B47808]',
    accentBar: 'bg-[#F5C542]',
  },
  info: {
    icon: Info,
    border: 'border-[#D6E4FF]',
    iconBg: 'bg-[#EAF2FF] text-[#2563EB]',
    accentBar: 'bg-[#2563EB]',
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

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        {toasts.map((item) => {
          const config = VARIANT_CONFIG[item.variant] || VARIANT_CONFIG.info
          const Icon = config.icon

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto relative overflow-hidden rounded-xl border bg-white p-3.5 shadow-lg ${config.border}`}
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
                    <p className="text-sm font-semibold leading-snug text-[#172033]">
                      {item.title}
                    </p>
                  )}
                  {item.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-[#687386]">
                      {item.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Dismiss notification"
                  className="rounded-lg p-1 text-[#687386] transition-colors hover:bg-[#FAFAF7] hover:text-[#172033]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )
        })}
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
