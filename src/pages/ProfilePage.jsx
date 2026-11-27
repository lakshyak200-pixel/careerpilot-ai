import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  Building,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  GraduationCap,
  Lock,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
  User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'
import CreateProfileModal from '../components/profile/CreateProfileModal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'

export default function ProfilePage() {
  const {
    user,
    session,
    profile: authProfile,
    updateProfile,
    updatePassword,
    isConfigured,
    targetProfiles,
    activeProfile,
    switchActiveProfile,
    deleteTargetProfile,
  } = useAuth()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState('personal')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [deleteProfileTarget, setDeleteProfileTarget] = useState(null)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [userResumes, setUserResumes] = useState([])

  const [formData, setFormData] = useState(() => ({
    fullName: authProfile?.full_name || user?.user_metadata?.full_name || '',
    college: authProfile?.college || user?.user_metadata?.college || '',
    degree: authProfile?.degree || user?.user_metadata?.degree || '',
    branch: authProfile?.branch || user?.user_metadata?.branch || '',
    graduationYear:
      authProfile?.graduation_year || user?.user_metadata?.graduation_year || '2026',
    targetJobRole:
      authProfile?.target_job_role ||
      user?.user_metadata?.target_job_role ||
      activeProfile?.target_job_role ||
      'Frontend Developer',
    bio: authProfile?.bio || '',
  }))

  const [passwordState, setPasswordState] = useState({
    newPassword: '',
    confirmPassword: '',
    status: '',
  })

  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('careerpilot_notification_prefs') || 'null')
      if (saved) return saved
    } catch {}
    return {
      emailAlerts: true,
      interviewReminders: true,
      weeklyProgress: true,
    }
  })

  // Sync form fields when authProfile or activeProfile changes
  const profileSyncKey = `${authProfile?.full_name || ''}::${authProfile?.college || ''}::${
    authProfile?.degree || ''
  }::${authProfile?.branch || ''}::${authProfile?.graduation_year || ''}::${
    authProfile?.target_job_role || ''
  }`
  const [prevProfileSyncKey, setPrevProfileSyncKey] = useState(profileSyncKey)
  if (profileSyncKey !== prevProfileSyncKey) {
    setPrevProfileSyncKey(profileSyncKey)
    if (authProfile || user) {
      setFormData((prev) => ({
        ...prev,
        fullName: authProfile?.full_name || user?.user_metadata?.full_name || prev.fullName,
        college: authProfile?.college || user?.user_metadata?.college || prev.college,
        degree: authProfile?.degree || user?.user_metadata?.degree || prev.degree,
        branch: authProfile?.branch || user?.user_metadata?.branch || prev.branch,
        graduationYear:
          authProfile?.graduation_year ||
          user?.user_metadata?.graduation_year ||
          prev.graduationYear,
        targetJobRole:
          authProfile?.target_job_role ||
          user?.user_metadata?.target_job_role ||
          prev.targetJobRole,
      }))
    }
  }

  // Load real resume & extracted skill data for user overview
  const loadUserResumes = useCallback(async () => {
    const uid = user?.id
    if (!uid) return

    const token = session?.access_token || `demo-token-${uid}`
    const isLiveSupabaseUser = isConfigured && !uid.startsWith('demo-')

    try {
      const res = await fetch(`${API_BASE_URL}/resumes`, {
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
      })
      if (res.ok) {
        const list = await res.json()
        if (Array.isArray(list)) {
          setUserResumes(list)
          return
        }
      }
    } catch {}

    if (isLiveSupabaseUser) {
      try {
        const { data } = await supabase
          .from('resumes')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
        if (Array.isArray(data)) {
          setUserResumes(data)
          return
        }
      } catch {}
    }

    try {
      const cached = JSON.parse(localStorage.getItem(`careerpilot_resumes_${uid}`) || '[]')
      if (Array.isArray(cached)) setUserResumes(cached)
    } catch {}
  }, [isConfigured, session?.access_token, user?.id])

  useEffect(() => {
    let ignore = false
    async function init() {
      if (!ignore) {
        await loadUserResumes()
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [loadUserResumes])

  const extractedSkillSummary = useMemo(() => {
    const techSet = new Set()
    const softSet = new Set()
    for (const r of userResumes) {
      for (const s of r?.parsed_data?.technical_skills || []) techSet.add(s)
      for (const s of r?.parsed_data?.soft_skills || []) softSet.add(s)
    }
    return {
      technical: Array.from(techSet),
      soft: Array.from(softSet),
    }
  }, [userResumes])

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSaving(true)

    try {
      const { error } = await updateProfile({
        full_name: formData.fullName,
        college: formData.college,
        degree: formData.degree,
        branch: formData.branch,
        graduation_year: formData.graduationYear,
        target_job_role: formData.targetJobRole,
      })

      if (error) {
        setErrorMsg(error.message || 'Failed to update profile.')
      } else {
        toast?.success?.('Profile updated successfully!')
      }
    } catch {
      setErrorMsg('Network error updating profile.')
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (passwordState.newPassword !== passwordState.confirmPassword) {
      setPasswordState((prev) => ({ ...prev, status: 'Passwords do not match.' }))
      return
    }
    if (passwordState.newPassword.length < 8) {
      setPasswordState((prev) => ({
        ...prev,
        status: 'Password must be at least 8 characters.',
      }))
      return
    }

    const { error } = await updatePassword(passwordState.newPassword)
    if (error) {
      setPasswordState((prev) => ({ ...prev, status: error.message }))
    } else {
      setPasswordState({ newPassword: '', confirmPassword: '', status: 'SUCCESS' })
      toast?.success?.('Password updated!')
    }
  }

  const handleSavePreferences = () => {
    try {
      localStorage.setItem('careerpilot_notification_prefs', JSON.stringify(notifications))
      toast?.success?.('Notification preferences saved locally.')
    } catch {}
  }

  const initials =
    (formData.fullName || 'Student')
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST'

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <SectionHeader
        badge={isConfigured && !user?.id?.startsWith('demo-') ? 'Supabase Auth' : 'Demo Session'}
        title="Profile & Account Settings"
        subtitle="Manage your academic profile, target career tracks, extracted CV skills, and account security."
        icon={User}
      />

      <div className="saas-card p-4 flex items-start gap-3">
        <Sparkles className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
        <div className="text-xs text-ink-secondary leading-relaxed">
          <strong className="text-ink-primary">Supabase Row-Level Security:</strong> Account updates
          sync to <code>public.profiles</code> when authenticated via Supabase Auth. Demo sessions
          persist locally in browser storage.
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="saas-card border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Sidebar Card */}
        <div className="space-y-5">
          <div className="saas-card p-6 text-center">
            <div className="w-20 h-20 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 flex items-center justify-center text-xl font-bold shadow-lg shadow-brand-500/20">
              {initials}
            </div>

            <h2 className="text-base font-semibold text-ink-primary">
              {formData.fullName || 'Student'}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              {user?.email || 'No email connected'}
            </p>

            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>{user?.id?.startsWith('demo-') ? 'Demo Account' : 'Authenticated Account'}</span>
            </div>

            <div className="mt-5 pt-5 border-t border-border text-left space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5 text-ink-secondary">
                <GraduationCap className="w-4 h-4 text-brand-400 shrink-0" />
                <span className="truncate">{formData.college || 'College not specified'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-ink-secondary">
                <Building className="w-4 h-4 text-brand-400 shrink-0" />
                <span className="truncate">
                  {formData.degree || 'Degree not set'}
                  {formData.branch ? ` • ${formData.branch}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-ink-secondary">
                <Calendar className="w-4 h-4 text-brand-400 shrink-0" />
                <span>Class of {formData.graduationYear || '--'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-ink-secondary">
                <Target className="w-4 h-4 text-brand-400 shrink-0" />
                <span className="truncate">
                  {activeProfile?.target_job_role || formData.targetJobRole || 'Role not set'}
                </span>
              </div>
            </div>
          </div>

          <div className="saas-card p-2.5 space-y-1">
            {[
              { id: 'personal', label: 'Academic & Personal Info', icon: User },
              { id: 'target_profiles', label: 'Target Job Profiles', icon: Target },
              { id: 'skills_resumes', label: 'Skills & Resume Summary', icon: FileText },
              { id: 'notifications', label: 'Workspace Preferences', icon: Bell },
              { id: 'security', label: 'Security & Password', icon: Lock },
            ].map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-brand-500/15 text-brand-400 border-l-4 border-brand-500'
                      : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-2">
          <div className="saas-card p-6 sm:p-7">
            {activeTab === 'personal' && (
              <form onSubmit={handleProfileSave} className="space-y-4">
                <h3 className="text-sm font-semibold text-ink-primary mb-2">
                  Academic &amp; Profile Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                      Email Address (Auth Managed)
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user?.email || ''}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs bg-surface text-ink-muted cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                      College or University
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.college}
                      onChange={(e) => setFormData({ ...formData, college: e.target.value })}
                      placeholder="University name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                      Graduation Year
                    </label>
                    <select
                      value={formData.graduationYear}
                      onChange={(e) => setFormData({ ...formData, graduationYear: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                    >
                      <option value="2024">2024</option>
                      <option value="2025">2025</option>
                      <option value="2026">2026</option>
                      <option value="2027">2027</option>
                      <option value="2028">2028</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                      Degree
                    </label>
                    <input
                      type="text"
                      value={formData.degree}
                      onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                      placeholder="e.g. B.Tech / B.E. / MCA"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                      Branch / Specialization
                    </label>
                    <input
                      type="text"
                      value={formData.branch}
                      onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                      placeholder="e.g. Computer Science"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                    Default Target Job Role
                  </label>
                  <input
                    type="text"
                    value={formData.targetJobRole}
                    onChange={(e) => setFormData({ ...formData, targetJobRole: e.target.value })}
                    placeholder="e.g. Full Stack Developer"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                  />
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-semibold rounded-xl text-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'target_profiles' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
                      <Target className="w-4 h-4 text-brand-400" />
                      <span>Target Career Profiles</span>
                    </h3>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      Track separate career roles under your account without overwriting earlier
                      targets.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Target Profile</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {targetProfiles.map((tp) => {
                    const isActive = tp.id === activeProfile?.id
                    return (
                      <div
                        key={tp.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                          isActive
                            ? 'bg-brand-500/10 border-brand-500/50'
                            : 'bg-surface-inset border-border hover:border-border-strong'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted block">
                                Profile Name
                              </span>
                              <h4 className="text-sm font-semibold text-ink-primary">
                                {tp.profile_name}
                              </h4>
                            </div>

                            {isActive ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-brand-500 text-white text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 shrink-0">
                                <Check className="w-3 h-3" /> Active
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await switchActiveProfile(tp.id)
                                  toast?.success?.(`Switched active profile to ${tp.target_job_role}`)
                                }}
                                className="px-2.5 py-1 border border-border-strong bg-surface hover:bg-surface-elevated text-ink-primary rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Set Active
                              </button>
                            )}
                          </div>

                          <div className="p-3 bg-surface rounded-lg border border-border">
                            <span className="text-[10px] text-ink-muted font-semibold uppercase tracking-wider block mb-0.5">
                              Target Job Benchmark
                            </span>
                            <span className="text-xs font-semibold text-brand-400 flex items-center gap-1.5">
                              <Target className="w-3.5 h-3.5" />
                              <span>{tp.target_job_role}</span>
                            </span>
                          </div>
                        </div>

                        <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-[11px] text-ink-muted">
                          <span>1 Target Role</span>
                          {targetProfiles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setDeleteProfileTarget(tp)}
                              aria-label={`Delete profile ${tp.profile_name}`}
                              className="text-ink-muted hover:text-rose-400 p-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {activeTab === 'skills_resumes' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Skills &amp; Stored Resumes
                    </h3>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      Aggregated directly from your parsed resume documents.
                    </p>
                  </div>
                  <Link
                    to="/dashboard/upload-resume"
                    className="text-xs font-semibold text-brand-400 hover:underline"
                  >
                    Manage Resumes →
                  </Link>
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                      Extracted Technical Skills ({extractedSkillSummary.technical.length})
                    </h4>
                    {extractedSkillSummary.technical.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {extractedSkillSummary.technical.map((skill) => (
                          <span
                            key={skill}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-brand-500/10 border border-brand-500/25 text-brand-300"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-muted italic">
                        No extracted technical skills yet. Upload and parse a resume to populate
                        this list.
                      </p>
                    )}
                  </div>

                  {extractedSkillSummary.soft.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                        Extracted Soft Skills ({extractedSkillSummary.soft.length})
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {extractedSkillSummary.soft.map((skill) => (
                          <span
                            key={skill}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-inset border border-border text-ink-secondary"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                      Uploaded Resumes ({userResumes.length})
                    </h4>
                    {userResumes.length > 0 ? (
                      <div className="space-y-2">
                        {userResumes.map((r) => (
                          <div
                            key={r.id}
                            className="p-3 rounded-xl bg-surface-inset border border-border flex items-center justify-between text-xs"
                          >
                            <span className="font-semibold text-ink-primary truncate pr-3">
                              {r.file_name}
                            </span>
                            <span className="text-ink-muted font-mono shrink-0">
                              {r.created_at
                                ? new Date(r.created_at).toLocaleDateString()
                                : 'Recent'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-muted italic">No resumes stored yet.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-ink-primary mb-2">
                  Workspace Preferences
                </h3>

                <div className="space-y-3">
                  {[
                    {
                      key: 'emailAlerts',
                      title: 'Role Benchmark Updates',
                      desc: 'Highlight changes when benchmark requirements are refreshed.',
                    },
                    {
                      key: 'interviewReminders',
                      title: 'Mock Interview Cadence Prompts',
                      desc: 'Remind me on the dashboard to review completed interviews.',
                    },
                    {
                      key: 'weeklyProgress',
                      title: 'Roadmap Milestone Reminders',
                      desc: 'Surface pending roadmap milestones in your workspace summary.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="p-3.5 rounded-xl border border-border bg-surface-inset flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div>
                        <h4 className="text-xs font-semibold text-ink-primary">{item.title}</h4>
                        <p className="text-[11px] text-ink-secondary mt-0.5">{item.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifications[item.key]}
                        onChange={(e) =>
                          setNotifications({ ...notifications, [item.key]: e.target.checked })
                        }
                        className="w-4 h-4 rounded text-brand-500 border-border focus:ring-brand-500/40"
                      />
                    </label>
                  ))}
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSavePreferences}
                    className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-xl text-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Preferences</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-ink-primary">
                  Security &amp; Password Management
                </h3>

                {passwordState.status === 'SUCCESS' && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Password updated in Supabase Auth.</span>
                  </div>
                )}

                {passwordState.status && passwordState.status !== 'SUCCESS' && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 text-rose-300 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                    <span>{passwordState.status}</span>
                  </div>
                )}

                <form
                  onSubmit={handlePasswordChange}
                  className="space-y-4 pb-5 border-b border-border"
                >
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Update Password
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink-muted mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        value={passwordState.newPassword}
                        onChange={(e) =>
                          setPasswordState({ ...passwordState, newPassword: e.target.value })
                        }
                        placeholder="At least 8 characters"
                        className="w-full px-3 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-muted mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        required
                        value={passwordState.confirmPassword}
                        onChange={(e) =>
                          setPasswordState({ ...passwordState, confirmPassword: e.target.value })
                        }
                        placeholder="Repeat new password"
                        className="w-full px-3 py-2.5 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40 bg-surface-inset text-ink-primary"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Save New Password
                  </button>
                </form>

                <div className="text-xs text-ink-secondary space-y-1.5">
                  <p>
                    <strong className="text-ink-primary">User ID:</strong>{' '}
                    <code className="bg-surface-inset px-1.5 py-0.5 rounded text-[11px] border border-border text-brand-400">
                      {user?.id || 'demo-user'}
                    </code>
                  </p>
                  <p>
                    <strong className="text-ink-primary">Session Type:</strong>{' '}
                    {user?.id?.startsWith('demo-')
                      ? 'Local Demo Session'
                      : 'Supabase JWT Session'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <CreateProfileModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />

      <ConfirmDialog
        isOpen={Boolean(deleteProfileTarget)}
        onClose={() => setDeleteProfileTarget(null)}
        onConfirm={async () => {
          if (!deleteProfileTarget) return
          await deleteTargetProfile(deleteProfileTarget.id)
          toast?.success?.(`Removed profile "${deleteProfileTarget.profile_name}"`)
          setDeleteProfileTarget(null)
        }}
        title="Delete Target Profile"
        description={`Delete "${deleteProfileTarget?.profile_name || 'this profile'}" (${deleteProfileTarget?.target_job_role || ''})?`}
        confirmLabel="Delete Profile"
        variant="danger"
      />
    </div>
  )
}
