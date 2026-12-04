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
          className="inline-flex items-center gap-2 rounded-lg border border-[#E8E8E3] bg-[#FFF9E8] hover:bg-[#FFF0B8] px-3 py-2 text-xs font-semibold text-[#172033] transition-colors max-w-[150px] sm:max-w-[230px]"
        >
          <Target className="h-4 w-4 shrink-0 text-[#C98A09]" />
          <span className="truncate">{activeLabel}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#687386] transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E8E8E3] bg-white shadow-lg z-40 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-[#E8E8E3] bg-[#FAFAF7]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#687386]">
                Target Career Profiles
              </p>
            </div>

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
              {(targetProfiles || []).length === 0 ? (
                <p className="px-3 py-2 text-sm text-[#687386]">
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
                      className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-[#FFF9E8] text-[#172033] font-semibold'
                          : 'text-[#687386] hover:bg-[#FAFAF7] hover:text-[#172033]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {item.profile_name || item.target_job_role}
                        </p>
                        {item.target_job_role &&
                          item.profile_name &&
                          item.profile_name !== item.target_job_role && (
                            <p className="text-xs text-[#687386] truncate">
                              {item.target_job_role}
                            </p>
                          )}
                      </div>
                      {isBusy ? (
                        <span className="text-xs font-medium text-[#C98A09]">...</span>
                      ) : isActive ? (
                        <Check className="h-4 w-4 shrink-0 text-[#C98A09]" />
                      ) : null}
                    </button>
                  )
                })
              )}
            </div>

            <div className="border-t border-[#E8E8E3] p-1.5 space-y-1 bg-[#FAFAF7]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setShowCreateModal(true)
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#172033] hover:bg-[#FFF9E8] transition-colors"
              >
                <Plus className="h-4 w-4 text-[#C98A09]" />
                <span>Add Another Target Profile</span>
              </button>

              <Link
                to="/dashboard/profile"
                onClick={() => setOpen(false)}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#687386] hover:bg-white hover:text-[#172033] transition-colors"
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
