import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  History,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  ThumbsDown,
  ThumbsUp,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'

const FASTAPI_BASE_URL = API_BASE_URL

const JOB_ROLES = [
  'Full Stack Developer',
  'Software Developer',
  'Frontend Developer',
  'Backend Developer',
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'Python Developer',
  'Java Developer',
  'Cloud Engineer',
]

const INTERVIEW_TYPES = [
  {
    id: 'Mixed',
    name: 'Mixed (Recommended)',
    desc: 'Balanced blend of Technical, Resume Projects & Behavioral',
  },
  {
    id: 'Technical',
    name: 'Technical',
    desc: 'Core language mechanics, system architecture & debugging',
  },
  {
    id: 'Resume-Based',
    name: 'Resume-Based',
    desc: 'Questions tailored to your resume projects & skill gaps',
  },
  {
    id: 'Behavioral',
    name: 'Behavioral (STAR)',
    desc: 'Team collaboration, conflict resolution & ownership',
  },
  {
    id: 'HR',
    name: 'HR & Cultural Fit',
    desc: 'Career motivation, communication & growth mindset',
  },
]

const DIFFICULTIES = [
  { id: 'Beginner', name: 'Beginner' },
  { id: 'Intermediate', name: 'Intermediate' },
  { id: 'Advanced', name: 'Advanced' },
]

const QUESTION_COUNTS = [5, 10, 15]

