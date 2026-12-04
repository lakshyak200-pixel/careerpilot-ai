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
import ProgressBar from '../components/common/ProgressBar'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'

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
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      {/* Top Bento Row — Distinct Soft Tints per Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Columns: Light-Green Offset Welcome Card + Teal Continue Strip */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-gradient-to-br from-[#F0FDF4] via-white to-[#ECFDF5] border border-[#BBF7D0] rounded-2xl p-6 flex items-center justify-between gap-5 shadow-xs">
            <div className="space-y-2.5 max-w-md">
              <div className="flex flex-wrap items-center gap-2">
                {targetRole ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#BBF7D0] text-xs font-semibold text-[#0F766E]">
                    <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                    <span>{targetRole}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setNeedsOnboarding?.(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#86EFAC] text-xs font-semibold text-[#0D9488] hover:bg-[#ECFDF5] transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Set Target Job Role</span>
                  </button>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                Welcome back, <span className="text-[#0D9488]">{studentName}</span>
              </h1>
              <p className="text-[15px] text-[#475569] leading-relaxed">
                {roadmapCompletion > 0
                  ? `You've completed ${roadmapCompletion}% of your roadmap milestones. Keep building momentum!`
                  : 'Upload your resume, inspect skill gaps, and start your career roadmap.'}
              </p>
            </div>

            {/* Minimal Student Desk Line Illustration */}
            <div className="hidden sm:block shrink-0" aria-hidden="true">
              <svg width="140" height="108" viewBox="0 0 140 108" fill="none">
                <rect x="82" y="16" width="44" height="58" rx="6" fill="#EFF6FF" />
                <rect x="14" y="76" width="112" height="6" rx="3" fill="#0F172A" />
                <rect x="34" y="54" width="38" height="22" rx="4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
                <path d="M28 76H78" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="96" cy="36" r="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
                <path d="M80 76C80 61 88 52 96 52C104 52 112 61 112 76" fill="#2563EB" />
                <circle cx="118" cy="64" r="6" fill="#F59E0B" />
                <path d="M118 58V76" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>

          {/* Sleek Continue Strip with Teal Accent */}
          <div className="bg-white border border-[#E2E8F0] border-l-4 border-l-[#0D9488] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center shrink-0">
                <FileSearch className="w-4 h-4 text-[#0D9488]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F172A] truncate">
                  {latestAnalysis ? 'Latest Resume Audit Ready' : 'Upload & Analyze Resume'}
                </p>
                <p className="text-xs text-[#64748B] truncate">
                  {latestAnalysis
                    ? `${verifiedSkillsCount} verified skills detected`
                    : 'Get your match score & skill gaps'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="relative w-9 h-9 flex items-center justify-center">
                <svg className="w-9 h-9 -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="14" fill="none" stroke="#E2E8F0" strokeWidth="3.5" />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.round(((latestResumeScore ?? roadmapCompletion ?? 0) / 100) * 88)} 88`}
                  />
                </svg>
                <span className="absolute text-xs font-bold text-[#0F172A]">
                  {latestResumeScore ?? roadmapCompletion}%
                </span>
              </div>

              <Link
                to={latestAnalysis ? '/dashboard/resume-analysis' : '/dashboard/upload-resume'}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold px-4 py-2 transition-colors"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={fetchDashboardData}
                disabled={loading}
                aria-label="Refresh dashboard"
                title="Refresh dashboard"
                className="w-10 h-10 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0D9488] flex items-center justify-center text-[#0F172A] transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Soft Mint Active Focus Card */}
        <div className="lg:col-span-5 bg-[#F0FDFA] border border-[#99F6E4] rounded-2xl p-6 flex flex-col justify-between gap-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#0F172A]">Active Focus</h2>
              <p className="text-sm text-[#0F766E] font-semibold mt-0.5">
                {targetRole || 'Choose your target role'}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-white border border-[#99F6E4] text-[#0F766E] text-xs font-semibold">
              {resumes.length} {resumes.length === 1 ? 'Resume' : 'Resumes'}
            </span>
          </div>

          <div className="bg-white border border-[#CCFBF1] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748B]">Next Recommended Step</span>
              <span className="text-xs font-semibold text-[#16A34A]">
                {completedInterviews.length} Interviews Done
              </span>
            </div>
            <p className="text-[15px] font-semibold text-[#0F172A]">
              {completedInterviews.length === 0
                ? 'Practice your first role-tailored Mock Interview'
                : 'Review skill gaps and update your weekly roadmap'}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Link to="/dashboard/upload-resume" className="cp-btn-primary !py-2 !px-3.5 text-xs">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload CV</span>
              </Link>
              <Link to="/dashboard/mock-interview" className="cp-btn-secondary !py-2 !px-3.5 text-xs">
                <Terminal className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Mock Interview</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Bento Row — Statistics Centerpiece Circle + Completion Progress Rings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Columns: Statistics Centerpiece */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#0F172A]">Career Statistics</h2>
            <span className="text-sm font-medium text-[#64748B]">Live Workspace Metrics</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-6 py-2">
            {/* Left 2 Metrics */}
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[#64748B]">Resume Match</p>
                  <p className="text-xl font-bold text-[#0F172A]">
                    {latestResumeScore !== null ? `${latestResumeScore}%` : '--'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#16A34A] flex items-center justify-center shrink-0">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[#64748B]">Verified Skills</p>
                  <p className="text-xl font-bold text-[#0F172A]">{verifiedSkillsCount} skills</p>
                </div>
              </div>
            </div>

            {/* Center Elevated White Circle */}
            <div className="flex items-center justify-center">
              <div className="w-44 h-44 rounded-full bg-white border-2 border-[#A7F3D0] shadow-[0_14px_40px_rgba(13,148,136,0.14)] flex flex-col items-center justify-center text-center p-4">
                <span className="text-sm font-medium text-[#64748B]">
                  {latestResumeScore !== null ? 'Match Score' : 'Roadmap'}
                </span>
                <span className="text-4xl font-extrabold text-[#0F172A] tracking-tight mt-1">
                  {latestResumeScore !== null ? `${latestResumeScore}%` : `${roadmapCompletion}%`}
                </span>
              </div>
            </div>

            {/* Right 2 Metrics */}
            <div className="space-y-5 sm:justify-self-end">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#D97706] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[#64748B]">Mock Interviews</p>
                  <p className="text-xl font-bold text-[#0F172A]">
                    {completedInterviews.length} sessions
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#F3EEFF] border border-[#E2D6FF] text-[#6D28D9] flex items-center justify-center shrink-0">
                  <Map className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[#64748B]">Roadmap Progress</p>
                  <p className="text-xl font-bold text-[#0F172A]">{roadmapCompletion}%</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Soft Violet Completion Progress Card */}
        <div className="lg:col-span-4 bg-[#F5F3FF] border border-[#DDD6FE] rounded-2xl p-6 space-y-4 shadow-xs">
          <h2 className="text-xl font-bold text-[#0F172A]">Completion Progress</h2>

          <div className="space-y-3.5">
            {[
              {
                label: 'Resume Alignment',
                sub: latestAnalysis ? 'Latest audit' : 'Pending upload',
                pct: latestResumeScore ?? 0,
                color: '#2563EB',
              },
              {
                label: 'Skills Verified',
                sub: `${verifiedSkillsCount} extracted`,
                pct: verifiedSkillsCount > 0 ? Math.min(100, verifiedSkillsCount * 10) : 0,
                color: '#16A34A',
              },
              {
                label: 'Roadmap Milestones',
                sub: 'Weekly study plan',
                pct: roadmapCompletion,
                color: '#2563EB',
              },
              {
                label: 'Interview Readiness',
                sub: `${completedInterviews.length} completed`,
                pct: avgInterviewScore ?? 0,
                color: '#F59E0B',
              },
            ].map((item) => {
              const clamped = Math.min(100, Math.max(0, Math.round(item.pct)))
              const dash = Math.round((clamped / 100) * 100)
              return (
                <div key={item.label} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#0F172A] truncate">{item.label}</p>
                    <p className="text-xs text-[#64748B] truncate">{item.sub}</p>
                  </div>
                  <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                    <svg className="w-12 h-12 -rotate-90" viewBox="0 0 40 40">
                      <circle cx="20" cy="20" r="16" fill="none" stroke="#E2E8F0" strokeWidth="3.5" />
                      <circle
                        cx="20"
                        cy="20"
                        r="16"
                        fill="none"
                        stroke={item.color}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray={`${dash} 100`}
                      />
                    </svg>
                    <span className="absolute text-xs font-bold text-[#0F172A]">
                      {clamped}%
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-[#F5C6C6] bg-[#FCECEC] p-4 flex items-center justify-between gap-3 text-sm text-[#C83A3A]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#C83A3A] shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchDashboardData}
            className="rounded-lg bg-white border border-[#F5C6C6] hover:bg-[#FAFAF7] px-3 py-1.5 font-medium text-[#C83A3A]"
          >
            Retry
          </button>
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
                    <span className="text-xs text-[#16794C] font-semibold mt-1">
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
                    <span className="text-[14px] font-semibold tracking-normal text-[#C83A3A] flex items-center gap-1.5 mb-2">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Detected Skill Gaps</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {missingSkillsList.map((skill, idx) => {
                        const skillName = typeof skill === 'string' ? skill : skill.name
                        return (
                          <span
                            key={`${skillName}-${idx}`}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#FCECEC] border border-[#F5C6C6] text-[#C83A3A]"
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
                      ? 'text-[#16794C] bg-[#E8F5EC] border-[#CBEAD5]'
                      : 'text-[#B47808] bg-[#FFF9E8] border-amber-500/25'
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
                        <stop offset="5%" stopColor="#F5C542" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#F5C542" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E8E3" vertical={false} />
                    <XAxis dataKey="name" stroke="#687386" fontSize={12} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#687386" fontSize={12} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E8E8E3',
                        borderRadius: '0.75rem',
                        fontSize: '13px',
                        color: '#172033',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#C98A09"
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

            {resumes.length > 0 ? (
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
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#E8F5EC] text-[#16794C] border border-[#CBEAD5]">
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
                            className="p-1.5 text-ink-muted hover:text-[#C83A3A] hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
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
                <p className="text-[15px] text-[var(--text-secondary)]">No resumes uploaded yet.</p>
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
                              ? 'text-[#16794C] bg-[#E8F5EC]'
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
