import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Brain,
  Check,
  Cloud,
  Code,
  Compass,
  Database,
  Layers,
  Server,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const PRESET_ROLES = [
  { title: 'Software Developer', category: 'Core Engineering', icon: Code },
  { title: 'Frontend Developer', category: 'Web UI', icon: Layers },
  { title: 'Backend Developer', category: 'APIs & Systems', icon: Server },
  { title: 'Full Stack Developer', category: 'End-to-End Web', icon: Terminal },
  { title: 'Data Scientist', category: 'Analytics & ML', icon: Database },
  { title: 'Machine Learning Engineer', category: 'Applied AI', icon: Brain },
  { title: 'DevOps Engineer', category: 'CI/CD & Infra', icon: Cloud },
  { title: 'Cloud Architect', category: 'Distributed Cloud', icon: Compass },
]

export default function TargetRoleOnboardingModal() {
  const { needsOnboarding, createTargetProfile, setNeedsOnboarding, user, profile } = useAuth()

  const [selectedRole, setSelectedRole] = useState('Software Developer')
  const [useCustomRole, setUseCustomRole] = useState(false)
  const [customRole, setCustomRole] = useState('')
  const [profileName, setProfileName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!needsOnboarding || !user) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        setNeedsOnboarding(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [needsOnboarding, user, saving, setNeedsOnboarding])

  if (!needsOnboarding || !user) {
    return null
  }

  const effectiveRole = useCustomRole ? customRole.trim() : selectedRole

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!effectiveRole || effectiveRole.length < 2) {
      setError('Please choose a preset role or enter a custom target role (at least 2 characters).')
      return
    }

    setSaving(true)
    try {
      const { error: createError } = await createTargetProfile({
        profile_name: profileName.trim() || effectiveRole,
        target_job_role: effectiveRole,
        set_active: true,
      })

      if (createError) {
        setError(createError.message || 'Could not create target profile. Please try again.')
        return
      }

      setNeedsOnboarding(false)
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
      aria-labelledby="onboarding-modal-title"
    >
      <div className="saas-card w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-surface border border-border-strong shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5 bg-surface-elevated/60">
          <div className="space-y-1">
            <div className="saas-badge-brand">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Workspace Setup</span>
            </div>
            <h2 id="onboarding-modal-title" className="text-xl font-bold text-ink-primary pt-1">
              Welcome{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}! Set your
              first target role
            </h2>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Your resume analysis, skill gap matrix, and roadmap progress stay organized per target
              career profile.
            </p>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => setNeedsOnboarding(false)}
            aria-label="Close onboarding modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Choose a Target Role
              </span>
              <button
                type="button"
                onClick={() => {
                  setUseCustomRole((prev) => !prev)
                  setError('')
                }}
                className="text-xs font-semibold text-brand-400 hover:text-brand-300 transition-colors"
              >
                {useCustomRole ? 'Pick from preset roles' : 'Enter custom role instead'}
              </button>
            </div>

            {!useCustomRole ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PRESET_ROLES.map((role) => {
                  const Icon = role.icon
                  const isSelected = selectedRole === role.title
                  return (
                    <button
                      key={role.title}
                      type="button"
                      onClick={() => setSelectedRole(role.title)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-brand-500 bg-brand-500/12 shadow-sm'
                          : 'border-border bg-surface-inset/70 hover:border-border-strong hover:bg-surface-elevated/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? 'bg-brand-500 text-white'
                              : 'bg-surface-elevated text-ink-secondary'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink-primary truncate">
                            {role.title}
                          </p>
                          <p className="text-[11px] text-ink-muted truncate">{role.category}</p>
                        </div>
                      </div>
                      {isSelected && <Check className="h-4 w-4 shrink-0 text-brand-400" />}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  placeholder="e.g. Site Reliability Engineer, Product Analyst..."
                  className="w-full rounded-xl border border-border bg-surface-inset px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="onboarding-profile-name"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
            >
              Profile Label (Optional)
            </label>
            <input
              id="onboarding-profile-name"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder={`e.g. ${effectiveRole || 'Placement Track 2026'}`}
              className="w-full rounded-xl border border-border bg-surface-inset px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border">
            <button
              type="button"
              disabled={saving}
              onClick={() => setNeedsOnboarding(false)}
              className="text-xs font-semibold text-ink-muted hover:text-ink-primary py-2 transition-colors"
            >
              Skip for now
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-60 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              <span>{saving ? 'Saving Profile...' : 'Save & Continue'}</span>
              {!saving && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