export default function MockInterviewPage() {
  const { user, session, activeProfile, profile } = useAuth()
  const { toast } = useToast()

  // 'configure' | 'interview' | 'report'
  const [stage, setStage] = useState('configure')

  const [selectedRole, setSelectedRole] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search)
      return (
        p.get('role') ||
        activeProfile?.target_job_role ||
        profile?.target_job_role ||
        'Full Stack Developer'
      )
    } catch {
      return activeProfile?.target_job_role || profile?.target_job_role || 'Full Stack Developer'
    }
  })

  const [selectedType, setSelectedType] = useState('Mixed')
  const [selectedDifficulty, setSelectedDifficulty] = useState('Intermediate')
  const [questionCount, setQuestionCount] = useState(5)
  const [userResumes, setUserResumes] = useState([])
  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [previousSessions, setPreviousSessions] = useState([])
  const [interviewError, setInterviewError] = useState('')

  // Active Interview State
  const [activeSessionId, setActiveSessionId] = useState('')
  const [currentQuestion, setCurrentQuestion] = useState(null)
  const [currentQuestionNumber, setCurrentQuestionNumber] = useState(1)
  const [totalQuestions, setTotalQuestions] = useState(5)
  const [userAnswer, setUserAnswer] = useState('')
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false)
  const [latestEvaluation, setLatestEvaluation] = useState(null)
  const [followUpBanner, setFollowUpBanner] = useState('')
  const [isLastQuestion, setIsLastQuestion] = useState(false)
  const [showExitConfirm, setShowExitConfirm] = useState(false)

  // Timer State
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [timerRunning, setTimerRunning] = useState(false)
  const timerRef = useRef(null)

  // Speech Recognition (STT) & Speech Synthesis (TTS)
  const [isListening, setIsListening] = useState(false)
  const [speechSupported] = useState(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  )
  const [isSpeakingQuestion, setIsSpeakingQuestion] = useState(false)
  const recognitionRef = useRef(null)

  // Final Report State
  const [finalReport, setFinalReport] = useState(null)
  const [openAccordion, setOpenAccordion] = useState(null)

  const syncRoleKey = `${activeProfile?.target_job_role || ''}::${stage}`
  const [prevSyncRoleKey, setPrevSyncRoleKey] = useState(syncRoleKey)
  if (syncRoleKey !== prevSyncRoleKey) {
    setPrevSyncRoleKey(syncRoleKey)
    if (activeProfile?.target_job_role && stage === 'configure') {
      const p = new URLSearchParams(window.location.search)
      if (!p.get('role')) {
        setSelectedRole(activeProfile.target_job_role)
      }
    }
  }

  const getAuthToken = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session?.access_token) return data.session.access_token
      } catch {}
    }
    return session?.access_token || `demo-token-${user?.id || 'guest'}`
  }, [session?.access_token, user?.id])

  // Web Speech API setup
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return undefined

    const reco = new SpeechRecognition()
    reco.continuous = true
    reco.interimResults = true
    reco.lang = 'en-US'

    reco.onresult = (event) => {
      let transcript = ''
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        transcript += event.results[i][0].transcript
      }
      if (transcript) {
        setUserAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript))
      }
    }

    reco.onerror = () => setIsListening(false)
    reco.onend = () => setIsListening(false)
    recognitionRef.current = reco

    return () => {
      try {
        reco.stop()
      } catch {}
    }
  }, [])

  const toggleListening = () => {
    if (!recognitionRef.current) return
    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      try {
        recognitionRef.current.start()
        setIsListening(true)
      } catch (err) {
        console.warn('Speech recognition error:', err)
      }
    }
  }

  const speakQuestion = (text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    if (isSpeakingQuestion) {
      window.speechSynthesis.cancel()
      setIsSpeakingQuestion(false)
      return
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1.0
    utterance.pitch = 1.0
    utterance.onend = () => setIsSpeakingQuestion(false)
    utterance.onerror = () => setIsSpeakingQuestion(false)
    setIsSpeakingQuestion(true)
    window.speechSynthesis.speak(utterance)
  }

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
    }
  }, [currentQuestion])

  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((s) => s + 1)
      }, 1000)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [timerRunning])

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60)
    const remaining = secs % 60
    return `${mins.toString().padStart(2, '0')}:${remaining.toString().padStart(2, '0')}`
  }

  const fetchResumesAndHistory = useCallback(async () => {
    const token = await getAuthToken()
    const uid = user?.id || 'guest'
    const isLiveSupabaseUser =
      isSupabaseConfigured() && uid && !uid.startsWith('demo-') && uid !== 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/resumes`, {
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
      })
      if (res.ok) {
        const list = await res.json()
        setUserResumes(list)
        if (list.length > 0) setSelectedResumeId((prev) => prev || list[0].id)
      }
    } catch {}

    let loadedHistory = []
    try {
      const histRes = await fetch(`${FASTAPI_BASE_URL}/interviews`, {
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
      })
      if (histRes.ok) {
        const hist = await histRes.json()
        if (Array.isArray(hist)) {
          loadedHistory = hist
        }
      }
    } catch {}

    if (loadedHistory.length === 0 && isLiveSupabaseUser) {
      try {
        const { data } = await supabase
          .from('interview_sessions')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
        if (Array.isArray(data)) {
          loadedHistory = data
        }
      } catch {}
    }

    setPreviousSessions(loadedHistory)
  }, [getAuthToken, user?.id])

  useEffect(() => {
    let ignore = false
    async function init() {
      if (!ignore) {
        await fetchResumesAndHistory()
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [fetchResumesAndHistory])

  const handleStartInterview = async () => {
    setIsStarting(true)
    setInterviewError('')
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    const payload = {
      job_role: selectedRole,
      interview_type: selectedType,
      difficulty: selectedDifficulty,
      question_count: questionCount,
      resume_id: selectedResumeId || null,
    }

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid,
        },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        const data = await res.json()
        setActiveSessionId(data.session_id)
        setCurrentQuestion(data.first_question)
        setCurrentQuestionNumber(1)
        setTotalQuestions(data.total_questions || questionCount)
        setIsLastQuestion(false)
        setLatestEvaluation(null)
        setFollowUpBanner('')
        setUserAnswer('')
        setElapsedSeconds(0)
        setTimerRunning(true)
        setStage('interview')
        setIsStarting(false)
        return
      } else {
        const errData = await res.json().catch(() => ({}))
        setInterviewError(errData.detail || 'Could not start mock interview session.')
      }
    } catch {
      setInterviewError(
        `Could not reach ${FASTAPI_BASE_URL}/interviews/start. Start the FastAPI backend to generate real AI interview questions and evaluations.`
      )
    }

    setIsStarting(false)
  }

  const handleSubmitAnswer = async () => {
    if (!userAnswer.trim() || isSubmittingAnswer) return
    setIsSubmittingAnswer(true)
    setInterviewError('')
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/${activeSessionId}/answers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid,
        },
        body: JSON.stringify({
          question_id: currentQuestion.question_id,
          answer_text: userAnswer,
          duration_seconds: elapsedSeconds,
        }),
      })

      if (res.ok) {
        const evalData = await res.json()
        setLatestEvaluation(evalData)
        if (evalData.follow_up_question) {
          setFollowUpBanner(evalData.follow_up_question)
        }
        setIsLastQuestion(currentQuestionNumber >= totalQuestions)
        setIsSubmittingAnswer(false)
        return
      } else {
        const errData = await res.json().catch(() => ({}))
        setInterviewError(errData.detail || 'Could not evaluate answer.')
      }
    } catch {
      setInterviewError(
        `Could not reach ${FASTAPI_BASE_URL}/interviews/${activeSessionId}/answers. Ensure the backend server is running.`
      )
    }

    setIsSubmittingAnswer(false)
  }

  const handleCompleteInterview = async () => {
    setTimerRunning(false)
    setInterviewError('')
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/${activeSessionId}/complete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
      })
      if (res.ok) {
        const reportData = await res.json()
        setFinalReport(reportData)
        setStage('report')
        fetchResumesAndHistory()
        toast?.success?.('Interview report finalized!')
        return
      } else {
        const errData = await res.json().catch(() => ({}))
        setInterviewError(errData.detail || 'Could not finalize interview report.')
      }
    } catch {
      setInterviewError(
        `Could not reach ${FASTAPI_BASE_URL}/interviews/${activeSessionId}/complete. Ensure the backend server is running.`
      )
    }
  }

  const handleNextQuestion = async () => {
    setInterviewError('')
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    if (isLastQuestion) {
      await handleCompleteInterview()
      return
    }

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/${activeSessionId}/next-question`, {
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid },
      })
      if (res.ok) {
        const data = await res.json()
        if (data.has_next && data.question) {
          setUserAnswer('')
          setLatestEvaluation(null)
          setFollowUpBanner('')
          setCurrentQuestion(data.question)
          setCurrentQuestionNumber(data.question.question_number)
          setIsLastQuestion(data.question.question_number >= totalQuestions)
          return
        }
        await handleCompleteInterview()
        return
      } else {
        const errData = await res.json().catch(() => ({}))
        setInterviewError(errData.detail || 'Failed to load next question.')
      }
    } catch {
      setInterviewError('Could not reach the backend to fetch the next question.')
    }
  }

  const handleExportReport = () => {
    if (!finalReport) return
    const blob = new Blob([JSON.stringify(finalReport, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Interview_Report_${(finalReport.job_role || 'Session').replace(/\s+/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      {stage === 'configure' && (
        <div className="space-y-6">
          <SectionHeader
            badge="Real-Time Rubric"
            title="AI Mock Interview Studio"
            subtitle="Configure role-tailored interview rounds powered by your backend evaluation engine and browser speech APIs."
            icon={MessageSquare}
            action={
              previousSessions.length > 0 ? (
                <div className="text-[15px] text-[var(--text-secondary)] bg-surface px-3.5 py-2 rounded-xl border border-border">
                  Recorded Sessions:{' '}
                  <strong className="text-ink-primary">{previousSessions.length}</strong>
                </div>
              ) : null
            }
          />

          {interviewError && (
            <div
              role="alert"
              className="saas-card border-rose-500/30 bg-rose-500/10 p-4 flex items-start gap-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{interviewError}</span>
            </div>
          )}

          {/* Setup Card */}
          <div className="saas-card p-6 sm:p-8 space-y-6">
            <div>
              <label className="block text-[14px] font-semibold text-[var(--text-secondary)] mb-2">
                1. Target Job Role
              </label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full text-xs bg-surface-inset border border-border rounded-xl px-4 py-3 font-semibold text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              >
                {JOB_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[var(--text-secondary)] mb-2.5">
                2. Interview Type
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {INTERVIEW_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedType(t.id)}
                    className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${
                      selectedType === t.id
                        ? 'border-brand-500 bg-brand-500/12'
                        : 'border-border hover:border-border-strong bg-surface-inset/70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-xs font-semibold ${
                          selectedType === t.id ? 'text-[var(--cp-cyan-bright)]' : 'text-ink-primary'
                        }`}
                      >
                        {t.name}
                      </span>
                      {selectedType === t.id && (
                        <CheckCircle2 className="w-4 h-4 text-[var(--cp-cyan-bright)] shrink-0" />
                      )}
                    </div>
                    <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">{t.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
              <div>
                <label className="block text-[14px] font-semibold text-[var(--text-secondary)] mb-2.5">
                  3. Difficulty Level
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDifficulty(d.id)}
                      className={`py-3 px-2 rounded-xl text-center border text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                        selectedDifficulty === d.id
                          ? 'border-[var(--accent-primary)] bg-[var(--ui-surface-raised)] text-[var(--accent-primary)]'
                          : 'border-border bg-surface-inset text-ink-secondary hover:border-border-strong'
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[14px] font-semibold text-[var(--text-secondary)] mb-2.5">
                  4. Question Count
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {QUESTION_COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setQuestionCount(count)}
                      className={`py-2.5 px-2 rounded-xl text-center border text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                        questionCount === count
                          ? 'border-[var(--accent-primary)] bg-[var(--ui-surface-raised)] text-[var(--accent-primary)]'
                          : 'border-border bg-surface-inset text-ink-secondary hover:border-border-strong'
                      }`}
                    >
                      {count} Questions
                      <span className="block text-xs font-normal opacity-80 mt-0.5">
                        {count === 5 ? '~10 mins' : count === 10 ? '~20 mins' : '~35 mins'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-surface-inset rounded-xl border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-[var(--cp-cyan-bright)] shrink-0" />
                <div>
                  <h4 className="text-xs font-semibold text-ink-primary">
                    Resume Context Personalization
                  </h4>
                  <p className="text-[15px] text-[var(--text-secondary)]">
                    Reference projects, verified skills, and detected skill gaps from your uploaded
                    CV.
                  </p>
                </div>
              </div>

              {userResumes.length > 0 ? (
                <select
                  value={selectedResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  aria-label="Select Resume for Interview Context"
                  className="text-xs font-semibold bg-surface border border-brand-500/30 text-brand-300 px-3 py-1.5 rounded-lg max-w-[220px]"
                >
                  {userResumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.file_name || 'Uploaded Resume'}
                    </option>
                  ))}
                </select>
              ) : (
                <Link
                  to="/dashboard/upload-resume"
                  className="text-xs font-semibold text-[var(--cp-cyan-bright)] hover:underline shrink-0"
                >
                  Attach CV →
                </Link>
              )}
            </div>

            <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-[15px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <span>Written &amp; voice response • Genuine backend rubric evaluation</span>
              </div>

              <button
                type="button"
                onClick={handleStartInterview}
                disabled={isStarting}
                className="w-full sm:w-auto cosmic-btn-primary px-7 py-3 text-sm disabled:opacity-50 cursor-pointer"
              >
                {isStarting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Starting Session...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Interview Simulation</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Interview History Section */}
          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <h3 className="type-card-title text-[var(--text-primary)]">Interview History</h3>
              </div>
              <button
                type="button"
                onClick={fetchResumesAndHistory}
                className="text-xs font-semibold text-ink-muted hover:text-[var(--cp-cyan-bright)] flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {previousSessions.length === 0 ? (
              <p className="text-[15px] text-[var(--text-muted)] text-center py-6">
                No recorded interview sessions yet. Start a simulation above to track history and
                rubric scores.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {previousSessions.map((sess, idx) => (
                  <div
                    key={sess.id || sess.session_id || idx}
                    className="p-4 rounded-xl bg-surface-inset/70 border border-border flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-ink-primary truncate">
                        {sess.job_role || 'Mock Interview'}
                      </h4>
                      <p className="text-[15px] text-[var(--text-muted)] font-mono mt-0.5">
                        {sess.difficulty || 'Intermediate'} • {sess.interview_type || 'Mixed'} •{' '}
                        {sess.created_at
                          ? new Date(sess.created_at).toLocaleDateString()
                          : 'Recorded'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-[var(--cp-cyan-bright)]">
                        {sess.overall_score != null ? `${Math.round(sess.overall_score)}%` : 'Saved'}
                      </span>
                      {Array.isArray(sess.questions_feedback) &&
                        sess.questions_feedback.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setFinalReport(sess)
                              setStage('report')
                            }}
                            className="px-2.5 py-1 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink-primary hover:border-brand-500/50 cursor-pointer"
                          >
                            View Report
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: ACTIVE INTERVIEW */}
      {stage === 'interview' && currentQuestion && (
        <div className="space-y-6">
          <div className="saas-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1 max-w-md">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-primary">
                <span>
                  Question {currentQuestionNumber} of {totalQuestions}
                </span>
                <span className="text-[var(--cp-cyan-bright)]">
                  {Math.round((currentQuestionNumber / totalQuestions) * 100)}%
                </span>
              </div>
              <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden border border-border">
                <div
                  className="h-full bg-gradient-to-r from-[#39C5FF] via-[#347DFF] to-[#8174FF] rounded-full transition-all duration-500"
                  style={{ width: `${(currentQuestionNumber / totalQuestions) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-inset border border-border rounded-xl text-xs font-mono text-ink-primary">
                <Clock className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <span>{formatTime(elapsedSeconds)}</span>
              </div>

              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="text-[15px] text-[var(--text-secondary)] hover:text-ink-primary underline cursor-pointer"
              >
                {timerRunning ? 'Pause' : 'Resume'}
              </button>

              <button
                type="button"
                onClick={() => setShowExitConfirm(true)}
                className="px-3 py-1.5 border border-border-strong bg-surface-elevated hover:bg-surface text-ink-primary text-xs font-semibold rounded-xl cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>

          {interviewError && (
            <div
              role="alert"
              className="saas-card border-rose-500/30 bg-rose-500/10 p-3.5 flex items-start gap-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{interviewError}</span>
            </div>
          )}

          {/* Question Card */}
          <div className="saas-card p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="saas-badge-brand">
                  {currentQuestion.category || 'Interview Question'}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-surface-inset border border-border text-ink-secondary text-xs font-semibold uppercase">
                  {currentQuestion.difficulty || selectedDifficulty}
                </span>
              </div>

              <button
                type="button"
                onClick={() => speakQuestion(currentQuestion.question_text)}
                title="Read question aloud"
                className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isSpeakingQuestion
                    ? 'bg-brand-500 text-white border-brand-500'
                    : 'bg-surface-inset hover:bg-surface-elevated border-border text-ink-secondary'
                }`}
              >
                {isSpeakingQuestion ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">{isSpeakingQuestion ? 'Stop' : 'Listen'}</span>
              </button>
            </div>

            <h2 className="font-heading text-base sm:text-lg font-semibold text-[var(--cp-text-primary)] leading-relaxed">
              {currentQuestion.question_text}
            </h2>

            {currentQuestion.key_competencies?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[14px] text-[var(--text-muted)] font-semibold mr-1">Focus Areas:</span>
                {currentQuestion.key_competencies.map((comp, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 bg-surface-inset border border-border rounded-md text-xs text-ink-secondary font-medium"
                  >
                    {comp}
                  </span>
                ))}
              </div>
            )}
          </div>

          {followUpBanner && (
            <div className="saas-card border-indigo-500/30 bg-indigo-500/10 p-4 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-indigo-300">AI Follow-Up Question</h4>
                <p className="text-[15px] text-ink-primary mt-0.5 leading-relaxed">{followUpBanner}</p>
              </div>
            </div>
          )}

          {/* Answer Composer */}
          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[15px] font-medium text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                <span>Your Response</span>
              </label>

              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isListening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-surface-inset hover:bg-surface-elevated border border-border text-ink-secondary'
                  }`}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{isListening ? 'Stop Recording' : 'Speak Answer (Mic)'}</span>
                </button>
              )}
            </div>

            <textarea
              rows={6}
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (
                  (e.ctrlKey || e.metaKey) &&
                  e.key === 'Enter' &&
                  !isSubmittingAnswer &&
                  latestEvaluation === null &&
                  userAnswer.trim()
                ) {
                  e.preventDefault()
                  handleSubmitAnswer()
                }
              }}
              disabled={isSubmittingAnswer || latestEvaluation !== null}
              placeholder="Structure your explanation clearly: 1) Core concept, 2) Implementation architecture, and 3) Concrete trade-offs..."
              className="w-full text-xs bg-surface-inset border border-border rounded-xl p-4 text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:opacity-75 leading-relaxed"
            />

            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>{userAnswer.trim().split(/\s+/).filter(Boolean).length} words</span>
              <span>Shortcut: Ctrl + Enter to submit</span>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              {!latestEvaluation ? (
                <button
                  type="button"
                  onClick={handleSubmitAnswer}
                  disabled={isSubmittingAnswer || !userAnswer.trim()}
                  className="cosmic-btn-primary px-6 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingAnswer ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Evaluating with Rubric...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Answer</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="cosmic-btn-primary px-6 py-2.5 text-sm cursor-pointer"
                >
                  <span>{isLastQuestion ? 'Complete Interview & View Report' : 'Next Question'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {latestEvaluation && (
            <div className="saas-card p-6 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[var(--cp-cyan-bright)]" />
                  <h3 className="type-card-title text-[var(--text-primary)]">AI Answer Evaluation</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[14px] text-[var(--text-muted)]">Question Score:</span>
                  <span className="text-lg font-bold text-[var(--cp-cyan-bright)]">
                    {latestEvaluation.score} / 10
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-1">
                {[
                  { label: 'Technical', val: latestEvaluation.technical_score },
                  { label: 'Clarity', val: latestEvaluation.clarity_score },
                  { label: 'Relevance', val: latestEvaluation.relevance_score },
                  { label: 'Completeness', val: latestEvaluation.completeness_score },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-2.5 bg-surface-inset border border-border rounded-xl text-center"
                  >
                    <span className="text-[14px] text-[var(--text-muted)] block uppercase font-semibold">
                      {metric.label}
                    </span>
                    <span className="text-sm font-bold text-ink-primary">
                      {metric.val ?? '--'}/10
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
                {latestEvaluation.feedback}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="p-3 bg-emerald-500/8 border border-emerald-500/25 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                    <ThumbsUp className="w-3.5 h-3.5" /> Key Strengths
                  </span>
                  <p className="text-[15px] text-ink-primary leading-relaxed">
                    {latestEvaluation.strengths}
                  </p>
                </div>

                <div className="p-3 bg-amber-500/8 border border-amber-500/25 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-[var(--cp-cyan-bright)] flex items-center gap-1">
                    <ThumbsDown className="w-3.5 h-3.5" /> Areas for Improvement
                  </span>
                  <p className="text-[15px] text-ink-primary leading-relaxed">
                    {latestEvaluation.areas_for_improvement}
                  </p>
                </div>
              </div>

              {latestEvaluation.suggested_improved_answer && (
                <div className="p-4 bg-surface-inset border border-brand-500/25 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-[var(--cp-cyan-bright)] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Suggested Model Answer
                  </span>
                  <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed italic">
                    &ldquo;{latestEvaluation.suggested_improved_answer}&rdquo;
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: FINAL REPORT */}
      {stage === 'report' && finalReport && (
        <div className="space-y-6">
          <SectionHeader
            badge="Completed"
            title="Mock Interview Audit Report"
            subtitle={`Evaluation for ${finalReport.job_role} (${finalReport.difficulty || selectedDifficulty} • ${finalReport.interview_type || selectedType})`}
            icon={Award}
            action={
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="px-4 py-2 border border-border-strong bg-surface hover:bg-surface-elevated text-ink-primary text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
                  <span>Export Report (JSON)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStage('configure')}
                  className="cosmic-btn-primary px-4 py-2 text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Practice Another</span>
                </button>
              </div>
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="saas-card p-7 flex flex-col items-center justify-center text-center">
              <div className="relative w-36 h-36 flex items-center justify-center my-2">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-surface-muted"
                    strokeWidth="3.4"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  {Number(finalReport.overall_score) > 0 && (
                    <path
                      stroke="#39C5FF"
                      strokeDasharray={`${finalReport.overall_score}, 100`}
                      strokeWidth="3.4"
                      strokeLinecap="round"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  )}
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="font-heading text-3xl font-bold text-[var(--cp-text-primary)] tabular-nums">
                    {finalReport.overall_score ?? '--'}
                  </span>
                  <span className="text-xs font-semibold text-ink-muted uppercase tracking-widest mt-0.5">
                    Overall
                  </span>
                </div>
              </div>

              <h3 className="text-base font-semibold mt-1 text-ink-primary">
                {finalReport.overall_score >= 80
                  ? 'Strong Performance'
                  : finalReport.overall_score >= 60
                  ? 'Promising Performance'
                  : 'Needs Further Practice'}
              </h3>
              <p className="text-[15px] text-[var(--text-secondary)] mt-1 max-w-xs">
                {finalReport.summary_feedback}
              </p>
            </div>

            <div className="lg:col-span-2 saas-card p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-semibold text-ink-primary mb-1">
                  Competency Performance
                </h3>
                <p className="text-[15px] text-[var(--text-secondary)] mb-6">
                  Aggregated across evaluated interview questions
                </p>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center text-xs font-semibold mb-1">
                      <span className="text-ink-primary">
                        Technical Knowledge &amp; Problem Solving
                      </span>
                      <span className="text-ink-primary font-bold">
                        {finalReport.technical_knowledge_score ?? '--'}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-brand-500 rounded-full transition-all duration-700"
                        style={{ width: `${finalReport.technical_knowledge_score ?? 0}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center text-xs font-semibold mb-1">
                      <span className="text-ink-primary">Communication Clarity &amp; Structure</span>
                      <span className="text-ink-primary font-bold">
                        {finalReport.communication_clarity_score ?? '--'}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                        style={{ width: `${finalReport.communication_clarity_score ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {finalReport.topics_to_revise?.length > 0 && (
                <div className="mt-6 pt-4 border-t border-border">
                  <span className="text-[14px] font-semibold text-[var(--text-secondary)] block mb-2">
                    Topics to Revise
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {finalReport.topics_to_revise.map((t, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 bg-brand-500/10 text-brand-300 border border-brand-500/25 rounded-lg text-xs font-medium"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {finalReport.questions_feedback?.length > 0 && (
            <div className="saas-card p-6 space-y-4">
              <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">Question-by-Question Audit</h3>

              <div className="space-y-3">
                {finalReport.questions_feedback.map((item, idx) => (
                  <div
                    key={idx}
                    className="border border-border rounded-xl overflow-hidden bg-surface-inset/70"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenAccordion((prev) => (prev === idx ? null : idx))}
                      className="w-full p-4 flex items-center justify-between text-left hover:bg-surface-elevated/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-brand-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {item.question_order}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-xs font-semibold text-ink-primary truncate">
                            {item.question_text}
                          </h4>
                          <span className="text-[14px] text-[var(--text-muted)]">
                            Score: {item.score} / 10
                          </span>
                        </div>
                      </div>
                      {openAccordion === idx ? (
                        <ChevronUp className="w-5 h-5 text-ink-muted shrink-0" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-ink-muted shrink-0" />
                      )}
                    </button>

                    {openAccordion === idx && (
                      <div className="p-4 pt-3 space-y-3 border-t border-border bg-surface">
                        <div>
                          <span className="text-xs font-semibold text-ink-muted block uppercase mb-1">
                            Your Answer
                          </span>
                          <p className="text-[15px] text-ink-primary bg-surface-inset p-3 rounded-lg border border-border leading-relaxed italic">
                            &ldquo;{item.user_answer}&rdquo;
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div className="bg-emerald-500/8 p-3 rounded-lg border border-emerald-500/25">
                            <strong className="text-emerald-400 font-semibold block mb-0.5">
                              Strengths
                            </strong>
                            <p className="text-ink-secondary leading-relaxed">{item.strengths}</p>
                          </div>
                          <div className="bg-amber-500/8 p-3 rounded-lg border border-amber-500/25">
                            <strong className="text-[var(--cp-cyan-bright)] font-semibold block mb-0.5">
                              Room to Grow
                            </strong>
                            <p className="text-ink-secondary leading-relaxed">
                              {item.areas_for_improvement}
                            </p>
                          </div>
                        </div>

                        {item.suggested_improved_answer && (
                          <div className="p-3 bg-surface-inset border border-brand-500/25 rounded-lg text-xs space-y-1">
                            <strong className="text-[var(--cp-cyan-bright)] font-semibold block">
                              Suggested Model Answer
                            </strong>
                            <p className="text-ink-secondary leading-relaxed">
                              {item.suggested_improved_answer}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {finalReport.recommended_next_interview && (
            <div className="saas-card saas-gradient-hero p-6 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-[var(--cp-cyan-bright)] uppercase tracking-widest flex items-center gap-1.5">
                  <Target className="w-4 h-4" /> Recommended Next Session
                </span>
                <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
                  {finalReport.recommended_next_interview.interview_type} (
                  {finalReport.recommended_next_interview.difficulty})
                </h3>
                <p className="text-[15px] text-[var(--text-secondary)] max-w-xl leading-relaxed">
                  {finalReport.recommended_next_interview.rationale}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDifficulty(
                    finalReport.recommended_next_interview.difficulty || 'Intermediate'
                  )
                  setStage('configure')
                }}
                className="cosmic-btn-primary px-6 py-3 text-sm shrink-0 cursor-pointer"
              >
                Configure Next Session →
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={showExitConfirm}
        onClose={() => setShowExitConfirm(false)}
        onConfirm={() => {
          setShowExitConfirm(false)
          setTimerRunning(false)
          setStage('configure')
        }}
        title="Exit Interview Simulation?"
        description="Your already-submitted answers remain recorded on the backend, and the session timer will stop."
        confirmLabel="Exit to Setup"
        variant="warning"
      />
    </div>
  )
}
