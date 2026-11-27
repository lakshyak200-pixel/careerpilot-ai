import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Code,
  ExternalLink,
  Map,
  PlayCircle,
  RefreshCw,
  Target,
  TrendingUp,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'
import { LoadingSkeleton } from '../components/common/LoadingSkeleton'
import { useToast } from '../components/ui/ToastProvider'

const FASTAPI_BASE_URL = API_BASE_URL

export default function RoadmapPage() {
  const { user, session, activeProfile, profile } = useAuth()
  const { toast } = useToast()

  const activeTargetRole =
    activeProfile?.target_job_role || profile?.target_job_role || 'Full Stack Developer'

  const [durationWeeks, setDurationWeeks] = useState(8)
  const [targetRole, setTargetRole] = useState(activeTargetRole)
  const [isLoading, setIsLoading] = useState(true)
  const [isOfflineTemplate, setIsOfflineTemplate] = useState(false)

  const [roadmap, setRoadmap] = useState(null)
  const [expandedWeek, setExpandedWeek] = useState(1)

  // CV Re-upload & Score Comparison Modal
  const [showCompareModal, setShowCompareModal] = useState(false)
  const [revisedResumeText, setRevisedResumeText] = useState('')
  const [isComparing, setIsComparing] = useState(false)
  const [compareError, setCompareError] = useState('')
  const [comparisonResult, setComparisonResult] = useState(null)
  const [userResumes, setUserResumes] = useState([])
  const [selectedResumeId, setSelectedResumeId] = useState('')

  const getAuthToken = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session?.access_token) return data.session.access_token
      } catch {}
    }
    return session?.access_token || `demo-token-${user?.id || 'guest'}`
  }, [session?.access_token, user?.id])

  const syncLocalDashboard = useCallback((data) => {
    try {
      localStorage.setItem(
        'careerpilot_roadmap_progress',
        JSON.stringify({
          completion_percentage: data.overall_completion_percentage || 0,
          overall_completion_percentage: data.overall_completion_percentage || 0,
          completed_skills: data.completed_skills_count || 0,
          total_skills: data.total_skills_count || 0,
          job_role: data.job_role,
          weekly_milestones: data.weekly_milestones || [],
          updated_at: new Date().toISOString(),
        })
      )
      window.dispatchEvent(new Event('careerpilot_roadmap_updated'))
    } catch {}
  }, [])

  const loadRoadmapAndResumes = useCallback(
    async (duration, roleOverride) => {
      const roleToUse = roleOverride || activeTargetRole
      const token = await getAuthToken()
      const uid = user?.id || 'guest'

      // Load resumes in parallel context
      try {
        const resRes = await fetch(`${FASTAPI_BASE_URL}/resumes`, {
          headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
        })
        if (resRes.ok) {
          const data = await resRes.json()
          setUserResumes(data || [])
          if (data?.length > 0) {
            setSelectedResumeId((prev) => prev || data[0].id)
          }
        }
      } catch {}

      try {
        const res = await fetch(`${FASTAPI_BASE_URL}/roadmaps/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-user-id': uid,
          },
          body: JSON.stringify({
            job_role: roleToUse,
            duration_weeks: duration,
          }),
        })

        if (res.ok) {
          const data = await res.json()
          setRoadmap(data)
          setTargetRole(data.job_role || roleToUse)
          setIsOfflineTemplate(false)
          syncLocalDashboard(data)
          setIsLoading(false)
          return
        }
      } catch (err) {
        console.warn('FastAPI roadmap unreachable, using starter template:', err)
      }

      // Check existing saved progress for matching role before creating a 0% starter template
      let starter = null
      try {
        const saved = JSON.parse(localStorage.getItem('careerpilot_roadmap_progress') || 'null')
        if (
          saved?.job_role?.toLowerCase() === roleToUse.toLowerCase() &&
          Array.isArray(saved.weekly_milestones) &&
          saved.weekly_milestones.length === duration
        ) {
          starter = {
            id: `roadmap-cached-${duration}`,
            job_role: saved.job_role,
            duration_weeks: duration,
            overall_completion_percentage: saved.overall_completion_percentage || 0,
            total_skills_count: saved.total_skills || saved.weekly_milestones.length,
            completed_skills_count: saved.completed_skills || 0,
            weekly_milestones: saved.weekly_milestones,
          }
        }
      } catch {}

      if (!starter) {
        starter = buildStarterRoadmap(roleToUse, duration)
      }

      setRoadmap(starter)
      setTargetRole(roleToUse)
      setIsOfflineTemplate(true)
      syncLocalDashboard(starter)
      setIsLoading(false)
    },
    [activeTargetRole, getAuthToken, syncLocalDashboard, user?.id]
  )

  useEffect(() => {
    let ignore = false
    async function init() {
      if (!ignore) {
        await loadRoadmapAndResumes(durationWeeks, activeTargetRole)
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [user?.id, activeTargetRole, durationWeeks, loadRoadmapAndResumes])

  useEffect(() => {
    const handleProfileSwitch = (e) => {
      const nextRole = e?.detail?.target_job_role
      if (nextRole) {
        setIsLoading(true)
        setTargetRole(nextRole)
        loadRoadmapAndResumes(durationWeeks, nextRole)
      }
    }
    window.addEventListener('careerpilot_profile_switched', handleProfileSwitch)
    return () => window.removeEventListener('careerpilot_profile_switched', handleProfileSwitch)
  }, [durationWeeks, loadRoadmapAndResumes])

  useEffect(() => {
    if (!showCompareModal) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isComparing) {
        setShowCompareModal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showCompareModal, isComparing])

  const handleDurationChange = (weeks) => {
    if (weeks === durationWeeks) return
    setIsLoading(true)
    setDurationWeeks(weeks)
  }

  const handleToggleStatus = async (skillCanonical, statusValue, explicitNext = null) => {
    if (!roadmap) return

    const nextStatus =
      explicitNext ||
      (statusValue === 'not_started'
        ? 'in_progress'
        : statusValue === 'in_progress'
        ? 'completed'
        : 'not_started')

    const updatedMilestones = roadmap.weekly_milestones.map((w) => {
      const updatedSkills = (w.skills || []).map((s) =>
        s.canonical === skillCanonical ? { ...s, status: nextStatus } : s
      )
      const completed = updatedSkills.filter((s) => s.status === 'completed').length
      return {
        ...w,
        skills: updatedSkills,
        completion_percentage:
          updatedSkills.length > 0 ? Math.round((completed / updatedSkills.length) * 100) : 0,
      }
    })

    const allSkills = updatedMilestones.flatMap((w) => w.skills || [])
    const totalCompleted = allSkills.filter((s) => s.status === 'completed').length
    const overallPct = allSkills.length > 0 ? Math.round((totalCompleted / allSkills.length) * 100) : 0

    const updatedRoadmap = {
      ...roadmap,
      overall_completion_percentage: overallPct,
      completed_skills_count: totalCompleted,
      weekly_milestones: updatedMilestones,
    }

    setRoadmap(updatedRoadmap)
    syncLocalDashboard(updatedRoadmap)

    const token = await getAuthToken()
    const uid = user?.id || 'guest'
    try {
      await fetch(`${FASTAPI_BASE_URL}/roadmaps/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid,
        },
        body: JSON.stringify({
          roadmap_id: roadmap.id,
          skill_canonical: skillCanonical,
          new_status: nextStatus,
        }),
      })
    } catch {}
  }

  const handleCompareCV = async () => {
    setIsComparing(true)
    setCompareError('')
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/roadmaps/compare-cv`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid,
        },
        body: JSON.stringify({
          roadmap_id: roadmap?.id,
          resume_id: selectedResumeId || null,
          resume_text: revisedResumeText || null,
          job_role: targetRole,
        }),
      })

      if (res.ok) {
        const comp = await res.json()
        setComparisonResult(comp)
        if (comp.updated_roadmap) {
          setRoadmap(comp.updated_roadmap)
          syncLocalDashboard(comp.updated_roadmap)
        }
        toast?.success?.('CV comparison completed!')
        setIsComparing(false)
        return
      } else {
        const errData = await res.json().catch(() => ({}))
        setCompareError(errData.detail || 'Backend CV comparison returned an error.')
      }
    } catch {
      setCompareError(
        `Could not reach ${FASTAPI_BASE_URL}/roadmaps/compare-cv. Ensure the FastAPI backend is running to compute genuine score differences.`
      )
    }

    setIsComparing(false)
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      <SectionHeader
        badge="Milestone Planner"
        title="Personalized Learning Roadmap"
        subtitle="Structured weekly milestones synchronized to your active target profile and roadmap progress."
        icon={Map}
        action={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsLoading(true)
                loadRoadmapAndResumes(durationWeeks, targetRole)
              }}
              disabled={isLoading}
              className="px-3.5 py-2 border border-border-strong bg-surface hover:bg-surface-elevated text-ink-primary text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Regenerate</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCompareError('')
                setShowCompareModal(true)
              }}
              className="cosmic-btn-primary px-4 py-2 text-sm cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Compare Updated CV</span>
            </button>
          </div>
        }
      />

      {isOfflineTemplate && (
        <div className="cosmic-panel-quiet border-[var(--border-subtle)] bg-[var(--ui-surface)]/90 p-3.5 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
          <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
          <span>
            FastAPI roadmap generator is currently unreachable — displaying a local starter
            template initialized from your saved progress. Milestone toggles are saved locally until
            the backend is back online.
          </span>
        </div>
      )}

      {/* Role & Duration Controls */}
      <div className="saas-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-500/12 border border-brand-500/25 text-[var(--cp-cyan-bright)] flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[14px] font-semibold tracking-normal text-ink-muted block">
              Active Target Role
            </span>
            <h2 className="type-card-title text-[var(--text-primary)]">{targetRole}</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-ink-muted mr-1">Plan Duration:</span>
          {[4, 8, 12].map((weeks) => (
            <button
              key={weeks}
              type="button"
              onClick={() => handleDurationChange(weeks)}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                durationWeeks === weeks
                  ? 'bg-[var(--ui-surface-raised)] text-[var(--accent-primary)] border border-[var(--accent-primary)]'
                  : 'bg-[var(--ui-bg)] border border-[var(--border-subtle)] text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {weeks} Weeks
            </button>
          ))}
        </div>
      </div>

      {/* Progress Summary */}
      <div className="saas-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="type-card-title text-[var(--text-primary)]">Roadmap Completion Progress</h3>
            <p className="text-[15px] text-[var(--text-secondary)]">
              {roadmap?.completed_skills_count || 0} of {roadmap?.total_skills_count || 0} skills
              marked completed across {durationWeeks} weeks
            </p>
          </div>
          <span className="font-heading text-2xl font-bold text-[var(--cp-cyan-bright)] tabular-nums">
            {roadmap?.overall_completion_percentage || 0}%
          </span>
        </div>

        <div className="w-full h-2.5 bg-surface-inset rounded-full overflow-hidden border border-border">
          <div
            className="h-full bg-gradient-to-r from-brand-500 to-emerald-500 rounded-full transition-all duration-700"
            style={{ width: `${roadmap?.overall_completion_percentage || 0}%` }}
          />
        </div>
      </div>

      {/* Timeline */}
      {isLoading ? (
        <LoadingSkeleton count={4} className="h-24" />
      ) : (
        <div className="relative space-y-4">
          {roadmap?.weekly_milestones?.map((milestone) => {
            const isComplete = milestone.completion_percentage === 100
            const isCurrent = !isComplete && milestone.completion_percentage > 0
            return (
              <div key={milestone.week_number} className="saas-card overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedWeek((prev) =>
                      prev === milestone.week_number ? null : milestone.week_number
                    )
                  }
                  className="w-full p-5 flex items-center justify-between text-left hover:bg-surface-elevated/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                        isComplete
                          ? 'bg-emerald-500 text-slate-950'
                          : isCurrent
                          ? 'bg-brand-500 text-white'
                          : 'bg-surface-inset border border-border text-ink-muted'
                      }`}
                    >
                      W{milestone.week_number}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="type-card-title text-[var(--text-primary)]">
                          {milestone.title}
                        </h3>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                            isComplete
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : isCurrent
                              ? 'bg-brand-500/15 text-[var(--cp-cyan-bright)] border-brand-500/30'
                              : 'bg-surface-inset text-ink-muted border-border'
                          }`}
                        >
                          {isComplete
                            ? 'Completed'
                            : isCurrent
                            ? `${milestone.completion_percentage}% In Progress`
                            : 'Upcoming'}
                        </span>
                      </div>
                      <p className="text-[15px] text-[var(--text-secondary)] mt-0.5">{milestone.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-ink-muted hidden sm:inline">
                      {milestone.skills?.length || 0} skills
                    </span>
                    {expandedWeek === milestone.week_number ? (
                      <ChevronUp className="w-5 h-5 text-ink-muted" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-ink-muted" />
                    )}
                  </div>
                </button>

                {expandedWeek === milestone.week_number && (
                  <div className="p-5 pt-0 border-t border-border space-y-4 bg-surface-muted/40">
                    <div className="grid grid-cols-1 gap-3 pt-4">
                      {milestone.skills?.map((skill, sIdx) => (
                        <div
                          key={`${skill.canonical}-${sIdx}`}
                          className="bg-surface p-4 rounded-xl border border-border space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(skill.canonical, skill.status)}
                                title="Cycle milestone status"
                                aria-label={`Toggle completion status for ${skill.skill_name}`}
                                className="shrink-0 mt-0.5 cursor-pointer"
                              >
                                {skill.status === 'completed' ? (
                                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                                ) : skill.status === 'in_progress' ? (
                                  <PlayCircle className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
                                ) : (
                                  <Circle className="w-5 h-5 text-ink-muted hover:text-ink-primary" />
                                )}
                              </button>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-xs font-semibold text-ink-primary">
                                    {skill.skill_name}
                                  </h4>
                                  <span
                                    className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                                      skill.priority === 'High'
                                        ? 'bg-rose-500/10 text-rose-300 border-rose-500/25'
                                        : 'bg-brand-500/10 text-brand-300 border-brand-500/25'
                                    }`}
                                  >
                                    {skill.priority} Priority
                                  </span>
                                </div>
                                <p className="text-[15px] text-[var(--text-secondary)] mt-0.5">
                                  {skill.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[14px] text-[var(--text-muted)] font-mono flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                                {skill.estimated_hours}
                              </span>
                              <select
                                value={skill.status}
                                onChange={(e) =>
                                  handleToggleStatus(skill.canonical, skill.status, e.target.value)
                                }
                                aria-label={`Status for ${skill.skill_name}`}
                                className={`text-xs font-semibold rounded-lg px-2.5 py-1.5 border focus:outline-none cursor-pointer ${
                                  skill.status === 'completed'
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                    : skill.status === 'in_progress'
                                    ? 'bg-brand-500/15 text-brand-300 border-brand-500/30'
                                    : 'bg-surface-inset text-ink-secondary border-border'
                                }`}
                              >
                                <option value="not_started">Upcoming</option>
                                <option value="in_progress">In Progress</option>
                                <option value="completed">Completed</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-surface-inset p-3 rounded-lg border border-border">
                            <div>
                              <strong className="text-ink-primary block mb-0.5">
                                Relevance to {targetRole}:
                              </strong>
                              <p className="text-ink-secondary leading-relaxed">
                                {skill.why_important}
                              </p>
                            </div>
                            <div>
                              <strong className="text-ink-primary block mb-0.5">
                                Prerequisites:
                              </strong>
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {skill.prerequisites?.map((prereq, pIdx) => (
                                  <span
                                    key={pIdx}
                                    className="px-2 py-0.5 bg-surface border border-border rounded text-xs text-ink-secondary font-medium"
                                  >
                                    {prereq}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          {skill.resources?.length > 0 && (
                            <div>
                              <span className="text-xs font-semibold text-ink-primary uppercase tracking-wider flex items-center gap-1.5 mb-2">
                                <BookOpen className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                                <span>Official Learning Resources</span>
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {skill.resources.map((res, rIdx) => (
                                  <a
                                    key={rIdx}
                                    href={res.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1.5 bg-surface-inset border border-border hover:border-brand-500/50 rounded-lg text-[15px] font-medium text-[var(--text-primary)] hover:text-[var(--cp-cyan-bright)] flex items-center gap-1.5 transition-colors"
                                  >
                                    <span>{res.title}</span>
                                    <span className="text-[14px] text-[var(--text-muted)] font-mono">
                                      ({res.provider})
                                    </span>
                                    <ExternalLink className="w-3 h-3 text-ink-muted" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div className="p-3 bg-surface-inset border border-border rounded-lg space-y-1">
                              <span className="text-xs font-semibold text-[var(--cp-cyan-bright)] flex items-center gap-1">
                                <Code className="w-3.5 h-3.5" /> Practice Exercises
                              </span>
                              <ul className="text-[15px] text-[var(--text-secondary)] list-disc list-inside space-y-0.5">
                                {skill.practice_exercises?.map((ex, exIdx) => (
                                  <li key={exIdx} className="leading-relaxed">
                                    {ex}
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="p-3 bg-emerald-500/8 border border-emerald-500/25 rounded-lg space-y-1">
                              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                                <TrendingUp className="w-3.5 h-3.5" /> Milestone Mini-Project
                              </span>
                              <p className="text-[15px] text-ink-primary leading-relaxed">
                                {skill.mini_project}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Compare Updated CV Modal */}
      {showCompareModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-cv-title"
          onClick={() => !isComparing && setShowCompareModal(false)}
        >
          <div
            className="saas-card w-full max-w-2xl p-6 sm:p-7 bg-surface border border-border-strong shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
                <h3 id="compare-cv-title" className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
                  Compare Updated CV Against Roadmap
                </h3>
              </div>
              <button
                type="button"
                disabled={isComparing}
                onClick={() => setShowCompareModal(false)}
                aria-label="Close comparison dialog"
                className="text-ink-muted hover:text-ink-primary p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {compareError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{compareError}</span>
              </div>
            )}

            {!comparisonResult ? (
              <div className="space-y-4">
                <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
                  Select an updated resume or paste revised CV text to compare newly added skills
                  via <code>POST /api/roadmaps/compare-cv</code>.
                </p>

                {userResumes.length > 0 && (
                  <div>
                    <label className="block text-[15px] font-medium text-ink-muted uppercase mb-1.5">
                      Select Uploaded Resume
                    </label>
                    <select
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      className="w-full text-xs bg-surface-inset border border-border rounded-xl p-2.5 font-medium text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                    >
                      {userResumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.file_name} (
                          {new Date(r.uploaded_at || r.created_at).toLocaleDateString()})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[15px] font-medium text-ink-muted uppercase mb-1.5">
                    Or Paste Revised CV Text
                  </label>
                  <textarea
                    rows={4}
                    value={revisedResumeText}
                    onChange={(e) => setRevisedResumeText(e.target.value)}
                    placeholder="Paste updated projects, technologies, and measurable achievements..."
                    className="w-full text-xs bg-surface-inset border border-border rounded-xl p-3 font-mono text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-border">
                  <button
                    type="button"
                    disabled={isComparing}
                    onClick={() => setShowCompareModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink-primary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCompareCV}
                    disabled={isComparing || (!selectedResumeId && !revisedResumeText.trim())}
                    className="cosmic-btn-primary px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
                  >
                    {isComparing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Comparing...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>Compare &amp; Update Progress</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-4 bg-surface-inset border border-border rounded-xl">
                    <span className="text-[14px] text-[var(--text-muted)] block uppercase font-semibold">
                      Previous Score
                    </span>
                    <span className="font-heading text-2xl font-bold text-[var(--cp-text-secondary)] tabular-nums">
                      {comparisonResult.previous_match_score}%
                    </span>
                  </div>
                  <div className="p-4 bg-brand-500/10 border border-brand-500/30 rounded-xl">
                    <span className="text-xs text-[var(--cp-cyan-bright)] block uppercase font-semibold">
                      New Score
                    </span>
                    <span className="font-heading text-2xl font-bold text-[var(--cp-cyan-bright)] tabular-nums">
                      {comparisonResult.new_match_score}%
                    </span>
                  </div>
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                    <span className="text-xs text-emerald-400 block uppercase font-semibold">
                      Change
                    </span>
                    <span className="font-heading text-2xl font-bold text-emerald-400 tabular-nums">
                      {comparisonResult.score_difference >= 0
                        ? `+${comparisonResult.score_difference}%`
                        : `${comparisonResult.score_difference}%`}
                    </span>
                  </div>
                </div>

                {comparisonResult.summary_feedback && (
                  <p className="text-[15px] text-ink-primary leading-relaxed bg-surface-inset p-3.5 rounded-xl border border-border">
                    {comparisonResult.summary_feedback}
                  </p>
                )}

                {comparisonResult.closed_skill_gaps?.length > 0 && (
                  <div>
                    <span className="text-xs font-semibold text-emerald-400 uppercase flex items-center gap-1 mb-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Newly Closed Skill Gaps
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {comparisonResult.closed_skill_gaps.map((skill, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 rounded-lg text-xs font-semibold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCompareModal(false)
                      setComparisonResult(null)
                    }}
                    className="cosmic-btn-primary px-5 py-2.5 text-sm cursor-pointer"
                  >
                    Return to Roadmap
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function buildStarterRoadmap(jobRole, duration) {
  const skillsPool = [
    {
      name: 'TypeScript',
      hours: '16 hours',
      priority: 'High',
      doc: 'https://www.typescriptlang.org/docs/',
    },
    { name: 'Docker', hours: '14 hours', priority: 'High', doc: 'https://docs.docker.com/' },
    {
      name: 'PostgreSQL',
      hours: '18 hours',
      priority: 'High',
      doc: 'https://www.postgresql.org/docs/',
    },
    { name: 'FastAPI', hours: '12 hours', priority: 'High', doc: 'https://fastapi.tiangolo.com/' },
    { name: 'Redis', hours: '10 hours', priority: 'Medium', doc: 'https://redis.io/docs/' },
    {
      name: 'Unit Testing',
      hours: '12 hours',
      priority: 'Medium',
      doc: 'https://docs.pytest.org/',
    },
    {
      name: 'CI/CD Pipelines',
      hours: '10 hours',
      priority: 'Medium',
      doc: 'https://docs.github.com/en/actions',
    },
    { name: 'System Architecture', hours: '20 hours', priority: 'High', doc: 'https://devdocs.io/' },
  ]

  const weeks = []
  for (let w = 1; w <= duration; w++) {
    const s = skillsPool[(w - 1) % skillsPool.length]
    weeks.push({
      week_number: w,
      title: `Week ${w}: ${s.name} Foundations & Practice`,
      description: `Core concepts, official docs, and hands-on milestone exercises for ${s.name}.`,
      completion_percentage: 0,
      status: 'not_started',
      skills: [
        {
          skill_name: s.name,
          canonical: `${s.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-w${w}`,
          description: `Applied proficiency in ${s.name} for ${jobRole} roles.`,
          why_important: `Common requirement in modern ${jobRole} workflows.`,
          priority: s.priority,
          prerequisites: ['Programming Fundamentals', 'Git'],
          estimated_hours: s.hours,
          resources: [
            {
              title: `${s.name} Official Docs`,
              url: s.doc,
              type: 'Documentation',
              provider: 'Official',
            },
          ],
          practice_exercises: [
            `Build a minimal working exercise using ${s.name}.`,
            `Write automated unit checks covering ${s.name} edge cases.`,
          ],
          mini_project: `Integrate ${s.name} cleanly into a focused portfolio module.`,
          status: 'not_started',
        },
      ],
    })
  }

  const allSkills = weeks.flatMap((w) => w.skills)
  return {
    id: `roadmap-starter-${Date.now()}`,
    job_role: jobRole,
    duration_weeks: duration,
    overall_completion_percentage: 0,
    total_skills_count: allSkills.length,
    completed_skills_count: 0,
    weekly_milestones: weeks,
  }
}
