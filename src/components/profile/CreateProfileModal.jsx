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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-profile-title"
    >
      <div className="bg-white w-full max-w-lg rounded-2xl border border-[#E8E8E3] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E8E3] bg-[#FAFAF7]">
          <h2 id="create-profile-title" className="text-lg font-semibold text-[#172033]">
            Create Target Career Profile
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#687386] hover:text-[#172033] hover:bg-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-[#FCECEC] border border-[#F5C6C6] rounded-xl flex items-start gap-2.5 text-sm text-[#C83A3A]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-[#172033] block">
              Target Job Role
            </label>
            {!useCustomRole ? (
              <select
                value={selectedPreset}
                onChange={(e) => setSelectedPreset(e.target.value)}
                className="cp-input"
              >
                {PRESET_ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g., AI Systems Engineer"
                className="cp-input"
                autoFocus
              />
            )}

            <button
              type="button"
              onClick={() => setUseCustomRole((prev) => !prev)}
              className="text-xs font-semibold text-[#C98A09] hover:text-[#172033] transition-colors"
            >
              {useCustomRole ? 'Choose from preset roles instead' : '+ Enter a custom job role'}
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="profile-label-input" className="text-sm font-medium text-[#172033] block">
              Profile Label <span className="text-[#687386] font-normal">(optional)</span>
            </label>
            <input
              id="profile-label-input"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder={`e.g., ${targetRole || 'Summer Internship Track'}`}
              className="cp-input"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#172033] cursor-pointer">
            <input
              type="checkbox"
              checked={setAsActive}
              onChange={(e) => setSetAsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D6D6CE] text-[#F5C542] focus:ring-[#F5C542]"
            />
            <span>Switch to this profile immediately after creation</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E8E8E3]">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="cp-btn-secondary !py-2 !px-4 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cp-btn-primary !py-2 !px-4 text-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Creating...' : 'Create Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
