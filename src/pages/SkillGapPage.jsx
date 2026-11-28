import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FileText,
  Lightbulb,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'
import { EmptyState, LoadingSkeleton } from '../components/common/LoadingSkeleton'

function toSlug(value) {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function buildResumeTextFallback(resumeRecord) {
  if (!resumeRecord) return ''
  if (resumeRecord.extracted_text && resumeRecord.extracted_text.trim()) {
    return resumeRecord.extracted_text
  }
  const pd = resumeRecord.parsed_data
  if (!pd) return ''
  const parts = [
    pd.full_name || '',
    pd.summary || '',
    (pd.technical_skills || []).length ? `Technical Skills: ${pd.technical_skills.join(', ')}` : '',
    (pd.soft_skills || []).length ? `Soft Skills: ${pd.soft_skills.join(', ')}` : '',
    ...(pd.projects || []).map(
      (p) => `${p.title || ''} ${(p.technologies || []).join(' ')} ${p.description || ''}`
    ),
    ...(pd.internship_experience || []).map(
      (e) => `${e.role || ''} ${e.organization || ''} ${e.description || ''}`
    ),
    ...(pd.work_experience || []).map(
      (e) => `${e.role || ''} ${e.organization || ''} ${e.description || ''}`
    ),
  ].filter(Boolean)
  return parts.join('\n')
}

export default function SkillGapPage() {
  const { user, session, activeProfile, profile } = useAuth()

  const [jobRoles, setJobRoles] = useState([])
  const [selectedRoleSlug, setSelectedRoleSlug] = useState('')
  const [resumes, setResumes] = useState([])
  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [tierFilter, setTierFilter] = useState('all') // 'all' | 'Required' | 'Preferred'

  const [loadingRoles, setLoadingRoles] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const getAuthToken = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session?.access_token) return data.session.access_token
      } catch {}
    }
    return session?.access_token || `demo-token-${user?.id || 'guest'}`
  }, [session?.access_token, user?.id])

  // Load curated job roles and uploaded resumes
  useEffect(() => {
    let active = true

    async function loadRolesAndResumes() {
      const token = await getAuthToken()
      const uid = user?.id || 'guest'
      const isLiveSupabaseUser =
        isSupabaseConfigured() && uid && !uid.startsWith('demo-') && uid !== 'guest'

      let loadedRoles = []
      try {
        const res = await fetch(`${API_BASE_URL}/job-roles`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            loadedRoles = data
          }
        }
      } catch {}

      if (loadedRoles.length === 0 && isSupabaseConfigured()) {
        try {
          const { data, error } = await supabase.from('job_roles').select('*')
          if (!error && Array.isArray(data) && data.length > 0) {
            loadedRoles = data.map((r) => ({
              id: r.id,
              slug: toSlug(r.role_name),
              title: r.role_name,
              category: r.category,
              description: r.description,
              required_skills: r.required_skills || [],
              preferred_skills: r.preferred_skills || [],
            }))
          }
        } catch (err) {
          console.warn('Could not load roles from database:', err)
        }
      }

      let loadedResumes = []
      try {
        const resRes = await fetch(`${API_BASE_URL}/resumes`, {
          headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
        })
        if (resRes.ok) {
          const data = await resRes.json()
          if (Array.isArray(data)) loadedResumes = data
        }
      } catch {}

      if (loadedResumes.length === 0 && isLiveSupabaseUser) {
        try {
          const { data } = await supabase
            .from('resumes')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
          if (Array.isArray(data)) loadedResumes = data
        } catch {}
      }

      if (loadedResumes.length === 0) {
        try {
          const cached = JSON.parse(localStorage.getItem(`careerpilot_resumes_${uid}`) || '[]')
          if (Array.isArray(cached)) loadedResumes = cached
        } catch {}
      }

      if (!active) return

      setJobRoles(loadedRoles)
      setResumes(loadedResumes)
      if (loadedResumes.length > 0) {
        setSelectedResumeId((prev) => prev || loadedResumes[0].id)
      }

      if (loadedRoles.length > 0) {
        const preferredRoleName =
          activeProfile?.target_job_role || profile?.target_job_role || ''
        const preferredSlug = toSlug(preferredRoleName)
        const matchedRole =
          loadedRoles.find((r) => r.slug === preferredSlug) ||
          loadedRoles.find((r) => toSlug(r.title).includes(preferredSlug) && preferredSlug) ||
          loadedRoles[0]
        setSelectedRoleSlug((prev) => prev || matchedRole.slug)
      } else {
        setErrorMsg(
          'Could not load job role benchmarks. Ensure the FastAPI backend is running or Supabase is configured.'
        )
      }

      setLoadingRoles(false)
    }

    loadRolesAndResumes()
    return () => {
      active = false
    }
  }, [user?.id, activeProfile?.target_job_role, profile?.target_job_role, getAuthToken])

  // Sync selectedRoleSlug cleanly when activeProfile changes
  const activeRoleSyncKey = `${activeProfile?.target_job_role || ''}::${jobRoles.length}`
  const [prevRoleSyncKey, setPrevRoleSyncKey] = useState(activeRoleSyncKey)
  if (activeRoleSyncKey !== prevRoleSyncKey) {
    setPrevRoleSyncKey(activeRoleSyncKey)
    if (jobRoles.length > 0 && activeProfile?.target_job_role) {
      const targetSlug = toSlug(activeProfile.target_job_role)
      const match =
        jobRoles.find((r) => r.slug === targetSlug) ||
        jobRoles.find((r) => toSlug(r.title).includes(targetSlug))
      if (match) {
        setSelectedRoleSlug(match.slug)
      }
    }
  }

  const selectedResume = useMemo(
    () => resumes.find((r) => r.id === selectedResumeId) || resumes[0] || null,
    [resumes, selectedResumeId]
  )

  const selectedRoleObj = useMemo(
    () => jobRoles.find((r) => r.slug === selectedRoleSlug) || jobRoles[0] || null,
    [jobRoles, selectedRoleSlug]
  )

  const performSkillGapAnalysis = useCallback(
    async (roleSlug, resumeObj) => {
      if (!roleSlug || !resumeObj) {
        setAnalysis(null)
        return
      }

      const token = await getAuthToken()
      const uid = user?.id || 'guest'

      try {
        const resumeText = buildResumeTextFallback(resumeObj)
        const res = await fetch(`${API_BASE_URL}/resumes/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-user-id': uid,
          },
          body: JSON.stringify({
            resume_id: resumeObj.id,
            resume_text: resumeText || null,
            target_role_slug: roleSlug,
          }),
        })

        if (res.ok) {
          const data = await res.json()
          setAnalysis(data)
          setErrorMsg('')
          setAnalyzing(false)
          return
        } else {
          const errJson = await res.json().catch(() => ({}))
          setErrorMsg(errJson.detail || 'Could not analyze skill gaps for this role.')
        }
      } catch {
        setErrorMsg(
          'Skill gap analysis requires the FastAPI backend (POST /api/resumes/analyze) to be running.'
        )
      }

      if (isSupabaseConfigured() && uid && !uid.startsWith('demo-') && uid !== 'guest') {
        try {
          const { data } = await supabase
            .from('resume_analyses')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
          if (Array.isArray(data) && data.length > 0) {
            const matching = data.find(
              (a) =>
                toSlug(a.raw_ai_response?.target_role || '') === roleSlug ||
                a.resume_id === resumeObj.id
            )
            if (matching?.raw_ai_response?.matched_skills) {
              setAnalysis(matching.raw_ai_response)
            }
          }
        } catch {}
      }

      setAnalyzing(false)
    },
    [getAuthToken, user?.id]
  )

  const handleRefreshAnalysis = () => {
    if (!selectedRoleSlug || !selectedResume) return
    setAnalyzing(true)
    setErrorMsg('')
    performSkillGapAnalysis(selectedRoleSlug, selectedResume)
  }

  useEffect(() => {
    if (loadingRoles || !selectedRoleSlug || !selectedResume) return undefined
    let ignore = false

    async function runEffect() {
      setAnalyzing(true)
      setErrorMsg('')
      await performSkillGapAnalysis(selectedRoleSlug, selectedResume)
    }

    if (!ignore) {
      runEffect()
    }
    return () => {
      ignore = true
    }
  }, [loadingRoles, selectedRoleSlug, selectedResume, performSkillGapAnalysis])

  // Build matrix from real analysis response or benchmark list
  const skillMatrix = useMemo(() => {
    if (analysis) {
      const contextualMap = new Map(
        (analysis.contextual_suggestions || []).map((c) => [c.skill.toLowerCase(), c])
      )

      const rows = []
      for (const s of analysis.matched_skills || []) {
        rows.push({
          name: s.name,
          category: s.category || (s.is_required ? 'Required' : 'Preferred'),
          importance: s.is_required ? 'Required' : 'Preferred',
          current: Math.round((s.confidence ?? 1) * 100),
          required: 100,
          status: 'met',
          detail:
            s.evidence ||
            `Matched via ${s.match_type || 'verified'} (${s.matched_candidate_term || s.name})`,
        })
      }

      for (const s of analysis.missing_required_skills || []) {
        const ctx = contextualMap.get(s.name.toLowerCase())
        rows.push({
          name: s.name,
          category: s.category || 'Required',
          importance: 'Required',
          current: ctx ? Math.round((ctx.confidence_score ?? 0.55) * 100) : 0,
          required: 100,
          status: ctx ? 'close' : 'gap',
          detail: ctx ? ctx.contextual_rationale : s.action_tip,
        })
      }

      for (const s of analysis.missing_preferred_skills || []) {
        const ctx = contextualMap.get(s.name.toLowerCase())
        rows.push({
          name: s.name,
          category: s.category || 'Preferred',
          importance: 'Preferred',
          current: ctx ? Math.round((ctx.confidence_score ?? 0.5) * 100) : 0,
          required: 100,
          status: ctx ? 'close' : 'gap',
          detail: ctx ? ctx.contextual_rationale : s.action_tip,
        })
      }

      return rows
    }

    if (selectedRoleObj) {
      return [
        ...(selectedRoleObj.required_skills || []).map((s) => ({
          name: s.name,
          category: s.category || 'Required',
          importance: 'Required',
          current: 0,
          required: 100,
          status: 'pending',
          detail: 'Upload a resume to evaluate documented evidence for this required skill.',
        })),
        ...(selectedRoleObj.preferred_skills || []).map((s) => ({
          name: s.name,
          category: s.category || 'Preferred',
          importance: 'Preferred',
          current: 0,
          required: 100,
          status: 'pending',
          detail: 'Upload a resume to evaluate documented evidence for this preferred skill.',
        })),
      ]
    }

    return []
  }, [analysis, selectedRoleObj])

  const filteredMatrix = useMemo(() => {
    if (tierFilter === 'all') return skillMatrix
    return skillMatrix.filter((item) => item.importance === tierFilter)
  }, [skillMatrix, tierFilter])

  // Recharts summary comparing Required vs Preferred skills
  const chartData = useMemo(() => {
    if (!analysis) return []
    const reqRows = skillMatrix.filter((s) => s.importance === 'Required')
    const prefRows = skillMatrix.filter((s) => s.importance === 'Preferred')
    return [
      {
        tier: 'Required Skills',
        Verified: reqRows.filter((s) => s.status === 'met').length,
        Contextual: reqRows.filter((s) => s.status === 'close').length,
        Missing: reqRows.filter((s) => s.status === 'gap').length,
      },
      {
        tier: 'Preferred Skills',
        Verified: prefRows.filter((s) => s.status === 'met').length,
        Contextual: prefRows.filter((s) => s.status === 'close').length,
        Missing: prefRows.filter((s) => s.status === 'gap').length,
      },
    ]
  }, [analysis, skillMatrix])

  const recommendations = useMemo(() => {
    if (!analysis) return []
    const items = []
    for (const s of analysis.missing_required_skills || []) {
      items.push({
        skill: s.name,
        type: 'Required Priority',
        category: s.category || 'Core Skill',
        desc: s.action_tip || `Build practical project evidence demonstrating ${s.name}.`,
      })
    }
    for (const s of analysis.missing_preferred_skills || []) {
      items.push({
        skill: s.name,
        type: 'Preferred Bonus',
        category: s.category || 'Differentiator',
        desc:
          s.action_tip ||
          `Adding ${s.name} strengthens your profile for ${analysis.target_role}.`,
      })
    }
    return items.slice(0, 6)
  }, [analysis])

  const metCount = skillMatrix.filter((s) => s.status === 'met').length
  const closeCount = skillMatrix.filter((s) => s.status === 'close').length
  const gapCount = skillMatrix.filter((s) => s.status === 'gap').length

  const getStatusBadge = (status) => {
    switch (status) {
      case 'met':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Verified
          </span>
        )
      case 'close':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-500/15 text-[var(--cp-cyan-bright)] border border-brand-500/30">
            <TrendingUp className="w-3 h-3" /> Contextual Signal
          </span>
        )
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-elevated text-ink-secondary border border-border">
            Benchmark Skill
          </span>
        )
      case 'gap':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <AlertCircle className="w-3 h-3" /> Skill Gap
          </span>
        )
    }
  }

  const getBarColor = (status) => {
    switch (status) {
      case 'met':
        return 'bg-emerald-500'
      case 'close':
        return 'bg-brand-500'
      case 'pending':
        return 'bg-border-strong'
      case 'gap':
      default:
        return 'bg-rose-500'
    }
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      <SectionHeader
        badge="Role Benchmarks"
        title="Skill Gap Analysis"
        subtitle="Compare your documented resume evidence against required and preferred role benchmarks."
        icon={Target}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {resumes.length > 0 && (
              <select
                value={selectedResume?.id || ''}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                aria-label="Select Resume"
                className="px-3.5 py-2 bg-surface border border-border-strong hover:border-brand-500/60 rounded-xl text-[15px] font-medium text-[var(--text-primary)] focus:outline-none max-w-[210px]"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.file_name || 'Uploaded Resume'}
                  </option>
                ))}
              </select>
            )}

            {jobRoles.length > 0 && (
              <select
                value={selectedRoleSlug}
                onChange={(e) => setSelectedRoleSlug(e.target.value)}
                disabled={loadingRoles}
                aria-label="Select Target Job Role"
                className="px-3.5 py-2 bg-surface border border-border-strong hover:border-brand-500/60 rounded-xl text-xs font-semibold text-ink-primary focus:outline-none"
              >
                {jobRoles.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.title}
                  </option>
                ))}
              </select>
            )}

            {selectedResume && (
              <button
                type="button"
                onClick={handleRefreshAnalysis}
                disabled={analyzing}
                className="cosmic-btn-primary px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
                <span>{analyzing ? 'Analyzing...' : 'Refresh'}</span>
              </button>
            )}
          </div>
        }
      />

      {/* Context Banner */}
      <div className="saas-card p-4 flex items-start gap-3">
        <Sparkles className="w-4 h-4 text-[var(--cp-cyan-bright)] shrink-0 mt-0.5" />
        <div className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
          <strong className="text-ink-primary">Role Benchmark &amp; Gap Engine:</strong>{' '}
          {selectedResume
            ? `Evaluating "${selectedResume.file_name}" against ${selectedRoleObj?.title || 'target role'} via POST /api/resumes/analyze.`
            : 'Showing official benchmark skills from GET /api/job-roles. Upload a resume to calculate personal skill coverage.'}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="saas-card border-rose-500/30 bg-rose-500/10 p-3.5 flex items-center justify-between gap-3 text-xs text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {selectedResume && (
            <button
              type="button"
              onClick={handleRefreshAnalysis}
              className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 rounded-lg text-xs font-semibold text-rose-100 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {!loadingRoles && !selectedResume && (
        <EmptyState
          icon={FileText}
          title="Upload a Resume to Evaluate Your Skill Gaps"
          description="No uploaded resume was found for this account. Upload a CV to replace benchmark previews with verified match scores and skill gaps."
          action={
            <Link
              to="/dashboard/upload-resume"
              className="cosmic-btn-primary px-5 py-2.5 text-sm"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Resume</span>
            </Link>
          }
        />
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Readiness Gauge */}
        <div className="saas-card p-7 flex flex-col items-center justify-center text-center">
          <div className="relative w-36 h-36 flex items-center justify-center my-2">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-surface-muted"
                strokeWidth="3.6"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              {Number(analysis?.match_score) > 0 && (
                <path
                  stroke="#39C5FF"
                  strokeDasharray={`${analysis.match_score}, 100`}
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              )}
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="font-heading text-3xl font-bold text-[var(--cp-text-primary)] tabular-nums">
                {analyzing ? '...' : analysis ? `${analysis.match_score}%` : '--'}
              </span>
              <span className="text-xs font-semibold text-[var(--cp-cyan-bright)] uppercase tracking-wider">
                Role Match
              </span>
            </div>
          </div>

          <h3 className="text-base font-semibold mt-1 text-ink-primary">
            {analysis?.target_role || selectedRoleObj?.title || 'Target Role'} Readiness
          </h3>
          <p className="text-[15px] text-[var(--text-secondary)] mt-1 max-w-xs leading-relaxed">
            {analysis?.scoring_breakdown?.formula_explanation ||
              selectedRoleObj?.description ||
              'Select a role and upload your CV to calculate alignment.'}
          </p>
        </div>

        {/* Summary & Recharts Required vs Preferred Breakdown */}
        <div className="lg:col-span-2 saas-card p-6 flex flex-col justify-between space-y-5">
          <div>
            <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">Competency Distribution</h3>
            <p className="text-[15px] text-[var(--text-secondary)] mt-0.5 mb-4">
              Verified matches vs. missing skills across Required and Preferred tiers
            </p>

            <div className="grid grid-cols-3 gap-3 text-center mb-5">
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                <span className="font-heading text-2xl font-bold text-emerald-400 tabular-nums">
                  {analysis ? metCount : '--'}
                </span>
                <p className="text-[15px] font-semibold text-ink-primary mt-1">Verified Strong</p>
              </div>

              <div className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/25">
                <span className="font-heading text-2xl font-bold text-[var(--cp-cyan-bright)] tabular-nums">
                  {analysis ? closeCount : '--'}
                </span>
                <p className="text-[15px] font-semibold text-ink-primary mt-1">Contextual</p>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
                <span className="font-heading text-2xl font-bold text-rose-400 tabular-nums">
                  {analysis ? gapCount : '--'}
                </span>
                <p className="text-[15px] font-semibold text-ink-primary mt-1">Missing Gaps</p>
              </div>
            </div>

            {chartData.length > 0 && (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(75,173,255,0.14)"
                      vertical={false}
                    />
                    <XAxis dataKey="tier" stroke="#A9B8D0" fontSize={12} tickLine={false} />
                    <YAxis allowDecimals={false} stroke="#A9B8D0" fontSize={12} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#171c24',
                        borderColor: 'rgba(75,173,255,0.35)',
                        borderRadius: '0.75rem',
                        fontSize: '13px',
                        color: '#F4F7FF',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#A9B8D0' }} />
                    <Bar dataKey="Verified" fill="#39C5FF" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Contextual" fill="#8174FF" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Missing" fill="#FB7185" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
            <span className="text-ink-muted">
              {analysis?.nlp_model_used
                ? `Engine: ${analysis.nlp_model_used}`
                : 'Role Catalog Benchmark'}
            </span>
            <Link
              to="/dashboard/roadmap"
              className="font-semibold text-[var(--cp-cyan-bright)] hover:text-[var(--cp-cyan-bright)] flex items-center gap-1"
            >
              <span>Open Learning Roadmap</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Comparison Matrix */}
      <div className="saas-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">Skill Comparison Matrix</h3>
            <p className="text-[15px] text-[var(--text-secondary)]">
              Documented CV evidence vs. {selectedRoleObj?.title || 'role'} requirements
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {['all', 'Required', 'Preferred'].map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  tierFilter === tier
                    ? 'bg-[var(--ui-surface-raised)] text-[var(--accent-primary)] border border-[var(--accent-primary)]'
                    : 'bg-[var(--ui-bg)] border border-[var(--border-subtle)] text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {tier === 'all' ? 'All Tiers' : `${tier} Only`}
              </button>
            ))}
          </div>
        </div>

        {loadingRoles || analyzing ? (
          <LoadingSkeleton count={4} className="h-20" />
        ) : filteredMatrix.length === 0 ? (
          <div className="py-8 text-center text-xs text-ink-muted">
            No benchmark skills found for this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMatrix.map((skill) => (
              <div
                key={`${skill.importance}-${skill.name}`}
                className="p-4 rounded-xl bg-surface-inset/80 border border-border space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink-primary">{skill.name}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded border font-medium ${
                        skill.importance === 'Required'
                          ? 'bg-brand-500/10 border-brand-500/25 text-brand-300'
                          : 'bg-surface-elevated border-border text-ink-muted'
                      }`}
                    >
                      {skill.importance} • {skill.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[14px] text-[var(--text-muted)]">
                      Match:{' '}
                      <strong className="text-ink-primary">
                        {analysis ? `${skill.current}%` : '--'}
                      </strong>{' '}
                      / {skill.required}%
                    </span>
                    {getStatusBadge(skill.status)}
                  </div>
                </div>

                <div className="relative w-full h-2 bg-surface rounded-full overflow-hidden border border-border">
                  <div
                    className={`h-full ${getBarColor(skill.status)} rounded-full transition-all duration-500`}
                    style={{ width: `${skill.current}%` }}
                  />
                </div>

                {skill.detail && (
                  <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">{skill.detail}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recommendations */}
      <div className="saas-card p-6 space-y-5">
        <div>
          <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
            Recommended Learning Priorities
          </h3>
          <p className="text-[15px] text-[var(--text-secondary)] mt-0.5">
            Actionable steps derived from missing required and preferred competencies
          </p>
        </div>

        {recommendations.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendations.map((rec) => (
              <div
                key={`${rec.type}-${rec.skill}`}
                className="bg-surface-inset/80 rounded-xl p-5 border border-border flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[14px] font-semibold tracking-normal px-2 py-0.5 rounded bg-brand-500/15 text-[var(--cp-cyan-bright)] border border-brand-500/25">
                      {rec.type}
                    </span>
                    <span className="text-[14px] text-[var(--text-muted)]">{rec.category}</span>
                  </div>
                  <h4 className="text-[16px] font-semibold text-[var(--text-primary)] mb-1">{rec.skill}</h4>
                  <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed mb-3">{rec.desc}</p>
                </div>

                <div className="pt-3 border-t border-border">
                  <Link
                    to="/dashboard/roadmap"
                    className="text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Explore roadmap resources</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 bg-surface-inset/60 border border-border rounded-xl text-center text-xs text-ink-secondary flex flex-col items-center gap-2">
            <Lightbulb className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
            <span>
              {analysis
                ? 'All benchmark skills for this role are verified in your resume!'
                : 'Upload a resume and run skill gap analysis to generate tailored learning priorities.'}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
