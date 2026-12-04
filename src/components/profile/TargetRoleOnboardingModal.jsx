import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  Cloud,
  Code,
  Compass,
  Database,
  FileUp,
  Layers,
  Server,
  Sparkles,
  Target,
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

const ONBOARDING_STEPS = [
  { id: 1, title: 'Choose Target Role', description: 'Pick the career track you are preparing for' },
  { id: 2, title: 'Upload Resume', description: 'Add your resume to extract skills (optional)' },
  { id: 3, title: 'Set Career Goals', description: 'Name your workspace track and start' },
]

export default function TargetRoleOnboardingModal() {
  const navigate = useNavigate()
  const { needsOnboarding, createTargetProfile, setNeedsOnboarding, user } = useAuth()

  const [step, setStep] = useState(1)
  const [selectedRole, setSelectedRole] = useState('Software Developer')
  const [useCustomRole, setUseCustomRole] = useState(false)
  const [customRole, setCustomRole] = useState('')
  const [profileName, setProfileName] = useState('')
  const [goToUpload, setGoToUpload] = useState(false)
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

  const handleNextStep = () => {
    setError('')
    if (step === 1 && (!effectiveRole || effectiveRole.length < 2)) {
      setError('Please choose a preset role or enter a custom target role.')
      return
    }
    setStep((prev) => Math.min(3, prev + 1))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!effectiveRole || effectiveRole.length < 2) {
      setError('Please choose a preset role or enter a custom target role (at least 2 characters).')
      setStep(1)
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
      if (goToUpload) {
        navigate('/dashboard/upload-resume')
      }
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
      aria-labelledby="onboarding-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E8E8E3] shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E8E8E3] px-6 py-5 bg-[#FFF9E8]">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B47808] bg-white border border-[#F3E2AE] px-2.5 py-0.5 rounded-full">
              <Sparkles className="h-3.5 w-3.5" />
              Step {step} of 3 &bull; Guided Setup
            </span>
            <h2 id="onboarding-modal-title" className="text-xl font-bold text-[#172033] pt-1">
              Set Up Your CareerPilot Workspace
            </h2>
            <p className="text-sm text-[#687386]">
              {ONBOARDING_STEPS[step - 1].description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => !saving && setNeedsOnboarding(false)}
            aria-label="Close setup"
            className="p-1.5 rounded-lg text-[#687386] hover:text-[#172033] hover:bg-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator Bar */}
        <div className="px-6 pt-5 pb-2">
          <div className="grid grid-cols-3 gap-2">
            {ONBOARDING_STEPS.map((item) => {
              const isDone = step > item.id
              const isCurrent = step === item.id
              return (
                <div key={item.id} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      isDone || isCurrent ? 'bg-[#F5C542]' : 'bg-[#E8E8E3]'
                    }`}
                  />
                  <p
                    className={`text-xs font-medium truncate ${
                      isCurrent ? 'text-[#172033] font-semibold' : 'text-[#687386]'
                    }`}
                  >
                    {item.id}. {item.title}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-[#FCECEC] border border-[#F5C6C6] rounded-xl flex items-start gap-2.5 text-sm text-[#C83A3A]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Choose Target Role */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PRESET_ROLES.map((role) => {
                  const Icon = role.icon
                  const isSelected = !useCustomRole && selectedRole === role.title
                  return (
                    <button
                      key={role.title}
                      type="button"
                      onClick={() => {
                        setUseCustomRole(false)
                        setSelectedRole(role.title)
                      }}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-colors ${
                        isSelected
                          ? 'bg-[#FFF9E8] border-[#F5C542] text-[#172033]'
                          : 'bg-white border-[#E8E8E3] hover:bg-[#FAFAF7] text-[#172033]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-[#F5C542] text-[#172033]' : 'bg-[#FAFAF7] text-[#687386]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{role.title}</p>
                          <p className="text-xs text-[#687386] truncate">{role.category}</p>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#C98A09] shrink-0" />}
                    </button>
                  )
                })}
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setUseCustomRole((prev) => !prev)}
                  className="text-xs font-semibold text-[#C98A09] hover:text-[#172033]"
                >
                  {useCustomRole ? 'Use a preset role above' : '+ Or enter a custom target role'}
                </button>

                {useCustomRole && (
                  <input
                    type="text"
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g., Embedded Systems Engineer"
                    className="cp-input mt-2"
                    autoFocus
                  />
                )}
              </div>
            </div>
          )}

          {/* Step 2: Upload Resume */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-[#FAFAF7] border border-[#E8E8E3] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF0B8] border border-[#F5C542] flex items-center justify-center">
                    <FileUp className="w-5 h-5 text-[#172033]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#172033]">
                      Resume Upload Ready
                    </h3>
                    <p className="text-xs text-[#687386]">
                      Supports PDF and DOCX files for skill extraction and gap comparison.
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#E8E8E3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={goToUpload}
                    onChange={(e) => setGoToUpload(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D6D6CE] text-[#F5C542] focus:ring-[#F5C542]"
                  />
                  <span className="text-sm font-medium text-[#172033]">
                    Take me to the Resume Upload page right after setup
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Step 3: Set Career Goals */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FFF9E8] border border-[#F3E2AE] flex items-center gap-3">
                <Target className="w-5 h-5 text-[#C98A09] shrink-0" />
                <div>
                  <p className="text-xs text-[#687386]">Selected Target Role</p>
                  <p className="text-sm font-semibold text-[#172033]">{effectiveRole}</p>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="onboarding-profile-name" className="text-sm font-medium text-[#172033] block">
                  Goal / Track Name <span className="text-[#687386] font-normal">(optional)</span>
                </label>
                <input
                  id="onboarding-profile-name"
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder={`e.g., ${effectiveRole} — Campus Placements`}
                  className="cp-input"
                />
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-[#E8E8E3] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => Math.max(1, prev - 1))}
                disabled={saving}
                className="cp-btn-secondary !py-2 !px-4 text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setNeedsOnboarding(false)}
                className="text-sm font-medium text-[#687386] hover:text-[#172033]"
              >
                Skip for now
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="cp-btn-primary !py-2 !px-5 text-sm"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="cp-btn-primary !py-2 !px-5 text-sm"
              >
                <span>{saving ? 'Saving...' : 'Complete Setup'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
