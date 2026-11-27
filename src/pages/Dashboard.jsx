import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Download,
  FileSearch,
  FileText,
  Map,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Target,
  Terminal,
  Trash2,
  TrendingUp,
  Upload,
  XCircle,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import StatsCard from '../components/common/StatsCard'
import ProgressBar from '../components/common/ProgressBar'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'
import { LoadingSkeleton } from '../components/common/LoadingSkeleton'

const RESUMES_API_URL = `${API_BASE_URL}/resumes`

function formatDifficulty(level) {
  if (!level) return 'Entry Level'
  return level
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
}

export default function Dashboard() {
  const { user, profile, session, activeProfile, setNeedsOnboarding } = useAuth()
  const { toast } = useToast()

  const [resumes, setResumes] = useState([])
  const [analyses, setAnalyses] = useState([])
  const [interviews, setInterviews] = useState([])
  const [roadmaps, setRoadmaps] = useState([])
  const [recommendedRoles, setRecommendedRoles] = useState([])
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchDashboardData = useCallback(async () => {
    if (!user?.id) {
      setLoading(false)
      return
    }

    setErrorMsg('')
    try {
      let combinedResumes = []
      let loadedAnalyses = []
      let loadedInterviews = []
      let loadedRoadmaps = []
      const token = session?.access_token || `demo-token-${user.id}`
      const isLiveSupabaseUser = isSupabaseConfigured() && !user.id.startsWith('demo-')

      // 1a. Resumes from FastAPI
      try {
        const res = await fetch(RESUMES_API_URL, {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-user-id': user.id,
            'x-user-email': user.email || '',
            'x-user-name': user.user_metadata?.full_name || '',
          },
        })
        if (res.ok) {
          const apiResumes = await res.json()
          if (Array.isArray(apiResumes)) {
            combinedResumes = [...apiResumes]
          }
        }
      } catch {
        // FastAPI offline fallback
      }

      // 1b. Resumes from Supabase PostgreSQL
      if (isLiveSupabaseUser) {
        try {
          const { data: resumesData, error: resumesErr } = await supabase
            .from('resumes')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })

          if (!resumesErr && Array.isArray(resumesData)) {
            for (const r of resumesData) {
              if (!combinedResumes.some((c) => c.id === r.id)) {
                combinedResumes.push(r)
              }
            }
          }
        } catch (dbErr) {
          console.warn('Supabase resumes fetch note:', dbErr)
        }
      }

      // 1c. Merge from local cache
      try {
        const cached = localStorage.getItem(`careerpilot_resumes_${user.id}`)
        if (cached) {
          const parsedCache = JSON.parse(cached)
          if (Array.isArray(parsedCache)) {
            for (const r of parsedCache) {
              if (!combinedResumes.some((c) => c.id === r.id)) {
                combinedResumes.push(r)
              }
            }
          }
        }
      } catch {}

      setResumes(combinedResumes)

      // 2. Latest resume analyses
      try {
        const resAnalyses = await fetch(`${API_BASE_URL}/resumes/analyses`, {
          headers: { Authorization: `Bearer ${token}`, 'x-user-id': user.id },
        })
        if (resAnalyses.ok) {
          const data = await resAnalyses.json()
          if (Array.isArray(data)) loadedAnalyses = data
        }
      } catch {}

      if (isLiveSupabaseUser && loadedAnalyses.length === 0) {
        try {
          const { data: analysesData } = await supabase
            .from('resume_analyses')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
          if (Array.isArray(analysesData)) loadedAnalyses = analysesData
        } catch {}
      }
      setAnalyses(loadedAnalyses)

      // 3. Interview sessions
      try {
        const resIv = await fetch(`${API_BASE_URL}/interviews`, {
          headers: { Authorization: `Bearer ${token}`, 'x-user-id': user.id },
        })
        if (resIv.ok) {
          const ivs = await resIv.json()
          if (Array.isArray(ivs)) loadedInterviews = ivs
        }
      } catch {}

      if (isLiveSupabaseUser && loadedInterviews.length === 0) {
        try {
          const { data: interviewData } = await supabase
            .from('interview_sessions')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
          if (Array.isArray(interviewData)) loadedInterviews = interviewData
        } catch {}
      }
      setInterviews(loadedInterviews)

      // 4. Roadmap milestones (synced via careerpilot_roadmap_progress & Supabase)
      try {
        const cachedRoadmap = localStorage.getItem('careerpilot_roadmap_progress')
        if (cachedRoadmap) {
          const parsed = JSON.parse(cachedRoadmap)
          if (Array.isArray(parsed?.weekly_milestones) && parsed.weekly_milestones.length > 0) {
            loadedRoadmaps = parsed.weekly_milestones
          }
        }
      } catch {}

      if (isLiveSupabaseUser && loadedRoadmaps.length === 0) {
        try {
          const { data: roadmapData } = await supabase
            .from('learning_roadmaps')
            .select('*')
            .eq('user_id', user.id)
            .order('phase_number', { ascending: true })
          if (Array.isArray(roadmapData)) loadedRoadmaps = roadmapData
        } catch {}
      }
      setRoadmaps(loadedRoadmaps)

      // 5. Real role recommendations from GET /api/job-roles
      try {
        const rolesRes = await fetch(`${API_BASE_URL}/job-roles`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (rolesRes.ok) {
          const rolesData = await rolesRes.json()
          if (Array.isArray(rolesData)) {
            setRecommendedRoles(rolesData.slice(0, 3))
          }
        }
      } catch {}

      // 6. User activity log
      if (isLiveSupabaseUser) {
        try {
          const { data: activityData } = await supabase
            .from('user_activity')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(6)
          if (Array.isArray(activityData)) setActivities(activityData)
        } catch {}
      } else {
        setActivities([])
      }
    } catch (err) {
      console.error('Error fetching dashboard metrics:', err)
      setErrorMsg('Could not synchronize some dashboard metrics.')
    } finally {
      setLoading(false)
    }
  }, [user, session])

  useEffect(() => {
    let ignore = false

    async function runInitial() {
      if (!ignore) {
        await fetchDashboardData()
      }
    }

    runInitial()
    const handleUpdate = () => fetchDashboardData()
    window.addEventListener('careerpilot_resumes_updated', handleUpdate)
    window.addEventListener('careerpilot_roadmap_updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)

    return () => {
      ignore = true
      window.removeEventListener('careerpilot_resumes_updated', handleUpdate)
      window.removeEventListener('careerpilot_roadmap_updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [fetchDashboardData])

  const latestAnalysis = analyses[0] || null
  const previousAnalysis = analyses[1] || null
  const latestResumeScore =
    latestAnalysis?.match_score !== undefined && latestAnalysis?.match_score !== null
      ? latestAnalysis.match_score
      : null
  const scoreDelta =
    latestResumeScore !== null &&
    previousAnalysis?.match_score !== undefined &&
    previousAnalysis?.match_score !== null
      ? latestResumeScore - previousAnalysis.match_score
      : null

  const missingSkillsList = useMemo(() => {
    if (Array.isArray(latestAnalysis?.missing_skills)) {
      return latestAnalysis.missing_skills.slice(0, 6)
    }
    if (Array.isArray(latestAnalysis?.missing_required_skills)) {
      return latestAnalysis.missing_required_skills.slice(0, 6)
    }
    return []
  }, [latestAnalysis])

  const verifiedSkillsCount = useMemo(() => {
    if (latestAnalysis?.matched_skills?.length) {
      return latestAnalysis.matched_skills.length
    }
    return resumes[0]?.parsed_data?.technical_skills?.length || 0
  }, [latestAnalysis, resumes])

  const completedInterviews = useMemo(
    () => interviews.filter((i) => i.status === 'completed' || i.overall_score != null),
    [interviews]
  )
  const scoredInterviews = useMemo(
    () => completedInterviews.filter((i) => i.overall_score != null),
    [completedInterviews]
  )
  const avgInterviewScore = scoredInterviews.length
    ? Math.round(
        scoredInterviews.reduce((acc, curr) => acc + Number(curr.overall_score), 0) /
          scoredInterviews.length
      )
    : null

  const roadmapCompletion = useMemo(() => {
    try {
      const cached = localStorage.getItem('careerpilot_roadmap_progress')
      if (cached) {
        const parsed = JSON.parse(cached)
        const pct = parsed.completion_percentage ?? parsed.overall_completion_percentage
        if (typeof pct === 'number') return pct
      }
    } catch {}
    if (!roadmaps.length) return 0
    const done = roadmaps.filter(
      (m) => m.completion_status === 'completed' || m.status === 'completed'
    ).length
    return Math.round((done / roadmaps.length) * 100)
  }, [roadmaps])

  const scoreTrendData = useMemo(() => {
    if (analyses.length === 0) return []
    return [...analyses].reverse().map((a, idx) => ({
      name: `Scan ${idx + 1}`,
      score: a.match_score,
      date: a.created_at
        ? new Date(a.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : `Scan ${idx + 1}`,
    }))
  }, [analyses])

  const totalScoreGrowth = useMemo(() => {
    if (scoreTrendData.length < 2) return null
    return scoreTrendData[scoreTrendData.length - 1].score - scoreTrendData[0].score
  }, [scoreTrendData])

  const handleDownloadResume = async (resume) => {
    try {
      const token = session?.access_token || `demo-token-${user?.id || 'guest'}`
      try {
        const res = await fetch(`${RESUMES_API_URL}/${resume.id}/signed-url`, {
          headers: { Authorization: `Bearer ${token}`, 'x-user-id': user?.id || '' },
        })
        if (res.ok) {
          const data = await res.json()
          if (data.signed_url) {
            window.open(data.signed_url, '_blank', 'noopener,noreferrer')
            return
          }
        }
      } catch {}

      if (isSupabaseConfigured() && resume.file_path) {
        const { data, error } = await supabase.storage
          .from('resumes')
          .createSignedUrl(resume.file_path, 3600)

        if (!error && data?.signedUrl) {
          window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
          return
        }
      }

      toast?.error?.('Could not generate private signed download URL for this resume.')
    } catch (err) {
      toast?.error?.(`Download failed: ${err.message}`)
    }
  }

  const handleConfirmDeleteResume = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)

    try {
      const token = session?.access_token || `demo-token-${user?.id || 'guest'}`
      try {
        await fetch(`${RESUMES_API_URL}/${deleteTarget.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}`, 'x-user-id': user?.id || '' },
        })
      } catch {}

      if (isSupabaseConfigured() && user?.id && !user.id.startsWith('demo-')) {
        if (deleteTarget.file_path) {
          try {
            await supabase.storage.from('resumes').remove([deleteTarget.file_path])
          } catch {}
        }
        await supabase.from('resumes').delete().eq('id', deleteTarget.id)
      }

      setResumes((prev) => {
        const updated = prev.filter((r) => r.id !== deleteTarget.id)
        if (user?.id) {
          try {
            localStorage.setItem(`careerpilot_resumes_${user.id}`, JSON.stringify(updated))
          } catch {}
        }
        return updated
      })

      toast?.success?.('Resume record deleted successfully.')
    } catch (err) {
      toast?.error?.(`Delete failed: ${err.message}`)
    } finally {
      setIsDeleting(false)
      setDeleteTarget(null)
    }
  }

  const studentName = profile?.full_name || user?.user_metadata?.full_name || 'Student'
  const targetRole = activeProfile?.target_job_role || profile?.target_job_role || ''

  return (
    <div className="space-y-7 max-w-7xl mx-auto pb-16">
      {/* Welcome Hero Card */}
      <div className="saas-card saas-gradient-hero p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/12 blur-3xl" />

        <div className="space-y-2.5 relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            {targetRole ? (
              <span className="saas-badge-brand">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Target Role: {targetRole}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setNeedsOnboarding?.(true)}
                className="saas-badge-brand hover:bg-brand-500/20 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>+ Set Your Target Job Role</span>
              </button>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink-primary">
            Welcome back, <span className="text-brand-400">{studentName}</span>
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
            Track your real ATS alignment, verified skills, learning roadmap progress, and mock
            interview readiness from one synchronized workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative z-10">
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated hover:bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink-primary transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/dashboard/upload-resume"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-brand-500/20 transition-all"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Resume</span>
          </Link>
          <Link
            to="/dashboard/mock-interview"
            className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface-elevated hover:bg-surface px-4 py-2.5 text-xs font-semibold text-ink-primary transition-colors"
          >
            <Terminal className="w-4 h-4 text-brand-400" />
            <span>Start Interview</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="saas-card border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchDashboardData}
            className="rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-3 py-1 font-semibold text-rose-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Quick Action Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            to: '/dashboard/upload-resume',
            icon: Upload,
            label: 'Upload & Parse CV',
            hint: 'PDF / DOCX parser',
          },
          {
            to: '/dashboard/resume-analysis',
            icon: FileSearch,
            label: 'AI Resume Audit',
            hint: 'Model V2 & V4.1',
          },
          {
            to: '/dashboard/skill-gap',
            icon: Target,
            label: 'Skill Gap Matrix',
            hint: 'Required vs preferred',
          },
          {
            to: '/dashboard/roadmap',
            icon: Map,
            label: 'Learning Roadmap',
            hint: 'Weekly milestones',
          },
        ].map((action) => {
          const ActionIcon = action.icon
          return (
            <Link
              key={action.to}
              to={action.to}
              className="saas-card saas-card-interactive p-3.5 flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-400">
                  <ActionIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-primary truncate group-hover:text-brand-400 transition-colors">
                    {action.label}
                  </p>
                  <p className="text-[11px] text-ink-muted truncate">{action.hint}</p>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0 group-hover:text-brand-400 transition-colors" />
            </Link>
          )
        })}
      </div>

      {/* KPI Cards */}
      {loading ? (
        <LoadingSkeleton count={4} className="h-32" />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatsCard
            icon={FileText}
            title="Resume Match Score"
            value={latestResumeScore !== null ? `${latestResumeScore}%` : '--'}
            subtext={
              latestResumeScore !== null ? 'Documented ATS alignment' : 'Run analysis to score'
            }
            trend={
              scoreDelta !== null
                ? `${scoreDelta >= 0 ? '+' : ''}${scoreDelta}% vs prev`
                : latestResumeScore !== null
                ? 'Baseline'
                : 'Pending'
            }
            highlight={latestResumeScore !== null}
          />
          <StatsCard
            icon={CheckCircle}
            title="Verified Skills"
            value={verifiedSkillsCount}
            subtext="Extracted from active CV"
            trend={verifiedSkillsCount > 0 ? 'Extracted' : 'None yet'}
          />
          <StatsCard
            icon={MessageSquare}
            title="Interviews Completed"
            value={completedInterviews.length}
            subtext={
              avgInterviewScore !== null
                ? `Mean score: ${avgInterviewScore}%`
                : 'No scored sessions yet'
            }
            trend={completedInterviews.length > 0 ? 'Recorded' : 'Ready'}
          />
          <StatsCard
            icon={Map}
            title="Roadmap Progress"
            value={`${roadmapCompletion}%`}
            subtext="Synced milestones complete"
            trend={roadmapCompletion > 0 ? 'Active' : 'Not started'}
          />
        </div>
      )}

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Latest Resume Audit Card */}
          <div className="saas-card p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-400">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-ink-primary">Latest Resume Analysis</h2>
                  <p className="text-[11px] text-ink-muted font-mono">
                    Role: {latestAnalysis?.target_role || targetRole || 'Target Role Not Set'}
                  </p>
                </div>
              </div>

              {latestAnalysis && (
                <Link
                  to="/dashboard/resume-analysis"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 hover:text-brand-300"
                >
                  <span>Full Report</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {latestAnalysis ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div className="rounded-xl border border-border bg-surface-inset p-4 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-bold text-brand-400">
                      {latestResumeScore !== null ? `${latestResumeScore}%` : '--'}
                    </span>
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-ink-muted mt-1">
                      Match Score
                    </span>
                    <span className="text-[11px] text-emerald-400 font-semibold mt-1">
                      {latestResumeScore >= 75
                        ? 'Strong Alignment'
                        : latestResumeScore >= 50
                        ? 'Moderate Alignment'
                        : 'Needs Improvement'}
                    </span>
                  </div>

                  <div className="sm:col-span-2 space-y-3">
                    <ProgressBar
                      label="Required Core Skills Match"
                      value={
                        latestAnalysis?.scoring_breakdown?.required_skills_score ??
                        latestAnalysis?.raw_ai_response?.scoring_breakdown?.required_skills_score ??
                        latestAnalysis?.content_score ??
                        latestAnalysis?.match_score ??
                        0
                      }
                      color="bg-emerald-500"
                    />
                    <ProgressBar
                      label="Preferred Skills Match"
                      value={
                        latestAnalysis?.scoring_breakdown?.preferred_skills_score ??
                        latestAnalysis?.raw_ai_response?.scoring_breakdown
                          ?.preferred_skills_score ??
                        latestAnalysis?.keywords_score ??
                        0
                      }
                      color="bg-brand-500"
                    />
                    <p className="text-[11px] text-ink-secondary pt-1">
                      {latestAnalysis?.scoring_breakdown?.formula_explanation ||
                        latestAnalysis?.raw_ai_response?.scoring_breakdown?.formula_explanation ||
                        'Calculated from documented skills matching the selected role catalog.'}
                    </p>
                  </div>
                </div>

                {missingSkillsList.length > 0 && (
                  <div className="pt-3 border-t border-border">
                    <span className="text-xs font-semibold uppercase tracking-wider text-rose-400 flex items-center gap-1.5 mb-2">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Detected Skill Gaps</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {missingSkillsList.map((skill, idx) => {
                        const skillName = typeof skill === 'string' ? skill : skill.name
                        return (
                          <span
                            key={`${skillName}-${idx}`}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-500/10 border border-rose-500/25 text-rose-300"
                          >
                            {skillName}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-border-strong bg-surface-inset/70 p-8 text-center flex flex-col items-center space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-400">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="max-w-md space-y-1">
                  <h3 className="text-sm font-semibold text-ink-primary">
                    {resumes.length > 0
                      ? 'Resume Uploaded — Analysis Pending'
                      : 'No Resume Uploaded Yet'}
                  </h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {resumes.length > 0
                      ? `Run AI Resume Analysis on your uploaded CV against ${targetRole || 'your target role'} to view skill readiness and missing requirements.`
                      : `Upload your PDF or DOCX CV to extract skills and calculate readiness against ${targetRole || 'your target role'}.`}
                  </p>
                </div>
                <Link
                  to={
                    resumes.length > 0 ? '/dashboard/resume-analysis' : '/dashboard/upload-resume'
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition-colors"
                >
                  {resumes.length > 0 ? (
                    <>
                      <FileSearch className="w-4 h-4" />
                      <span>Run Resume Analysis</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Upload Your CV</span>
                    </>
                  )}
                </Link>
              </div>
            )}
          </div>

          {/* Match Score History Chart */}
          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-brand-400" />
                  <span>Resume Match Score History</span>
                </h2>
                <p className="text-[11px] text-ink-secondary">
                  Recorded ATS alignment across completed scans
                </p>
              </div>
              {totalScoreGrowth !== null && (
                <span
                  className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded-lg border ${
                    totalScoreGrowth >= 0
                      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
                      : 'text-amber-400 bg-amber-500/10 border-amber-500/25'
                  }`}
                >
                  {totalScoreGrowth >= 0 ? `+${totalScoreGrowth}%` : `${totalScoreGrowth}%`} change
                </span>
              )}
            </div>

            {scoreTrendData.length > 0 ? (
              <div className="h-56 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={scoreTrendData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="dashboardScoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#f97316"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#dashboardScoreGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-36 rounded-xl border border-dashed border-border-strong bg-surface-inset/50 flex flex-col items-center justify-center text-center p-4">
                <Clock className="w-5 h-5 text-ink-muted mb-1.5" />
                <p className="text-xs text-ink-secondary">No score history recorded yet.</p>
                <p className="text-[11px] text-ink-muted">
                  Completed resume analyses will chart your progress here automatically.
                </p>
              </div>
            )}
          </div>

          {/* Stored Resumes Table */}
          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-brand-400" />
                <h2 className="text-sm font-semibold text-ink-primary">
                  Your Resumes &amp; Storage Records
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-inset border border-border text-ink-muted">
                  {resumes.length}
                </span>
              </div>

              <Link
                to="/dashboard/upload-resume"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 hover:text-brand-300"
              >
                <span>Upload New</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {resumes.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-ink-muted uppercase font-semibold text-[10px]">
                      <th className="py-2.5 px-3">File Name</th>
                      <th className="py-2.5 px-3">Uploaded</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {resumes.map((r) => (
                      <tr key={r.id} className="hover:bg-surface-elevated/60 transition-colors">
                        <td className="py-3 px-3 font-medium text-ink-primary flex items-center gap-2 max-w-[220px]">
                          <FileText className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                          <span className="truncate">{r.file_name}</span>
                        </td>
                        <td className="py-3 px-3 text-ink-muted font-mono">
                          {r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Recent'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            {r.processing_status || 'completed'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDownloadResume(r)}
                            title="Download Resume"
                            aria-label={`Download ${r.file_name}`}
                            className="p-1.5 text-ink-muted hover:text-ink-primary hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            disabled={isDeleting && deleteTarget?.id === r.id}
                            title="Delete Resume"
                            aria-label={`Delete ${r.file_name}`}
                            className="p-1.5 text-ink-muted hover:text-rose-400 hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 bg-surface-inset/50 border border-dashed border-border-strong rounded-xl space-y-2">
                <FileText className="w-6 h-6 text-ink-muted mx-auto" />
                <p className="text-xs text-ink-secondary">No resumes uploaded yet.</p>
                <Link
                  to="/dashboard/upload-resume"
                  className="inline-block text-xs font-semibold text-brand-400 hover:underline"
                >
                  Upload your first resume →
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-4 space-y-6">
          {/* Explore Target Roles */}
          <div className="saas-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-brand-400" />
                <span>Target Role Benchmarks</span>
              </h2>
              <Link
                to="/dashboard/explore-careers"
                className="text-[11px] font-semibold text-brand-400 hover:underline"
              >
                Explore All
              </Link>
            </div>

            {recommendedRoles.length > 0 ? (
              <div className="space-y-2.5">
                {recommendedRoles.map((role) => (
                  <Link
                    key={role.slug}
                    to={`/dashboard/resume-analysis?role=${encodeURIComponent(role.slug)}`}
                    className="rounded-xl border border-border bg-surface-inset/70 hover:border-brand-500/40 p-3 flex items-center justify-between transition-colors group"
                  >
                    <div>
                      <h3 className="text-xs font-semibold text-ink-primary group-hover:text-brand-400 transition-colors">
                        {role.title}
                      </h3>
                      <span className="text-[10px] text-ink-muted block mt-0.5">
                        {(role.required_skills?.length || 0) +
                          (role.preferred_skills?.length || 0)}{' '}
                        Skills • {formatDifficulty(role.experience_level)}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-muted group-hover:text-brand-400 transition-colors" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-surface-inset/50 p-4 text-center space-y-1.5">
                <p className="text-xs text-ink-secondary">
                  Browse the live backend catalog to benchmark any target role.
                </p>
                <Link
                  to="/dashboard/explore-careers"
                  className="inline-block text-xs font-semibold text-brand-400 hover:underline"
                >
                  Open Career Catalog →
                </Link>
              </div>
            )}
          </div>

          {/* Learning Roadmap Card */}
          <div className="saas-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary flex items-center gap-1.5">
                <Map className="w-4 h-4 text-brand-400" />
                <span>Roadmap Milestones</span>
              </h2>
              <Link
                to="/dashboard/roadmap"
                className="text-[11px] font-semibold text-brand-400 hover:underline"
              >
                Open Roadmap
              </Link>
            </div>

            <div className="space-y-3">
              <ProgressBar
                label="Weekly Milestones Complete"
                value={roadmapCompletion}
                color="bg-gradient-to-r from-brand-500 to-emerald-500"
              />

              {roadmaps.length > 0 ? (
                <div className="space-y-2 pt-1 text-xs">
                  {roadmaps.slice(0, 3).map((m, idx) => {
                    const isDone =
                      m.completion_status === 'completed' ||
                      m.status === 'completed' ||
                      m.completion_percentage === 100
                    return (
                      <div
                        key={m.week_number || m.id || idx}
                        className="p-2.5 rounded-lg border border-border bg-surface-inset/70 flex items-center justify-between gap-2"
                      >
                        <span className="text-ink-secondary font-medium truncate">
                          {m.title || `Phase ${idx + 1}: ${m.phase_name || 'Milestone'}`}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                            isDone
                              ? 'text-emerald-400 bg-emerald-500/10'
                              : 'text-brand-400 bg-brand-500/10'
                          }`}
                        >
                          {isDone ? 'Done' : 'In Progress'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-4 rounded-xl bg-surface-inset/50 text-xs text-ink-secondary space-y-1">
                  <span>No roadmap progress recorded yet.</span>
                  <Link
                    to="/dashboard/roadmap"
                    className="block text-xs font-semibold text-brand-400 hover:underline"
                  >
                    Build your learning roadmap →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Recent Mock Interviews */}
          <div className="saas-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-brand-400" />
                <span>Recent Mock Interviews</span>
              </h2>
              <Link
                to="/dashboard/mock-interview"
                className="text-[11px] font-semibold text-brand-400 hover:underline"
              >
                New Session
              </Link>
            </div>

            <div className="space-y-2">
              {completedInterviews.length > 0 ? (
                completedInterviews.slice(0, 3).map((iv, idx) => (
                  <div
                    key={iv.id || iv.session_id || idx}
                    className="p-3 rounded-xl border border-border bg-surface-inset/70 flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-semibold text-ink-primary truncate">
                        {iv.job_role || 'Technical Interview'}
                      </div>
                      <span className="text-[10px] text-ink-muted font-mono">
                        {iv.difficulty || 'Intermediate'} • {iv.interview_type || 'Mixed'}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-brand-400 shrink-0">
                      {iv.overall_score != null ? `${Math.round(iv.overall_score)}%` : 'Recorded'}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-4 rounded-xl bg-surface-inset/50 text-xs text-ink-secondary">
                  <span>No completed interviews yet.</span>
                  <Link
                    to="/dashboard/mock-interview"
                    className="block text-xs font-semibold text-brand-400 mt-1 hover:underline"
                  >
                    Start your first session →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Activity Audit Trail */}
          <div className="saas-card p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary flex items-center gap-1.5 border-b border-border pb-3">
              <Clock className="w-4 h-4 text-brand-400" />
              <span>Recent Account Activity</span>
            </h2>

            <div className="space-y-2 text-xs">
              {activities.length > 0 ? (
                activities.slice(0, 5).map((act, idx) => (
                  <div
                    key={act.id || idx}
                    className="p-2.5 rounded-lg bg-surface-inset/70 border border-border/60 text-ink-secondary flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium">
                      {(act.activity_type || act.action || 'Activity').replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] text-ink-muted font-mono shrink-0">
                      {act.created_at
                        ? new Date(act.created_at).toLocaleDateString()
                        : 'Recorded'}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-lg bg-surface-inset/50 border border-border/60 text-xs text-ink-muted text-center">
                  <CheckCircle2 className="w-4 h-4 text-ink-muted mx-auto mb-1" />
                  <span>
                    {user?.id?.startsWith('demo-')
                      ? 'Demo workspace active — database audit logging is disabled for demo sessions.'
                      : 'No database activity events recorded yet.'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteResume}
        isLoading={isDeleting}
        title="Delete Resume Record"
        description={`Remove "${deleteTarget?.file_name || 'this resume'}" from your saved storage and database history? This cannot be undone.`}
        confirmLabel="Delete Resume"
        variant="danger"
      />
    </div>
  )
}
