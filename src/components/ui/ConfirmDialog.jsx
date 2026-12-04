import { useEffect, useId } from 'react'
import { AlertTriangle, Info, ShieldAlert, X } from 'lucide-react'

const VARIANT_STYLES = {
  danger: {
    icon: ShieldAlert,
    iconWrap: 'bg-[#FCECEC] text-[#C83A3A] border-[#F5C6C6]',
    confirmBtn: 'bg-[#C83A3A] hover:bg-[#B22E2E] text-white',
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: 'bg-[#FFF9E8] text-[#B47808] border-[#F3E2AE]',
    confirmBtn: 'bg-[#F5C542] hover:bg-[#EAB832] text-[#172033]',
  },
  primary: {
    icon: Info,
    iconWrap: 'bg-[#EAF2FF] text-[#2563EB] border-[#D6E4FF]',
    confirmBtn: 'bg-[#F5C542] hover:bg-[#EAB832] text-[#172033]',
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

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <div
        onClick={() => !isLoading && onClose?.()}
        className="fixed inset-0 bg-[#172033]/35"
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-[#E8E8E3] bg-white p-6 shadow-xl">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${styles.iconWrap}`}
          >
            <Icon className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 id={titleId} className="text-lg font-semibold text-[#172033]">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-[#687386] transition-colors hover:bg-[#FAFAF7] hover:text-[#172033] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p id={descId} className="mt-1.5 text-sm leading-relaxed text-[#687386]">
              {description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-[#E8E8E3] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="cp-btn-secondary !py-2 !px-4 text-sm disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${styles.confirmBtn}`}
          >
            {isLoading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
