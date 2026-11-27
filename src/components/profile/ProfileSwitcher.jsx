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
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-raised)] px-3 py-2 min-h-[40px] text-[13px] font-medium text-[var(--text-primary)] transition-colors max-w-[140px] sm:max-w-[230px] cursor-pointer"
        >
          <Target className="h-4 w-4 shrink-0 text-[var(--accent-warm)]" />
          <span className="truncate">{activeLabel}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-72 rounded-xl border border-[var(--border-strong)] bg-[var(--ui-surface)] shadow-2xl z-40 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--ui-surface-raised)]">
              <p className="text-[15px] font-medium text-[var(--text-muted)]">
                Target Career Profiles
              </p>
            </div>

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
              {(targetProfiles || []).length === 0 ? (
                <p className="px-3 py-2 text-sm text-[var(--text-muted)]">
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
                      className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--ui-surface-raised)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--ui-surface-raised)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[15.5px] font-medium truncate">
                          {item.profile_name || item.target_job_role}
                        </p>
                        {item.target_job_role &&
                          item.profile_name &&
                          item.profile_name !== item.target_job_role && (
                            <p className="text-[15px] text-[var(--text-muted)] truncate">
                              {item.target_job_role}
                            </p>
                          )}
                      </div>
                      {isBusy ? (
                        <span className="text-xs font-medium text-[var(--accent-primary)]">...</span>
                      ) : isActive ? (
                        <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                      ) : null}
                    </button>
                  )
                })
              )}
            </div>

            <div className="border-t border-[var(--border-subtle)] p-1.5 space-y-1 bg-[var(--ui-bg)]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setShowCreateModal(true)
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--accent-primary)] hover:bg-[var(--ui-surface-raised)] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Another Target Profile</span>
              </button>

              <Link
                to="/dashboard/profile"
                onClick={() => setOpen(false)}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--ui-surface-raised)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Settings2 className="h-4 w-4" />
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
