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
  Languages,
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
      const token = session?.access_token || ''
      const isLiveSupabaseUser = isSupabaseConfigured() && !user.id.startsWith('demo-')

      const quickFetch = async (url, options = {}, timeoutMs = 2500) => {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), timeoutMs)
        try {
          const res = await fetch(url, { ...options, signal: ctrl.signal })
          return res
        } finally {
          clearTimeout(timer)
        }
      }

      const authHeaders = {
        Authorization: `Bearer ${token}`,
        'x-user-id': user.id,
        'x-user-email': user.email || '',
        'x-user-name': user.user_metadata?.full_name || '',
      }

      // Run all independent FastAPI & Supabase queries concurrently
      const [
        apiResumesRes,
        sbResumesRes,
        apiAnalysesRes,
        sbAnalysesRes,
        apiIvRes,
        sbIvRes,
        sbRoadmapRes,
        rolesRes,
        sbActivityRes,
      ] = await Promise.allSettled([
        quickFetch(RESUMES_API_URL, { headers: authHeaders }).then((r) => (r.ok ? r.json() : null)),
        isLiveSupabaseUser
          ? supabase
              .from('resumes')
              .select('id,file_name,file_size_bytes,processing_status,created_at')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false })
              .limit(20)
          : Promise.resolve({ data: null }),
        quickFetch(`${API_BASE_URL}/resumes/analyses`, { headers: { Authorization: `Bearer ${token}`, 'x-user-id': user.id } }).then((r) => (r.ok ? r.json() : null)),
        isLiveSupabaseUser
          ? supabase
              .from('resume_analyses')
              .select('id,match_score,matched_skills,missing_skills,created_at')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false })
              .limit(20)
          : Promise.resolve({ data: null }),
        quickFetch(`${API_BASE_URL}/interviews`, { headers: { Authorization: `Bearer ${token}`, 'x-user-id': user.id } }).then((r) => (r.ok ? r.json() : null)),
        isLiveSupabaseUser
          ? supabase
              .from('interview_sessions')
              .select('id,interview_type,difficulty,status,overall_score,created_at')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false })
              .limit(20)
          : Promise.resolve({ data: null }),
        isLiveSupabaseUser
          ? supabase
              .from('learning_roadmaps')
              .select('id,skill_name,phase_number,priority,completion_status,created_at')
              .eq('user_id', user.id)
              .order('phase_number', { ascending: true })
          : Promise.resolve({ data: null }),
        quickFetch(`${API_BASE_URL}/job-roles`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => (r.ok ? r.json() : null)),
        isLiveSupabaseUser
          ? supabase
              .from('user_activity')
              .select('id,activity_type,created_at')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false })
              .limit(6)
          : Promise.resolve({ data: null }),
      ])

      if (apiResumesRes.status === 'fulfilled' && Array.isArray(apiResumesRes.value)) {
        combinedResumes = [...apiResumesRes.value]
      }
      if (sbResumesRes.status === 'fulfilled' && Array.isArray(sbResumesRes.value?.data)) {
        for (const r of sbResumesRes.value.data) {
          if (!combinedResumes.some((c) => c.id === r.id)) combinedResumes.push(r)
        }
      }
      try {
        const cached = localStorage.getItem(`careerpilot_resumes_${user.id}`)
        if (cached) {
          const parsedCache = JSON.parse(cached)
          if (Array.isArray(parsedCache)) {
            for (const r of parsedCache) {
              if (!combinedResumes.some((c) => c.id === r.id)) combinedResumes.push(r)
            }
          }
        }
      } catch {}
      setResumes(combinedResumes)

      if (apiAnalysesRes.status === 'fulfilled' && Array.isArray(apiAnalysesRes.value)) {
        loadedAnalyses = apiAnalysesRes.value
      } else if (sbAnalysesRes.status === 'fulfilled' && Array.isArray(sbAnalysesRes.value?.data)) {
        loadedAnalyses = sbAnalysesRes.value.data
      }
      setAnalyses(loadedAnalyses)

      if (apiIvRes.status === 'fulfilled' && Array.isArray(apiIvRes.value)) {
        loadedInterviews = apiIvRes.value
      } else if (sbIvRes.status === 'fulfilled' && Array.isArray(sbIvRes.value?.data)) {
        loadedInterviews = sbIvRes.value.data
      }
      setInterviews(loadedInterviews)

      try {
        const cachedRoadmap = localStorage.getItem('careerpilot_roadmap_progress')
        if (cachedRoadmap) {
          const parsed = JSON.parse(cachedRoadmap)
          if (Array.isArray(parsed?.weekly_milestones) && parsed.weekly_milestones.length > 0) {
            loadedRoadmaps = parsed.weekly_milestones
          }
        }
      } catch {}
      if (loadedRoadmaps.length === 0 && sbRoadmapRes.status === 'fulfilled' && Array.isArray(sbRoadmapRes.value?.data)) {
        loadedRoadmaps = sbRoadmapRes.value.data
      }
      setRoadmaps(loadedRoadmaps)

      if (rolesRes.status === 'fulfilled' && Array.isArray(rolesRes.value)) {
        setRecommendedRoles(rolesRes.value.slice(0, 3))
      }
      if (sbActivityRes.status === 'fulfilled' && Array.isArray(sbActivityRes.value?.data)) {
        setActivities(sbActivityRes.value.data)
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
      const token = session?.access_token || ''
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
      const token = session?.access_token || ''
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
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      {/* Welcome Header — Clean Midnight Cosmic Editorial Band */}
      <div className="cosmic-surface saas-gradient-hero p-5 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full blur-3xl opacity-75"
          style={{
            background:
              'radial-gradient(circle, rgba(57, 197, 255, 0.16) 0%, rgba(105, 87, 232, 0.1) 50%, transparent 72%)',
          }}
        />

        <div className="space-y-2.5 relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            {targetRole ? (
              <span className="cosmic-badge-cyan">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Target Role: {targetRole}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setNeedsOnboarding?.(true)}
                className="saas-badge-brand hover:bg-[#39C5FF]/20 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Set Target Job Role</span>
              </button>
            )}
          </div>

          <h1 className="type-page-title text-ink-primary">
            Welcome back,{' '}
            <span className="bg-gradient-to-r from-[#55D6FF] via-[#7CCBFF] to-[#9E94FF] bg-clip-text text-transparent">
              {studentName}
            </span>
          </h1>
          <p className="type-supporting text-[var(--cp-text-secondary)] max-w-xl">
            Monitor resume alignment, inspect verified skills, update learning milestones, and
            practice interviews from one synchronized workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 relative z-10">
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="cosmic-btn-secondary px-4 py-2.5 text-sm cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link to="/dashboard/upload-resume" className="cosmic-btn-primary px-5 py-2.5 text-sm">
            <Upload className="w-4 h-4" />
            <span>Upload Resume</span>
          </Link>
          <Link to="/dashboard/mock-interview" className="cosmic-btn-secondary px-4 py-2.5 text-sm">
            <Terminal className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>Start Interview</span>
          </Link>
          <Link to="/dashboard/spoken-english" className="cosmic-btn-secondary px-4 py-2.5 text-sm">
            <Languages className="w-4 h-4 text-[var(--accent-secondary)]" />
            <span>Spoken English</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="cosmic-surface border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-sm text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchDashboardData}
            className="rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-3 py-1.5 font-medium text-rose-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Separate Actionable Feature Launchers (Horizontal Cards — Distinct from KPI Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            to: '/dashboard/upload-resume',
            icon: Upload,
            label: 'Upload & Parse CV',
            hint: 'PDF / DOCX skill parser',
            cardStyle: 'border-[rgba(92,212,245,0.24)] border-l-4 border-l-[#5cd4f5] bg-[rgba(18,26,38,0.92)] hover:bg-[rgba(24,35,52,0.96)]',
            iconStyle: 'text-[#5cd4f5] bg-[rgba(92,212,245,0.12)]',
          },
          {
            to: '/dashboard/resume-analysis',
            icon: FileSearch,
            label: 'AI Resume Audit',
            hint: 'Model V2 & V4.1 scoring',
            cardStyle: 'border-[rgba(167,139,250,0.24)] border-l-4 border-l-[#a78bfa] bg-[rgba(22,22,38,0.92)] hover:bg-[rgba(30,30,52,0.96)]',
            iconStyle: 'text-[#a78bfa] bg-[rgba(167,139,250,0.12)]',
          },
          {
            to: '/dashboard/skill-gap',
            icon: Target,
            label: 'Skill Gap Matrix',
            hint: 'Required vs preferred skills',
            cardStyle: 'border-[rgba(74,222,154,0.24)] border-l-4 border-l-[#4ade9a] bg-[rgba(18,28,28,0.92)] hover:bg-[rgba(24,38,38,0.96)]',
            iconStyle: 'text-[#4ade9a] bg-[rgba(74,222,154,0.12)]',
          },
          {
            to: '/dashboard/roadmap',
            icon: Map,
            label: 'Learning Roadmap',
            hint: 'Weekly study milestones',
            cardStyle: 'border-[rgba(240,190,110,0.26)] border-l-4 border-l-[#f0be6e] bg-[rgba(28,25,20,0.92)] hover:bg-[rgba(38,34,26,0.96)]',
            iconStyle: 'text-[#f0be6e] bg-[rgba(240,190,110,0.12)]',
          },
        ].map((action) => {
          const ActionIcon = action.icon
          return (
            <Link
              key={action.to}
              to={action.to}
              className={`rounded-2xl border px-4 py-4 flex items-center justify-between gap-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.25)] transition-all duration-150 hover:-translate-y-0.5 group ${action.cardStyle}`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${action.iconStyle}`}>
                  <ActionIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold text-[var(--text-primary)] leading-snug">
                    {action.label}
                  </p>
                  <p className="text-[15px] text-[var(--text-secondary)] leading-snug mt-0.5">
                    {action.hint}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all" />
            </Link>
          )
        })}
      </div>

      {/* KPI Cards */}
      {loading ? (
        <LoadingSkeleton count={4} className="h-40" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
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
            accent="cyan"
          />
          <StatsCard
            icon={CheckCircle}
            title="Verified Skills"
            value={verifiedSkillsCount}
            subtext="Extracted from active CV"
            trend={verifiedSkillsCount > 0 ? 'Extracted' : 'None yet'}
            accent="emerald"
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
            accent="violet"
          />
          <StatsCard
            icon={Map}
            title="Roadmap Progress"
            value={`${roadmapCompletion}%`}
            subtext="Synced milestones complete"
            trend={roadmapCompletion > 0 ? 'Active' : 'Not started'}
            accent="amber"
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
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-[var(--cp-cyan-bright)]">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="type-card-title text-[var(--text-primary)]">Latest Resume Analysis</h2>
                  <p className="text-[15px] text-[var(--text-muted)] font-mono">
                    Role: {latestAnalysis?.target_role || targetRole || 'Target Role Not Set'}
                  </p>
                </div>
              </div>

              {latestAnalysis && (
                <Link
                  to="/dashboard/resume-analysis"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cp-cyan-bright)] hover:text-[var(--cp-cyan-bright)]"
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
                    <span className="text-3xl font-bold text-[var(--cp-cyan-bright)]">
                      {latestResumeScore !== null ? `${latestResumeScore}%` : '--'}
                    </span>
                    <span className="text-xs uppercase font-semibold tracking-wider text-ink-muted mt-1">
                      Match Score
                    </span>
                    <span className="text-xs text-emerald-400 font-semibold mt-1">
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
                    <p className="text-[15px] text-[var(--text-secondary)] pt-1">
                      {latestAnalysis?.scoring_breakdown?.formula_explanation ||
                        latestAnalysis?.raw_ai_response?.scoring_breakdown?.formula_explanation ||
                        'Calculated from documented skills matching the selected role catalog.'}
                    </p>
                  </div>
                </div>

                {missingSkillsList.length > 0 && (
                  <div className="pt-3 border-t border-border">
                    <span className="text-[14px] font-semibold tracking-normal text-rose-400 flex items-center gap-1.5 mb-2">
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
              <div className="rounded-xl border border-dashed border-border-strong bg-surface-inset/70 p-6 text-center flex flex-col items-center space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-[var(--cp-cyan-bright)]">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="max-w-md space-y-1">
                  <h3 className="type-card-title text-[var(--text-primary)]">
                    {resumes.length > 0
                      ? 'Resume Uploaded — Analysis Pending'
                      : 'No Resume Uploaded Yet'}
                  </h3>
                  <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
                    {resumes.length > 0
                      ? `Run AI Resume Analysis on your uploaded CV against ${targetRole || 'your target role'} to view skill readiness and missing requirements.`
                      : `Upload your PDF or DOCX CV to extract skills and calculate readiness against ${targetRole || 'your target role'}.`}
                  </p>
                </div>
                <Link
                  to={
                    resumes.length > 0 ? '/dashboard/resume-analysis' : '/dashboard/upload-resume'
                  }
                  className="inline-flex items-center gap-2 rounded-xl earth-btn-primary px-4 py-2 text-xs font-semibold text-white transition-colors"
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
                <h2 className="type-card-title text-[var(--text-primary)] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                  <span>Resume Match Score History</span>
                </h2>
                <p className="text-[15px] text-[var(--text-secondary)]">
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
                        <stop offset="5%" stopColor="#39C5FF" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#39C5FF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(75,173,255,0.14)" vertical={false} />
                    <XAxis dataKey="name" stroke="#A9B8D0" fontSize={12} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#A9B8D0" fontSize={12} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#171c24',
                        borderColor: 'rgba(75,173,255,0.35)',
                        borderRadius: '0.75rem',
                        fontSize: '13px',
                        color: '#F4F7FF',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#55D6FF"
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
                <p className="text-[15px] text-[var(--text-secondary)]">No score history recorded yet.</p>
                <p className="text-[15px] text-[var(--text-muted)]">
                  Completed resume analyses will chart your progress here automatically.
                </p>
              </div>
            )}
          </div>

          {/* Stored Resumes Table */}
          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <h2 className="type-card-title text-[var(--text-primary)]">
                  Your Resumes &amp; Storage Records
                </h2>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-surface-inset border border-border text-ink-muted">
                  {resumes.length}
                </span>
              </div>

              <Link
                to="/dashboard/upload-resume"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cp-cyan-bright)] hover:text-[var(--cp-cyan-bright)]"
              >
                <span>Upload New</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2 animate-pulse py-2" aria-label="Loading resumes">
                <div className="h-10 rounded-xl bg-surface-inset/70 border border-border" />
                <div className="h-10 rounded-xl bg-surface-inset/50 border border-border/60" />
              </div>
            ) : resumes.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-ink-muted uppercase font-semibold text-xs">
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
                          <FileText className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)] shrink-0" />
                          <span className="truncate">{r.file_name}</span>
                        </td>
                        <td className="py-3 px-3 text-ink-muted font-mono">
                          {r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Recent'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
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
              <div className="text-center py-5 bg-surface-inset/50 border border-dashed border-border-strong rounded-xl space-y-2">
                <FileText className="w-6 h-6 text-ink-muted mx-auto" />
                <p className="text-[15px] text-[var(--text-secondary)]">
                  No resume uploaded yet. Upload your CV to get started.
                </p>
                <Link
                  to="/dashboard/upload-resume"
                  className="inline-block text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline"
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
              <h2 className="type-card-title text-[var(--text-primary)] flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <span>Target Role Benchmarks</span>
              </h2>
              <Link
                to="/dashboard/explore-careers"
                className="text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline"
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
                      <h3 className="text-[15px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--cp-cyan-bright)] transition-colors">
                        {role.title}
                      </h3>
                      <span className="text-[14px] text-[var(--text-muted)] block mt-0.5">
                        {(role.required_skills?.length || 0) +
                          (role.preferred_skills?.length || 0)}{' '}
                        Skills • {formatDifficulty(role.experience_level)}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-muted group-hover:text-[var(--cp-cyan-bright)] transition-colors" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-surface-inset/50 p-4 text-center space-y-1.5">
                <p className="text-[15px] text-[var(--text-secondary)]">
                  Browse the live backend catalog to benchmark any target role.
                </p>
                <Link
                  to="/dashboard/explore-careers"
                  className="inline-block text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline"
                >
                  Open Career Catalog →
                </Link>
              </div>
            )}
          </div>

          {/* Learning Roadmap Card */}
          <div className="saas-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="type-card-title text-[var(--text-primary)] flex items-center gap-1.5">
                <Map className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <span>Roadmap Milestones</span>
              </h2>
              <Link
                to="/dashboard/roadmap"
                className="text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline"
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
                          className={`text-xs font-semibold px-2 py-0.5 rounded shrink-0 ${
                            isDone
                              ? 'text-emerald-400 bg-emerald-500/10'
                              : 'text-[var(--cp-cyan-bright)] bg-brand-500/10'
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
                    className="block text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline"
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
              <h2 className="type-card-title text-[var(--text-primary)] flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <span>Recent Mock Interviews</span>
              </h2>
              <Link
                to="/dashboard/mock-interview"
                className="text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline"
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
                      <span className="text-[14px] text-[var(--text-muted)] font-mono">
                        {iv.difficulty || 'Intermediate'} • {iv.interview_type || 'Mixed'}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-[var(--cp-cyan-bright)] shrink-0">
                      {iv.overall_score != null ? `${Math.round(iv.overall_score)}%` : 'Recorded'}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-4 rounded-xl bg-surface-inset/50 text-xs text-ink-secondary">
                  <span>No completed interviews yet.</span>
                  <Link
                    to="/dashboard/mock-interview"
                    className="block text-xs font-semibold text-[var(--cp-cyan-bright)] mt-1 hover:underline"
                  >
                    Start your first session →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Activity Audit Trail */}
          <div className="saas-card p-5 space-y-3">
            <h2 className="type-card-title text-[var(--text-primary)] flex items-center gap-1.5 border-b border-border pb-3">
              <Clock className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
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
                    <span className="text-[14px] text-[var(--text-muted)] font-mono shrink-0">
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
