import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  FileSearch,
  FileText,
  Info,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  Terminal,
  UploadCloud,
  User,
  X,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'
import AIRecommendationsView from '../components/common/AIRecommendationsView'
import { useToast } from '../components/ui/ToastProvider'

const FASTAPI_BASE_URL = API_BASE_URL

const SLUG_TO_MODEL_ROLE = {
  'software-developer': 'Software Engineer',
  'software-engineer': 'Software Engineer',
  'full-stack-developer': 'Full Stack Developer',
  'data-analyst': 'Data Analyst',
  'data-scientist': 'Data Scientist',
  'machine-learning-engineer': 'ML Engineer',
  'ml-engineer': 'ML Engineer',
  'python-developer': 'Backend Developer',
  'java-developer': 'Java Developer',
  'frontend-developer': 'Frontend Developer',
  'backend-developer': 'Backend Developer',
  'cloud-engineer': 'Software Engineer',
}

function toSlug(roleStr) {
  return (roleStr || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function normalizeAnalysisPayload(data, fallbackRole) {
  if (!data || typeof data !== 'object') return null
  if (!data.career_analysis && data.match_score !== undefined) {
    return data
  }
  const matchedList = data.career_analysis?.matched_skills || []
  const inferredList = data.career_analysis?.inferred_skills || []
  const rawScore = data.career_analysis?.match_score ?? data.match_score ?? 0
  const strictScore = data.career_analysis?.strict_match_score
  const resolvedRole = data.career_analysis?.target_role || data.target_role || fallbackRole

  return {
    ...data,
    target_role: resolvedRole,
    match_score: Math.round(rawScore),
    scoring_breakdown: data.scoring_breakdown || {
      overall_match_score: Math.round(rawScore),
      required_skills_score: Math.round(strictScore !== undefined ? strictScore : rawScore),
      preferred_skills_score: null,
      weights_applied: { required_weight: 1.0, preferred_weight: 0.0 },
      formula_explanation: `Trained Model V2 calculated match score: ${rawScore}%${
        strictScore !== undefined ? ` (strict explicit match: ${strictScore}%)` : ''
      } for ${resolvedRole}.`,
    },
    matched_skills: Array.isArray(data.matched_skills)
      ? data.matched_skills
      : matchedList.map((s) => {
          const inf = inferredList.find(
            (item) =>
              item.skill?.toLowerCase() === s.toLowerCase() ||
              item.canonical?.toLowerCase() === s.toLowerCase()
          )
          return {
            name: s,
            match_type: inf ? 'alias' : 'exact',
            evidence: inf?.evidence || `Documented competence in ${s} extracted by Model V2.`,
          }
        }),
    missing_required_skills: Array.isArray(data.missing_required_skills)
      ? data.missing_required_skills
      : (data.career_analysis?.missing_skills || []).map((m) => ({
          name: m,
          category: 'Core Requirement',
          action_tip: `Build a project demonstrating practical experience with ${m}.`,
        })),
    missing_preferred_skills: Array.isArray(data.missing_preferred_skills)
      ? data.missing_preferred_skills
      : [],
    student_information: data.student_information || {},
    ai_recommendations: data.ai_recommendations,
    recommendation_quality: data.recommendation_quality,
    technical_quality: data.technical_quality,
    resume_advice_notice: data.resume_advice_notice,
    models_used: data.models_used || {
      model_v2: 'spaCy Custom NER + Rule Extractor',
      model_v4_1: 'Qwen2.5-1.5B-Instruct + Fine-tuned LoRA Adapter',
    },
  }
}

const DEFAULT_SUPPORTED_ROLES = [
  'Frontend Developer',
  'Software Engineer',
  'Full Stack Developer',
  'Data Scientist',
  'Data Analyst',
  'ML Engineer',
  'Backend Developer',
  'Java Developer',
]

export default function ResumeAnalysisPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const fileInputRef = useRef(null)
  const { user, session, activeProfile, profile } = useAuth()
  const { toast } = useToast()

  const roleParam = searchParams.get('role') || ''

  const [resumesList, setResumesList] = useState([])
  const [selectedResumeId, setSelectedResumeId] = useState(
    () => location.state?.resumeRecord?.id || ''
  )
  const [selectedResumeRecord, setSelectedResumeRecord] = useState(
    () => location.state?.resumeRecord || null
  )
  const [selectedPdfFile, setSelectedPdfFile] = useState(
    () => location.state?.resumeFile || null
  )
  const [supportedRoles, setSupportedRoles] = useState(DEFAULT_SUPPORTED_ROLES)
  const [roleMode, setRoleMode] = useState('curated') // 'curated' | 'custom'
  const [targetRoleSlug, setTargetRoleSlug] = useState(() => {
    if (roleParam) return toSlug(roleParam)
    const active = activeProfile?.target_job_role || profile?.target_job_role
    return active ? toSlug(active) : 'frontend-developer'
  })
  const [targetRole, setTargetRole] = useState(() => {
    if (roleParam) {
      const slug = toSlug(roleParam)
      return SLUG_TO_MODEL_ROLE[slug] || roleParam.replace(/-/g, ' ')
    }
    return activeProfile?.target_job_role || profile?.target_job_role || 'Frontend Developer'
  })
  const [learningTime, setLearningTime] = useState('2 hours per day')
  const [careerGoal, setCareerGoal] = useState('Prepare for campus placements')
  const [customJobDescription, setCustomJobDescription] = useState('')

  // Benchmark Config Modal
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [roleBenchmark, setRoleBenchmark] = useState(null)
  const [reqWeightPct, setReqWeightPct] = useState(70)
  const [prefWeightPct, setPrefWeightPct] = useState(30)
  const [weightsCustomized, setWeightsCustomized] = useState(false)

  // Execution & Results State
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisStage, setAnalysisStage] = useState('')
  const [analysisError, setAnalysisError] = useState('')
  const [analysisData, setAnalysisData] = useState(null)
  const [loadingResumes, setLoadingResumes] = useState(true)
  const [loadingSavedAnalysis, setLoadingSavedAnalysis] = useState(false)
  const [downloadingResume, setDownloadingResume] = useState(false)
  const [openSection, setOpenSection] = useState('strengths')
  const [activeEvidenceSkill, setActiveEvidenceSkill] = useState(null)

  const getAuthToken = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session?.access_token) return data.session.access_token
      } catch {}
    }
    return session?.access_token || ''
  }, [session?.access_token, user?.id])

  const userId = user?.id || ''
  const hasInitialResume = Boolean(location.state?.resumeRecord)

  const fetchResumes = useCallback(async () => {
    setLoadingResumes(true)
    const list = []
    const token = await getAuthToken()
    const uid = userId || 'guest'

    try {
      try {
        const res = await fetch(`${FASTAPI_BASE_URL}/resumes`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-user-id': uid,
          },
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) list.push(...data)
        }
      } catch {}

      if (isSupabaseConfigured() && userId && !userId.startsWith('demo-')) {
        try {
          const { data } = await supabase
            .from('resumes')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
          if (Array.isArray(data)) {
            for (const item of data) {
              if (!list.some((r) => r.id === item.id)) {
                list.push(item)
              }
            }
          }
        } catch {}
      }

      try {
        const cached = JSON.parse(localStorage.getItem(`careerpilot_resumes_${uid}`) || '[]')
        for (const item of cached) {
          if (!list.some((r) => r.id === item.id)) {
            list.push(item)
          }
        }
      } catch {}

      setResumesList(list)
      if (list.length > 0 && !hasInitialResume) {
        setSelectedResumeId((prev) => prev || list[0].id)
        setSelectedResumeRecord((prev) => prev || list[0])
      }
    } finally {
      setLoadingResumes(false)
    }
  }, [getAuthToken, hasInitialResume, userId])

  // Automatically restore saved Supabase analysis for the active resume + target role without re-running Qwen
  useEffect(() => {
    if (!selectedResumeId || selectedPdfFile) return undefined
    let ignore = false

    async function restoreSavedAnalysis() {
      setLoadingSavedAnalysis(true)
      try {
        const token = await getAuthToken()
        let restoredRow = null

        if (token) {
          try {
            const roleQuery =
              roleMode === 'curated' && targetRole
                ? `?target_role=${encodeURIComponent(targetRole)}`
                : ''
            const res = await fetch(
              `${FASTAPI_BASE_URL}/resumes/${selectedResumeId}/analyses${roleQuery}`,
              { headers: { Authorization: `Bearer ${token}` } }
            )
            if (res.ok) {
              const payload = await res.json()
              restoredRow = payload?.latest_analysis || null
            }
          } catch {}
        }

        if (!restoredRow && isSupabaseConfigured() && userId) {
          try {
            const { data } = await supabase
              .from('resume_analyses')
              .select('*')
              .eq('user_id', userId)
              .eq('resume_id', selectedResumeId)
              .order('created_at', { ascending: false })
            if (Array.isArray(data) && data.length > 0) {
              const normTarget = (targetRole || '').trim().toLowerCase()
              restoredRow =
                data.find((row) => {
                  const raw = row.raw_ai_response || {}
                  const rowRole = (
                    raw.target_role ||
                    raw.career_analysis?.target_role ||
                    ''
                  )
                    .trim()
                    .toLowerCase()
                  return !normTarget || rowRole === normTarget
                }) || null
            }
          } catch {}
        }

        if (ignore) return

        if (restoredRow) {
          const raw = restoredRow.raw_ai_response || restoredRow
          const normalized = normalizeAnalysisPayload(
            {
              ...raw,
              id: restoredRow.id || raw.id,
              resume_id: selectedResumeId,
              created_at: restoredRow.created_at || raw.created_at,
              cached: true,
              persisted: true,
            },
            targetRole
          )
          setAnalysisData(normalized)
        } else {
          setAnalysisData(null)
        }
      } finally {
        if (!ignore) setLoadingSavedAnalysis(false)
      }
    }

    restoreSavedAnalysis()
    return () => {
      ignore = true
    }
  }, [getAuthToken, roleMode, selectedPdfFile, selectedResumeId, targetRole, userId])

  // Fetch supported roles
  useEffect(() => {
    let ignore = false
    async function loadRoles() {
      try {
        const res = await fetch(`${FASTAPI_BASE_URL}/roles`)
        if (res.ok) {
          const roles = await res.json()
          if (!ignore && Array.isArray(roles) && roles.length > 0) {
            setSupportedRoles(roles)
          }
        }
      } catch (err) {
        console.warn('Could not fetch roles from backend, using default catalog:', err)
      }
    }
    loadRoles()
    return () => {
      ignore = true
    }
  }, [])

  // Sync role when ?role= or activeProfile changes
  const activeRoleKey = `${roleParam}::${activeProfile?.target_job_role || ''}::${roleMode}`
  const [prevRoleKey, setPrevRoleKey] = useState(activeRoleKey)
  if (activeRoleKey !== prevRoleKey) {
    setPrevRoleKey(activeRoleKey)
    if (roleMode === 'curated') {
      const sourceRole = roleParam || activeProfile?.target_job_role || ''
      if (sourceRole) {
        const slug = toSlug(sourceRole)
        setTargetRoleSlug(slug)
        const matched =
          SLUG_TO_MODEL_ROLE[slug] ||
          supportedRoles.find((r) => toSlug(r) === slug) ||
          sourceRole.replace(/-/g, ' ')
        if (matched) setTargetRole(matched)
      }
    }
  }

  // Fetch Benchmark details from GET /api/job-roles/{slug}
  useEffect(() => {
    if (roleMode !== 'curated' || !targetRoleSlug) return undefined
    let ignore = false

    async function loadBenchmark() {
      try {
        const token = await getAuthToken()
        const res = await fetch(`${FASTAPI_BASE_URL}/job-roles/${targetRoleSlug}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!ignore && res.ok) {
          const data = await res.json()
          setRoleBenchmark(data)
          const weights = data.scoring_weights || data.weights
          if (weights && !weightsCustomized) {
            const req = Math.round(
              (weights.required_percentage ?? weights.required_weight ?? 0.7) * 100
            )
            setReqWeightPct(req)
            setPrefWeightPct(100 - req)
          }
        }
      } catch {}
    }

    loadBenchmark()
    return () => {
      ignore = true
    }
  }, [targetRoleSlug, roleMode, weightsCustomized, getAuthToken])

  useEffect(() => {
    let ignore = false
    async function init() {
      if (!ignore) {
        await fetchResumes()
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [fetchResumes])

  useEffect(() => {
    if (!showConfigModal) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowConfigModal(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showConfigModal])

  const handleResumeChange = (e) => {
    const id = e.target.value
    setSelectedPdfFile(null)
    setAnalysisData(null)
    setSelectedResumeId(id)
    const found = resumesList.find((r) => r.id === id)
    setSelectedResumeRecord(found || null)
  }

  const handleDownloadActiveResume = async () => {
    if (!selectedResumeRecord?.id) return
    setDownloadingResume(true)
    try {
      const token = await getAuthToken()
      if (token) {
        const res = await fetch(`${FASTAPI_BASE_URL}/resumes/${selectedResumeRecord.id}/signed-url`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          const data = await res.json()
          if (data?.signed_url) {
            window.open(data.signed_url, '_blank', 'noopener,noreferrer')
            return
          }
        }
      }
      if (isSupabaseConfigured() && selectedResumeRecord.file_path) {
        const { data, error } = await supabase.storage
          .from('resumes')
          .createSignedUrl(selectedResumeRecord.file_path, 3600)
        if (!error && data?.signedUrl) {
          window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
          return
        }
      }
      toast?.error?.('Could not generate signed URL for this resume.')
    } finally {
      setDownloadingResume(false)
    }
  }

  const handleExportReport = () => {
    if (!analysisData) {
      toast?.info?.('Run an analysis first to export the JSON audit report.')
      return
    }
    const blob = new Blob([JSON.stringify(analysisData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `CareerPilot_Audit_${(analysisData.target_role || 'Report').replace(/\s+/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleRunAnalysis = async (forceReanalyze = false) => {
    if (isAnalyzing) return
    if (roleMode === 'custom' && !customJobDescription.trim()) {
      setAnalysisError('Please paste a custom job description before running analysis.')
      return
    }

    setIsAnalyzing(true)
    setAnalysisError('')
    setAnalysisStage('Preparing resume for analysis...')

    try {
      const token = await getAuthToken()
      const uid = user?.id || 'guest'

      let fileToSend = selectedPdfFile

      if (!fileToSend && selectedResumeRecord?.file_path && isSupabaseConfigured()) {
        setAnalysisStage('Loading saved resume...')
        try {
          const { data, error } = await supabase.storage
            .from('resumes')
            .download(selectedResumeRecord.file_path)
          if (!error && data) {
            fileToSend = new File([data], selectedResumeRecord.file_name || 'resume.pdf', {
              type: 'application/pdf',
            })
          }
        } catch (err) {
          console.warn('Could not download resume from Supabase storage:', err)
        }
      }

      // 1. Model V2 + V4.1 Endpoint (curated mode with default weights and PDF file)
      if (fileToSend && roleMode === 'curated' && !weightsCustomized) {
        setAnalysisStage('Analyzing technical skills and generating AI recommendations...')
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 240000)
        try {
          const formData = new FormData()
          formData.append('file', fileToSend)
          formData.append('target_role', targetRole)
          formData.append('learning_time', learningTime)
          formData.append('career_goal', careerGoal)
          if (selectedResumeId && !selectedPdfFile) {
            formData.append('resume_id', selectedResumeId)
          }
          if (forceReanalyze) {
            formData.append('force_reanalyze', 'true')
          }

          const res = await fetch(`${FASTAPI_BASE_URL}/analyze-resume`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'x-user-id': uid,
              'x-user-email': user?.email || '',
              'x-user-name': user?.user_metadata?.full_name || '',
            },
            body: formData,
            signal: controller.signal,
          })

          if (res.ok) {
            setAnalysisStage('Finalizing analysis report...')
            const data = await res.json()
            const normalized = normalizeAnalysisPayload(data, targetRole)
            setAnalysisData(normalized)
            if (data.resume_id && !selectedResumeId) {
              setSelectedResumeId(data.resume_id)
              setSelectedPdfFile(null)
              fetchResumes()
            }
            toast?.success?.(
              data.cached ? 'Loaded saved AI Resume Analysis!' : 'AI Resume Analysis complete!'
            )
            return
          }

          const errJson = await res.json().catch(() => ({}))
          setAnalysisError(errJson.detail || `Analysis request failed (${res.status}). Please retry.`)
          return
        } catch (err) {
          if (err?.name === 'AbortError') {
            setAnalysisError('Resume analysis timed out. Please retry.')
            return
          }
          console.warn('Failed to call trained AI models endpoint:', err)
        } finally {
          clearTimeout(timeoutId)
        }
      }

      // 2. /api/resumes/analyze (Custom JD, custom scoring weights, or stored text)
      setAnalysisStage('Evaluating role skill alignment...')
      let resolvedResumeId = selectedResumeId || (selectedResumeRecord?.id ?? null)
      let resolvedResumeText = selectedResumeRecord?.extracted_text || null

      if (!resolvedResumeId && !resolvedResumeText && selectedPdfFile) {
        try {
          const uploadForm = new FormData()
          uploadForm.append('file', selectedPdfFile)
          const uploadRes = await fetch(`${FASTAPI_BASE_URL}/resumes/upload`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'x-user-id': uid,
              'x-user-email': user?.email || '',
              'x-user-name': user?.user_metadata?.full_name || '',
            },
            body: uploadForm,
          })
          if (uploadRes.ok) {
            const uploaded = await uploadRes.json()
            resolvedResumeId = uploaded.id
            resolvedResumeText = uploaded.extracted_text
            setSelectedResumeId(uploaded.id)
            setSelectedResumeRecord(uploaded)
            fetchResumes()
          }
        } catch {}
      }

      if (!resolvedResumeText && selectedResumeRecord?.parsed_data) {
        const pd = selectedResumeRecord.parsed_data
        const parts = [
          pd.full_name || '',
          pd.summary || '',
          (pd.technical_skills || []).length
            ? `Technical Skills: ${pd.technical_skills.join(', ')}`
            : '',
          (pd.soft_skills || []).length ? `Soft Skills: ${pd.soft_skills.join(', ')}` : '',
          ...(pd.projects || []).map(
            (p) => `${p.title || ''} ${(p.technologies || []).join(' ')} ${p.description || ''}`
          ),
        ].filter(Boolean)
        if (parts.length > 0) resolvedResumeText = parts.join('\n')
      }

      const payload = {
        resume_id: resolvedResumeId,
        resume_text: resolvedResumeText,
        target_role_slug: roleMode === 'curated' ? targetRoleSlug : null,
        custom_job_description: roleMode === 'custom' ? customJobDescription : null,
        weights_override: {
          required_percentage: reqWeightPct / 100,
          preferred_percentage: prefWeightPct / 100,
          required_weight: reqWeightPct / 100,
          preferred_weight: prefWeightPct / 100,
        },
      }

      const fallbackController = new AbortController()
      const fallbackTimeout = setTimeout(() => fallbackController.abort(), 30000)
      try {
        const res = await fetch(`${FASTAPI_BASE_URL}/resumes/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-user-id': uid,
          },
          body: JSON.stringify(payload),
          signal: fallbackController.signal,
        })

        if (res.ok) {
          const data = await res.json()
          setAnalysisError('')
          setAnalysisData(data)
          toast?.success?.('Weighted role analysis complete!')
          return
        }

        const errJson = await res.json().catch(() => ({}))
        setAnalysisError(errJson.detail || 'Analysis request returned an error.')
      } catch (err) {
        setAnalysisError(
          err?.name === 'AbortError'
            ? 'Analysis request timed out. Please retry.'
            : `Could not reach the FastAPI analysis backend at ${FASTAPI_BASE_URL}. Ensure the server is running and try again.`
        )
      } finally {
        clearTimeout(fallbackTimeout)
      }
    } finally {
      setIsAnalyzing(false)
      setAnalysisStage('')
    }
  }

  const toggleSection = (id) => {
    setOpenSection((prev) => (prev === id ? null : id))
  }

  const getScoreTheme = (score) => {
    if (score >= 80) {
      return {
        stroke: '#10b981',
        verdict: 'Strong Skill Alignment',
        desc: 'Your resume documents high alignment with core requirements for this role.',
      }
    }
    if (score >= 60) {
      return {
        stroke: '#39C5FF',
        verdict: 'Moderate Alignment (Bridge Gaps)',
        desc: 'You possess foundational skills but should address a few core and preferred gaps.',
      }
    }
    return {
      stroke: '#8174FF',
      verdict: 'Early Stage Alignment',
      desc: 'Targeted project work and technical practice recommended to meet role expectations.',
    }
  }

  const activeScore = analysisData?.match_score ?? 0
  const scoreTheme = getScoreTheme(activeScore)

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      <SectionHeader
        badge="Explainable NLP & Weights"
        title="AI Resume Analysis & Role Alignment"
        subtitle="Audit your CV against industry benchmarks or custom job descriptions with configurable required and preferred skill weights."
        icon={FileSearch}
        action={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportReport}
              className="px-3.5 py-2 border border-border-strong bg-surface hover:bg-surface-elevated text-ink-primary text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard/upload-resume')}
              className="cosmic-btn-primary px-4 py-2 text-sm cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Upload New CV</span>
            </button>
          </div>
        }
      />

      {/* Disclaimer */}
      <div className="cosmic-panel-quiet border-[var(--border-subtle)] bg-[var(--ui-surface)]/90 p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
        <div className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
          <strong className="font-semibold text-[#F4F7FF]">Skill Alignment Notice:</strong> Match
          scores quantify documented keyword and evidence alignment in your CV. They do not
          guarantee interview selection or hiring outcomes.
        </div>
      </div>

      {/* Control Panel */}
      <div className="saas-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
            <span className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
              AI Pipeline:
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-[#16794C] border border-emerald-500/25">
              Model V2 (spaCy NER)
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-500/15 text-[var(--cp-cyan-bright)] border border-brand-500/25">
              Model V4.1 (Qwen2.5-1.5B LoRA)
            </span>
          </div>
          <span className="text-[14px] text-[var(--text-muted)]">Local FastAPI inference</span>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            if (file.name.toLowerCase().endsWith('.pdf')) {
              setSelectedPdfFile(file)
              setAnalysisError('')
            } else {
              setAnalysisError('Only PDF files are supported for direct PDF analysis.')
            }
          }}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Step 1: Resume Selection */}
          <div className="space-y-2">
            <label className="block text-[14px] font-semibold text-[var(--text-secondary)]">
              1. Resume PDF Document
            </label>

            {selectedPdfFile ? (
              <div className="p-3 bg-surface-inset border border-emerald-500/40 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-[#16794C] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <p className="text-[15px] font-semibold text-ink-primary truncate">
                      {selectedPdfFile.name}
                    </p>
                    <p className="text-[15px] text-[var(--text-muted)]">
                      {(selectedPdfFile.size / 1024).toFixed(0)} KB • Ready for Model V2 extraction
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPdfFile(null)}
                  aria-label="Remove PDF file"
                  className="p-1 hover:bg-surface-elevated text-ink-muted hover:text-[#C83A3A] rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : loadingResumes ? (
              <div className="p-3.5 bg-surface-inset border border-border rounded-xl animate-pulse space-y-2">
                <div className="h-4 w-2/3 bg-surface-elevated rounded" />
                <div className="h-3 w-1/3 bg-surface-elevated rounded" />
              </div>
            ) : resumesList.length > 0 ? (
              <div className="space-y-2.5">
                <select
                  value={selectedResumeId}
                  onChange={handleResumeChange}
                  className="w-full text-xs bg-surface-inset border border-border text-ink-primary rounded-xl px-3.5 py-2.5 font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  {resumesList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.file_name || 'Resume Document'} (
                      {r.uploaded_at || r.created_at
                        ? new Date(r.uploaded_at || r.created_at).toLocaleDateString()
                        : 'Recent'}
                      )
                    </option>
                  ))}
                </select>
                {selectedResumeRecord && (
                  <div className="p-3 rounded-xl bg-surface-inset/80 border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink-primary truncate">
                        My Resume: {selectedResumeRecord.file_name}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {loadingSavedAnalysis
                          ? 'Checking saved analysis...'
                          : analysisData
                          ? `Analyzed${
                              analysisData.created_at
                                ? ` on ${new Date(analysisData.created_at).toLocaleDateString()}`
                                : ''
                            } • ${analysisData.target_role || targetRole}`
                          : 'Pending Analysis'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDownloadActiveResume}
                        disabled={downloadingResume}
                        className="px-2.5 py-1 rounded-lg border border-border bg-surface-elevated hover:text-[var(--cp-cyan-bright)] font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>View / Download</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg border border-border bg-surface-elevated hover:text-[var(--cp-cyan-bright)] font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>Replace</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3.5 bg-surface-inset border border-dashed border-border-strong hover:border-brand-500/60 rounded-xl flex items-center justify-between gap-3 transition-colors">
                <span className="text-[15px] text-[var(--text-secondary)]">
                  No resume uploaded yet. Upload your CV to get started.
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 border border-border-strong bg-surface-elevated hover:bg-brand-500 hover:text-white text-ink-primary text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <UploadCloud className="w-3.5 h-3.5" /> Select PDF
                </button>
              </div>
            )}
            <p className="text-[15px] text-[var(--text-muted)]">
              Model V2 parses name, CGPA, education, projects, and skills from your document.
            </p>
          </div>

          {/* Step 2: Benchmark & Weights */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[14px] font-semibold text-[var(--text-secondary)]">
                2. Target Benchmark
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoleMode('curated')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    roleMode === 'curated'
                      ? 'bg-[var(--ui-surface-raised)] text-[var(--accent-primary)] border border-[var(--accent-primary)]'
                      : 'bg-[var(--ui-bg)] text-ink-secondary border border-[var(--border-subtle)] hover:text-ink-primary'
                  }`}
                >
                  Curated Role
                </button>
                <button
                  type="button"
                  onClick={() => setRoleMode('custom')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    roleMode === 'custom'
                      ? 'bg-[var(--ui-surface-raised)] text-[var(--accent-primary)] border border-[var(--accent-primary)]'
                      : 'bg-[var(--ui-bg)] text-ink-secondary border border-[var(--border-subtle)] hover:text-ink-primary'
                  }`}
                >
                  Custom JD
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfigModal(true)}
                  title="Configure Scoring Weights"
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-surface-inset hover:bg-surface-elevated text-ink-secondary hover:text-[var(--cp-cyan-bright)] border border-border flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Sliders className="w-3 h-3" />
                  <span>
                    Weights ({reqWeightPct}/{prefWeightPct})
                  </span>
                </button>
              </div>
            </div>

            {roleMode === 'curated' ? (
              <select
                value={targetRole}
                onChange={(e) => {
                  setTargetRole(e.target.value)
                  setTargetRoleSlug(toSlug(e.target.value))
                }}
                aria-label="Target Job Role"
                className="w-full text-xs bg-surface-inset border border-border text-ink-primary rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              >
                {supportedRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            ) : (
              <div>
                <textarea
                  rows={4}
                  value={customJobDescription}
                  onChange={(e) => setCustomJobDescription(e.target.value)}
                  placeholder="Paste the full job description here (required skills, preferred skills, responsibilities)..."
                  className="w-full text-xs bg-surface-inset border border-border text-ink-primary rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
                <p className="text-[15px] text-[var(--text-muted)] mt-1">
                  Analyzed via <code>POST /api/resumes/analyze</code> JD parser and configurable
                  scoring weights.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[15px] font-medium text-ink-muted uppercase tracking-wider mb-1">
                  Daily Learning Time
                </label>
                <select
                  value={learningTime}
                  onChange={(e) => setLearningTime(e.target.value)}
                  className="w-full text-xs bg-surface-inset border border-border text-ink-primary rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  <option value="1 hour per day">1 hour per day</option>
                  <option value="2 hours per day">2 hours per day</option>
                  <option value="3-4 hours per day">3-4 hours per day</option>
                  <option value="Full time / 6+ hours per day">Full time / 6+ hours per day</option>
                </select>
              </div>

              <div>
                <label className="block text-[15px] font-medium text-ink-muted uppercase tracking-wider mb-1">
                  Career Objective
                </label>
                <select
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                  className="w-full text-xs bg-surface-inset border border-border text-ink-primary rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  <option value="Prepare for campus placements">Prepare for campus placements</option>
                  <option value="Get an entry-level job">Get an entry-level job</option>
                  <option value="Crack technical interviews">Crack technical interviews</option>
                  <option value="Switch domain / Upskill">Switch domain / Upskill</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {analysisError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-[#F5C6C6] bg-[#FCECEC] flex items-center gap-2.5 text-xs text-[#C83A3A] animate-fade-in"
          >
            <AlertTriangle className="w-4 h-4 text-[#C83A3A] shrink-0" />
            <span>{analysisError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between pt-3 border-t border-border gap-4">
          <div className="text-[15px] text-[var(--text-secondary)] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
            <span>Uses spaCy NER V2 &amp; Qwen2.5-1.5B LoRA V4.1 or weighted role scoring</span>
          </div>

          <button
            type="button"
            onClick={() => handleRunAnalysis(Boolean(analysisData))}
            disabled={isAnalyzing}
            className="w-full sm:w-auto cosmic-btn-primary px-7 py-3 text-sm disabled:opacity-50 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Analyzing Resume...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{analysisData ? 'Reanalyze Resume' : 'Run AI Analysis'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Benchmark Weights Configuration Modal */}
      {showConfigModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="weights-modal-title"
          onClick={() => setShowConfigModal(false)}
        >
          <div
            className="saas-card w-full max-w-lg p-6 bg-surface border border-border-strong shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
                <h3 id="weights-modal-title" className="font-heading text-sm font-semibold text-[var(--cp-text-primary)]">
                  Role Benchmark: {roleBenchmark?.title || 'Scoring Configuration'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                aria-label="Close scoring configuration"
                className="text-ink-muted hover:text-ink-primary p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[15px] text-[var(--text-secondary)]">
              Customize scoring weights applied during <code>/api/resumes/analyze</code>. Required
              and preferred percentages always sum to 100%.
            </p>

            <div className="space-y-4 py-2">
              <div>
                <div className="flex justify-between text-xs font-semibold text-ink-primary mb-1">
                  <span>Required Skills Weight Factor</span>
                  <span className="text-[var(--cp-cyan-bright)]">{reqWeightPct}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="90"
                  value={reqWeightPct}
                  onChange={(e) => {
                    const req = parseInt(e.target.value, 10)
                    setReqWeightPct(req)
                    setPrefWeightPct(100 - req)
                    setWeightsCustomized(true)
                  }}
                  className="w-full accent-brand-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-ink-primary mb-1">
                  <span>Preferred Skills Weight Factor</span>
                  <span className="text-[var(--cp-cyan-bright)]">{prefWeightPct}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="50"
                  value={prefWeightPct}
                  onChange={(e) => {
                    const pref = parseInt(e.target.value, 10)
                    setPrefWeightPct(pref)
                    setReqWeightPct(100 - pref)
                    setWeightsCustomized(true)
                  }}
                  className="w-full accent-brand-500"
                />
              </div>

              {roleBenchmark && (
                <div className="bg-surface-inset rounded-xl p-3.5 border border-border text-xs space-y-2">
                  <div className="font-semibold text-ink-primary">
                    Required Skills ({roleBenchmark.required_skills?.length || 0}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roleBenchmark.required_skills?.map((s, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-surface-elevated border border-border rounded text-[15px] font-medium text-[var(--text-primary)]"
                      >
                        {s.name}
                      </span>
                    ))}
                  </div>

                  <div className="font-semibold text-ink-primary pt-1">
                    Preferred Skills ({roleBenchmark.preferred_skills?.length || 0}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roleBenchmark.preferred_skills?.map((s, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-surface-elevated border border-border rounded text-xs text-ink-muted"
                      >
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-between gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setReqWeightPct(70)
                  setPrefWeightPct(30)
                  setWeightsCustomized(false)
                }}
                className="px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-ink-primary cursor-pointer"
              >
                Reset to Role Defaults
              </button>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="cosmic-btn-primary px-4 py-2 text-xs cursor-pointer"
              >
                Apply Weights
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extracted Profile from Model V2 */}
      {analysisData?.student_information && (
        <div className="saas-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#16794C]" />
              <h3 className="type-card-title text-[var(--text-primary)]">
                Candidate Profile Verified by Model V2
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#16794C] border border-emerald-500/25">
                spaCy Custom NER
              </span>
            </div>
            {analysisData.student_information.cgpa && (
              <span className="text-xs font-semibold text-[#B47808] bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/30">
                CGPA: {analysisData.student_information.cgpa}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-ink-muted block text-[13px] font-medium mb-0.5">
                Candidate Name
              </span>
              <span className="font-semibold text-ink-primary text-sm">
                {analysisData.student_information.name || 'Not detected'}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[13px] font-medium mb-0.5">
                Contact
              </span>
              <span className="font-medium text-ink-secondary">
                {analysisData.student_information.email || 'N/A'}{' '}
                {analysisData.student_information.phone
                  ? `• ${analysisData.student_information.phone}`
                  : ''}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[13px] font-medium mb-0.5">
                Institution
              </span>
              <span className="font-medium text-ink-secondary truncate block">
                {analysisData.student_information.college_candidates?.[0] ||
                  analysisData.student_information.education?.[0] ||
                  'Not specified'}
              </span>
            </div>
          </div>

          {analysisData.student_information.projects?.length > 0 && (
            <div className="pt-2 border-t border-border">
              <span className="text-ink-muted text-[14px] font-semibold tracking-normal block mb-1.5">
                Extracted Project Evidence
              </span>
              <div className="space-y-1.5">
                {analysisData.student_information.projects.slice(0, 3).map((p, i) => (
                  <p
                    key={i}
                    className="text-[15px] text-[var(--text-secondary)] italic bg-surface-inset px-3 py-1.5 rounded-lg border border-border"
                  >
                    &ldquo;{p}&rdquo;
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Analysis Results vs Loading vs Empty State */}
      {isAnalyzing ? (
        <div className="saas-card p-6 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-[var(--cp-cyan-bright)] animate-spin mx-auto" />
          <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
            {analysisStage || 'Running NLP & Role Alignment Engine...'}
          </h3>
          <p className="text-[15px] text-[var(--text-secondary)] max-w-md mx-auto">
            Extracting candidate evidence and evaluating alignment against your target criteria.
          </p>
        </div>
      ) : analysisData ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Circular Score Ring */}
            <div className="saas-card p-7 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <div className="pointer-events-none absolute top-0 right-0 w-44 h-44 bg-brand-500/10 rounded-full blur-2xl" />

              <div className="relative w-40 h-40 flex items-center justify-center my-2">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-surface-muted"
                    strokeWidth="3.4"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    stroke={scoreTheme.stroke}
                    strokeDasharray={`${activeScore}, 100`}
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    className="transition-all duration-1000 ease-out"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-4xl font-bold tracking-tight text-ink-primary">
                    {activeScore}%
                  </span>
                  <span className="text-xs font-semibold text-ink-muted uppercase tracking-widest mt-0.5">
                    Skill Match
                  </span>
                </div>
              </div>

              <h3 className="text-base font-semibold mt-1 text-ink-primary">{scoreTheme.verdict}</h3>
              <p className="text-[15px] text-[var(--text-secondary)] mt-1 max-w-xs leading-relaxed">
                {scoreTheme.desc}
              </p>

              <div className="mt-4 pt-3 border-t border-border w-full flex items-center justify-center gap-1.5 text-xs text-ink-secondary font-medium">
                <span>Target Role:</span>
                <span className="text-[var(--cp-cyan-bright)] font-semibold">
                  {analysisData?.target_role || targetRole}
                </span>
              </div>
            </div>

            {/* Scoring Breakdown */}
            <div className="lg:col-span-2 saas-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
                    Transparent Scoring Breakdown
                  </h3>
                  <span className="text-[14px] text-[var(--text-muted)] font-mono">
                    {analysisData?.nlp_model_used || 'Explainable Rule + Embeddings'}
                  </span>
                </div>
                <p className="text-[15px] text-[var(--text-secondary)] mb-5">
                  Computed from verified skill evidence and weighted benchmark tiers.
                </p>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center text-xs font-semibold mb-1">
                      <span className="text-ink-primary flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        Required Skills Alignment (Weight: {reqWeightPct}%)
                      </span>
                      <span className="text-ink-primary font-bold">
                        {analysisData?.scoring_breakdown?.required_skills_score !== null &&
                        analysisData?.scoring_breakdown?.required_skills_score !== undefined
                          ? `${analysisData.scoring_breakdown.required_skills_score}%`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                        style={{
                          width: `${analysisData?.scoring_breakdown?.required_skills_score ?? 0}%`,
                        }}
                      />
                    </div>
                  </div>

                  {analysisData?.scoring_breakdown?.preferred_skills_score !== null &&
                    analysisData?.scoring_breakdown?.preferred_skills_score !== undefined && (
                      <div>
                        <div className="flex justify-between items-center text-xs font-semibold mb-1">
                          <span className="text-ink-primary flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-brand-400" />
                            Preferred Skills Alignment (Weight: {prefWeightPct}%)
                          </span>
                          <span className="text-ink-primary font-bold">
                            {analysisData.scoring_breakdown.preferred_skills_score}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden border border-border">
                          <div
                            className="h-full bg-brand-500 rounded-full transition-all duration-700"
                            style={{
                              width: `${analysisData.scoring_breakdown.preferred_skills_score}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                  <div className="p-3 bg-surface-inset rounded-xl border border-border text-xs font-mono text-ink-secondary">
                    {analysisData?.scoring_breakdown?.formula_explanation ||
                      `Score = (${reqWeightPct}% × Required Match) + (${prefWeightPct}% × Preferred Match) = ${activeScore}%.`}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-[15px] text-[var(--text-secondary)]">
                  Validate your conceptual depth in an interactive simulation.
                </span>
                <Link
                  to={`/dashboard/mock-interview?role=${encodeURIComponent(
                    analysisData?.target_role || targetRole
                  )}`}
                  className="cosmic-btn-primary px-4 py-2 text-xs"
                >
                  <Terminal className="w-4 h-4" />
                  <span>Start Mock Interview →</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Skills Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="saas-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#16794C]" />
                  <h3 className="type-card-title text-[var(--text-primary)]">
                    Matched Skills ({analysisData?.matched_skills?.length ?? 0})
                  </h3>
                </div>
                <span className="text-xs bg-emerald-500/15 text-[#16794C] border border-emerald-500/25 px-2.5 py-0.5 rounded-full font-semibold">
                  Verified in CV
                </span>
              </div>

              <p className="text-[15px] text-[var(--text-secondary)]">
                Confirmed via exact keyword match or canonical alias resolution.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {(analysisData?.matched_skills || []).length === 0 ? (
                  <p className="text-[15px] text-[var(--text-muted)] italic">
                    No matched skills detected for this benchmark.
                  </p>
                ) : (
                  (analysisData?.matched_skills || []).map((skill, idx) => (
                    <div key={`${skill.name}-${idx}`} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveEvidenceSkill((prev) =>
                            prev === skill.name ? null : skill.name
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          skill.match_type === 'exact'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16794C]'
                            : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
                        }`}
                      >
                        <span>{skill.name}</span>
                        <span className="text-xs opacity-75 font-mono">
                          [{skill.match_type === 'exact' ? 'Exact' : 'Alias'}]
                        </span>
                      </button>

                      {activeEvidenceSkill === skill.name && skill.evidence && (
                        <div className="mt-2 p-3 bg-surface-inset border border-border-strong text-ink-primary rounded-xl shadow-lg text-xs space-y-1">
                          <div className="font-semibold text-[var(--cp-cyan-bright)] flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5" /> Evidence in Resume:
                          </div>
                          <p className="text-ink-secondary text-xs italic leading-relaxed">
                            &ldquo;{skill.evidence}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2 text-xs text-ink-muted flex items-center gap-1">
                <Info className="w-3.5 h-3.5" />
                <span>Click any matched skill badge to inspect extracted CV evidence.</span>
              </div>
            </div>

            <div className="saas-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
                  <h3 className="type-card-title text-[var(--text-primary)]">Detected Skill Gaps</h3>
                </div>
                <span className="text-xs bg-brand-500/15 text-[var(--cp-cyan-bright)] border border-brand-500/25 px-2.5 py-0.5 rounded-full font-semibold">
                  Priority Focus
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="text-xs font-semibold text-[#C83A3A] uppercase tracking-wider flex items-center gap-1 mb-2">
                    <XCircle className="w-3.5 h-3.5 text-[#C83A3A]" /> Missing Required Skills
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(analysisData?.missing_required_skills || []).length === 0 ? (
                      <p className="text-[15px] text-[#16794C]">
                        No missing required skills detected.
                      </p>
                    ) : (
                      (analysisData?.missing_required_skills || []).map((skill, idx) => (
                        <div
                          key={`${skill.name}-${idx}`}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 border border-rose-500/25 text-[#C83A3A] flex items-center gap-1.5"
                        >
                          <span>{skill.name}</span>
                          <span className="text-[9px] bg-rose-500/25 text-[#C83A3A] px-1.5 py-0.5 rounded font-semibold">
                            Required
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[14px] font-semibold text-[var(--text-secondary)] flex items-center gap-1 mb-2">
                    <Award className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" /> Missing Preferred Skills
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(analysisData?.missing_preferred_skills || []).length === 0 ? (
                      <p className="text-[15px] text-[var(--text-muted)] italic">None flagged.</p>
                    ) : (
                      (analysisData?.missing_preferred_skills || []).map((skill, idx) => (
                        <div
                          key={`${skill.name}-${idx}`}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium bg-surface-inset border border-border text-ink-secondary flex items-center gap-1.5"
                        >
                          <span>{skill.name}</span>
                          <span className="text-[9px] bg-surface-elevated text-ink-muted px-1.5 py-0.5 rounded">
                            Preferred
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {analysisData?.contextual_suggestions?.length > 0 && (
            <div className="saas-card p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
                <h3 className="type-card-title text-[var(--text-primary)]">
                  Contextual Semantic Suggestions
                </h3>
                <span className="text-xs bg-brand-500/15 text-[var(--cp-cyan-bright)] border border-brand-500/25 px-2 py-0.5 rounded font-mono">
                  Sentence Transformers
                </span>
              </div>

              <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
                Related competencies inferred from project context that were not listed explicitly:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {analysisData.contextual_suggestions.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-surface-inset p-3.5 rounded-xl border border-border space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-ink-primary">
                      <span>{item.skill}</span>
                      <span className="text-xs text-[var(--cp-cyan-bright)] font-mono">
                        Confidence: {Math.round(item.confidence_score * 100)}%
                      </span>
                    </div>
                    <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
                      {item.contextual_rationale}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {analysisData?.ai_recommendations && (
            <AIRecommendationsView
              recommendations={analysisData.ai_recommendations}
              technicalQuality={analysisData.technical_quality}
              recommendationQuality={analysisData.recommendation_quality}
            />
          )}

          {(analysisData?.strengths?.length > 0 ||
            analysisData?.improvement_suggestions?.length > 0 ||
            analysisData?.next_steps?.length > 0) && (
            <div className="saas-card p-6 space-y-4">
              <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">Detailed Audit Findings</h3>

              {analysisData?.strengths?.length > 0 && (
                <div className="border border-emerald-500/25 rounded-xl overflow-hidden bg-emerald-500/5">
                  <button
                    type="button"
                    onClick={() => toggleSection('strengths')}
                    className="w-full p-4 flex items-center justify-between text-left hover:bg-emerald-500/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#16794C] shrink-0" />
                      <div>
                        <h4 className="font-heading text-sm font-semibold text-[var(--cp-text-primary)]">
                          Key Strengths ({analysisData.strengths.length})
                        </h4>
                        <p className="text-[15px] text-[var(--text-secondary)]">
                          Verified strong areas in your document
                        </p>
                      </div>
                    </div>
                    {openSection === 'strengths' ? (
                      <ChevronUp className="w-5 h-5 text-ink-muted" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-ink-muted" />
                    )}
                  </button>

                  {openSection === 'strengths' && (
                    <div className="p-4 pt-0 space-y-3 border-t border-emerald-500/20">
                      {analysisData.strengths.map((s, i) => (
                        <div
                          key={i}
                          className="bg-surface p-3.5 rounded-lg border border-emerald-500/20"
                        >
                          <h5 className="text-xs font-semibold text-[#16794C]">{s.title}</h5>
                          <p className="text-[15px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                            {s.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {analysisData?.improvement_suggestions?.length > 0 && (
                <div className="border border-amber-500/25 rounded-xl overflow-hidden bg-amber-500/5">
                  <button
                    type="button"
                    onClick={() => toggleSection('improvements')}
                    className="w-full p-4 flex items-center justify-between text-left hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 text-[var(--cp-cyan-bright)] shrink-0" />
                      <div>
                        <h4 className="font-heading text-sm font-semibold text-[var(--cp-text-primary)]">
                          Recommended Improvements ({analysisData.improvement_suggestions.length})
                        </h4>
                        <p className="text-[15px] text-[var(--text-secondary)]">
                          Actionable revisions to strengthen your resume
                        </p>
                      </div>
                    </div>
                    {openSection === 'improvements' ? (
                      <ChevronUp className="w-5 h-5 text-ink-muted" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-ink-muted" />
                    )}
                  </button>

                  {openSection === 'improvements' && (
                    <div className="p-4 pt-0 space-y-3 border-t border-amber-500/20">
                      {analysisData.improvement_suggestions.map((item, i) => (
                        <div
                          key={i}
                          className="bg-surface p-3.5 rounded-lg border border-amber-500/20"
                        >
                          <h5 className="text-xs font-semibold text-brand-300">{item.title}</h5>
                          <p className="text-[15px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {analysisData?.next_steps?.length > 0 && (
                <div className="border border-border rounded-xl overflow-hidden bg-surface-inset/60">
                  <div className="p-4 flex items-center gap-3 border-b border-border">
                    <Target className="w-5 h-5 text-[var(--cp-cyan-bright)] shrink-0" />
                    <div>
                      <h4 className="font-heading text-sm font-semibold text-[var(--cp-text-primary)]">
                        Recommended Next Steps
                      </h4>
                      <p className="text-[15px] text-[var(--text-secondary)]">
                        Prioritized actions derived from your skill gap audit
                      </p>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    {analysisData.next_steps.map((step, idx) => (
                      <div
                        key={idx}
                        className="bg-surface p-3 rounded-lg border border-border flex items-start gap-2.5"
                      >
                        <span className="w-5 h-5 rounded-full bg-brand-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="text-xs text-ink-primary font-medium leading-relaxed">
                          {step.replace(/^\d+\.\s*/, '')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="saas-card border-dashed border-border-strong p-10 sm:p-14 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-500/12 border border-brand-500/25 text-[var(--cp-cyan-bright)] flex items-center justify-center">
            <Sparkles className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">No Resume Analysis Run Yet</h3>
            <p className="text-[15px] text-[var(--text-secondary)] max-w-lg mx-auto mt-1.5 leading-relaxed">
              Select a resume document and choose a curated role or custom Job Description above,
              then click <strong className="text-[var(--cp-cyan-bright)]">Run AI Analysis</strong> to view
              authentic scoring and skill gap evidence.
            </p>
          </div>
        </div>
      )}

      <div className="saas-card saas-gradient-hero p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
            Ready to practice interview responses?
          </h3>
          <p className="text-[15px] text-[var(--text-secondary)] mt-1">
            Simulate role-specific technical and behavioral interviews with structured feedback.
          </p>
        </div>
        <Link
          to={`/dashboard/mock-interview?role=${encodeURIComponent(
            analysisData?.target_role || targetRole
          )}`}
          className="cosmic-btn-primary px-5 py-2.5 text-sm shrink-0"
        >
          <Terminal className="w-4 h-4" />
          <span>Start Mock Interview →</span>
        </Link>
      </div>
    </div>
  )
}
