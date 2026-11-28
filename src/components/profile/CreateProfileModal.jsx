import { useEffect, useState } from 'react'
import { AlertCircle, Plus, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../ui/ToastProvider'

const PRESET_ROLE_OPTIONS = [
  'Software Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Scientist',
  'Machine Learning Engineer',
  'DevOps Engineer',
  'Cloud Architect',
  'Product Engineer',
  'QA Automation Engineer',
]

export default function CreateProfileModal({ isOpen, onClose }) {
  const { createTargetProfile, targetProfiles } = useAuth()
  const { toast } = useToast()

  const [selectedPreset, setSelectedPreset] = useState(PRESET_ROLE_OPTIONS[0])
  const [useCustomRole, setUseCustomRole] = useState(false)
  const [customRole, setCustomRole] = useState('')
  const [profileName, setProfileName] = useState('')
  const [setAsActive, setSetAsActive] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        setError('')
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, saving, onClose])

  if (!isOpen) {
    return null
  }

  const handleClose = () => {
    if (saving) return
    setError('')
    onClose?.()
  }

  const targetRole = useCustomRole ? customRole.trim() : selectedPreset

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!targetRole || targetRole.length < 2) {
      setError('Please select or enter a valid target job role.')
      return
    }

    const duplicate = (targetProfiles || []).some(
      (item) => (item.target_job_role || '').trim().toLowerCase() === targetRole.toLowerCase()
    )
    if (duplicate) {
      setError(`You already have a career profile targeting "${targetRole}".`)
      return
    }

    setSaving(true)
    try {
      const { error: createError } = await createTargetProfile({
        profile_name: profileName.trim() || targetRole,
        target_job_role: targetRole,
        set_active: setAsActive,
      })

      if (createError) {
        setError(createError.message || 'Could not create target profile.')
        return
      }

      toast?.success?.(`Created target profile for ${targetRole}`)
      setCustomRole('')
      setProfileName('')
      setUseCustomRole(false)
      onClose?.()
    } catch (err) {
      setError(err?.message || 'An unexpected error occurred.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-profile-title"
      onClick={handleClose}
    >
      <div
        className="saas-card w-full max-w-lg bg-surface border border-border-strong shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-border bg-surface-elevated/70 px-6 py-4">
          <div>
            <h2 id="create-profile-title" className="text-lg font-bold text-ink-primary">
              Add Target Career Profile
            </h2>
            <p className="text-[15px] text-ink-secondary mt-0.5">
              Track separate skill gaps and roadmaps for another job role.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="create-profile-role"
                className="text-sm font-medium text-[var(--text-secondary)]"
              >
                Target Job Role *
              </label>
              <button
                type="button"
                onClick={() => {
                  setUseCustomRole((prev) => !prev)
                  setError('')
                }}
                className="text-sm font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                {useCustomRole ? 'Choose preset role' : 'Custom role'}
              </button>
            </div>

            {!useCustomRole ? (
              <select
                id="create-profile-role"
                value={selectedPreset}
                onChange={(e) => setSelectedPreset(e.target.value)}
                className="earth-input"
              >
                {PRESET_ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="create-profile-role"
                type="text"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g. Applied AI Engineer"
                className="earth-input"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="create-profile-label"
              className="form-label"
            >
              Profile Label (Optional)
            </label>
            <input
              id="create-profile-label"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder={`e.g. ${targetRole || 'Backend Track'}`}
              className="earth-input"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)] cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={setAsActive}
              onChange={(e) => setSetAsActive(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong bg-surface-inset text-brand-500 focus:ring-brand-500/40"
            />
            <span>Switch to this profile immediately after creation</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              disabled={saving}
              onClick={handleClose}
              className="cosmic-btn-secondary px-4 py-2 text-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cosmic-btn-primary px-4 py-2 text-sm disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{saving ? 'Creating...' : 'Create Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
