import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Plus, Settings2, Target } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import CreateProfileModal from './CreateProfileModal'

export default function ProfileSwitcher() {
  const { targetProfiles, activeProfile, switchActiveProfile, profile } = useAuth()

  const [open, setOpen] = useState(false)
  const [switchingId, setSwitchingId] = useState(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const activeLabel =
    activeProfile?.profile_name ||
    activeProfile?.target_job_role ||
    profile?.target_job_role ||
    'Select Target Role'

  const handleSelectProfile = async (profileId) => {
    if (!profileId || profileId === activeProfile?.id) {
      setOpen(false)
      return
    }
    setSwitchingId(profileId)
    try {
      await switchActiveProfile(profileId)
    } finally {
      setSwitchingId(null)
      setOpen(false)
    }
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface-elevated/80 hover:bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors max-w-[220px]"
        >
          <Target className="h-3.5 w-3.5 shrink-0 text-brand-400" />
          <span className="truncate">{activeLabel}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-72 rounded-2xl border border-border-strong bg-surface shadow-2xl z-40 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-border bg-surface-elevated/60">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Target Career Profiles
              </p>
            </div>

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
              {(targetProfiles || []).length === 0 ? (
                <p className="px-3 py-2 text-xs text-ink-muted">
                  No career profiles created yet.
                </p>
              ) : (
                targetProfiles.map((item) => {
                  const isActive = activeProfile?.id === item.id
                  const isBusy = switchingId === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      disabled={Boolean(switchingId)}
                      onClick={() => handleSelectProfile(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-brand-500/12 text-ink-primary'
                          : 'text-ink-secondary hover:bg-surface-elevated hover:text-ink-primary'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {item.profile_name || item.target_job_role}
                        </p>
                        {item.target_job_role &&
                          item.profile_name &&
                          item.profile_name !== item.target_job_role && (
                            <p className="text-[11px] text-ink-muted truncate">
                              {item.target_job_role}
                            </p>
                          )}
                      </div>
                      {isBusy ? (
                        <span className="text-[10px] font-medium text-brand-400">...</span>
                      ) : isActive ? (
                        <Check className="h-4 w-4 shrink-0 text-brand-400" />
                      ) : null}
                    </button>
                  )
                })
              )}
            </div>

            <div className="border-t border-border p-1.5 space-y-1 bg-surface-muted/40">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setShowCreateModal(true)
                }}
                className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-brand-400 hover:bg-brand-500/10 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another Target Profile</span>
              </button>

              <Link
                to="/dashboard/profile"
                onClick={() => setOpen(false)}
                className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-elevated hover:text-ink-primary transition-colors"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>Manage All Profiles</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      <CreateProfileModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
    </>
  )
}
