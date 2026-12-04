import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  MessageSquare,
  Sparkles,
  Play,
  RotateCcw,
  Send,
  Mic,
  MicOff,
  Clock,
  Award,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Bot,
  User,
  ChevronRight,
  TrendingUp,
  Volume2,
  VolumeX,
  ArrowRight,
  BookOpen,
  Terminal,
  Target,
  ShieldCheck,
  Download,
  RefreshCw,
  FileText,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  ThumbsDown,
  Zap,
  Bookmark,
  Flag,
  Check,
  X,
  CheckSquare,
  ListOrdered,
  Layers,
  Code2
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase, isSupabaseConfigured } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'

const FASTAPI_BASE_URL = API_BASE_URL

// Available Job Roles for MCQ & AI Mock Interview
const AVAILABLE_ROLES = [
  'Java Developer',
  'Software Engineer',
  'Machine Learning Engineer',
  'Python Developer',
  'Frontend Developer',
  'Backend Developer',
  'Cloud / DevOps Engineer',
  'Data Analyst'
]

const MCQ_QUESTION_COUNTS = [5, 10, 20, 30, 50]
const MCQ_DIFFICULTIES = [
  { id: 'beginner', name: 'Beginner', desc: 'Core fundamentals & definitions' },
  { id: 'intermediate', name: 'Intermediate', desc: 'Output prediction & real-world scenarios' },
  { id: 'advanced', name: 'Advanced', desc: 'Complex algorithms, multithreading & architecture' }
]

const INTERVIEW_TYPES = [
  { id: 'Mixed', name: 'Mixed (Recommended)', desc: 'Balanced blend of Technical, Projects & Behavioral' },
  { id: 'Technical', name: 'Technical', desc: 'Language mechanics, system architecture & debugging' },
  { id: 'Resume-Based', name: 'Resume-Based', desc: 'Deep-dive questions tailored to your projects & skill gaps' },
  { id: 'Behavioral', name: 'Behavioral (STAR)', desc: 'Team collaboration, deadlines & past challenges' },
  { id: 'HR', name: 'HR & Cultural Fit', desc: 'Career motivations, work culture & communication' }
]

const AI_DIFFICULTIES = [
  { id: 'Beginner', name: 'Beginner', desc: 'Direct concepts & fundamentals' },
  { id: 'Intermediate', name: 'Intermediate', desc: 'Practical trade-offs & architecture' },
  { id: 'Advanced', name: 'Advanced', desc: 'Distributed scalability & edge-case recovery' }
]

const AI_QUESTION_COUNTS = [5, 10, 15]

export default function MockInterviewPage() {
  const { user, session, activeProfile, profile } = useAuth()
  const location = useLocation()

  // Primary Mode: 'mcq' (Technical MCQ Assessment) | 'ai_interview' (Conversational AI)
  const [activeMode, setActiveMode] = useState('mcq')

  // Auth token helper
  const getAuthToken = async () => {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session?.access_token) return data.session.access_token
      } catch {}
    }
    return session?.access_token || ''
  }

  // =========================================================================
  // STATE: MODE A - TECHNICAL MCQ ASSESSMENT
  // =========================================================================
  const [mcqStage, setMcqStage] = useState('config') // 'config' | 'exam' | 'results'
  const [mcqRole, setMcqRole] = useState('Java Developer')
  const [mcqTopic, setMcqTopic] = useState('All Topics')
  const [availableTopics, setAvailableTopics] = useState(['All Topics'])
  const [mcqDifficulty, setMcqDifficulty] = useState('intermediate')
  const [mcqCount, setMcqCount] = useState(10)
  const [mcqExamMode, setMcqExamMode] = useState('exam') // 'exam' (withheld answers) | 'practice' (instant check)
  const [mcqTimeLimitMinutes, setMcqTimeLimitMinutes] = useState(15) // 0 for untimed
  const [isStartingMcq, setIsStartingMcq] = useState(false)

  // Active MCQ Exam State
  const [mcqAttemptId, setMcqAttemptId] = useState('')
  const [mcqQuestions, setMcqQuestions] = useState([])
  const [currentMcqIndex, setCurrentMcqIndex] = useState(0)
  const [mcqUserAnswers, setMcqUserAnswers] = useState({}) // { questionId: 'A' }
  const [mcqMarkedForReview, setMcqMarkedForReview] = useState({}) // { questionId: boolean }
  const [mcqPracticeFeedback, setMcqPracticeFeedback] = useState({}) // { questionId: { is_correct, correct_answer, explanation } }
  const [isCheckingSingle, setIsCheckingSingle] = useState(false)
  const [isSubmittingMcq, setIsSubmittingMcq] = useState(false)
  const [showSubmitConfirmModal, setShowSubmitConfirmModal] = useState(false)

  // MCQ Countdown Timer
  const [mcqSecondsLeft, setMcqSecondsLeft] = useState(0)
  const [mcqTotalDurationSeconds, setMcqTotalDurationSeconds] = useState(0)
  const mcqTimerRef = useRef(null)

  // MCQ Final Results State
  const [mcqResults, setMcqResults] = useState(null)
  const [reviewFilter, setReviewFilter] = useState('all') // 'all' | 'incorrect' | 'correct' | 'marked'

  // Fetch topics whenever mcqRole changes
  useEffect(() => {
    const fetchTopics = async () => {
      try {
        const res = await fetch(`${FASTAPI_BASE_URL}/interviews/topics?role=${encodeURIComponent(mcqRole)}`)
        if (res.ok) {
          const data = await res.json()
          setAvailableTopics(['All Topics', ...(data.topics || [])])
          setMcqTopic('All Topics')
        }
      } catch (err) {
        console.warn('Failed to fetch topics:', err)
      }
    }
    fetchTopics()
  }, [mcqRole])

  // MCQ Timer Countdown
  useEffect(() => {
    if (mcqStage === 'exam' && mcqTimeLimitMinutes > 0 && mcqSecondsLeft > 0) {
      mcqTimerRef.current = setInterval(() => {
        setMcqSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(mcqTimerRef.current)
            handleAutoSubmitMcq()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      clearInterval(mcqTimerRef.current)
    }
    return () => clearInterval(mcqTimerRef.current)
  }, [mcqStage, mcqSecondsLeft, mcqTimeLimitMinutes])

  // Start MCQ Assessment
  const handleStartMcq = async () => {
    setIsStartingMcq(true)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    const payload = {
      job_role: mcqRole,
      topic: mcqTopic === 'All Topics' ? null : mcqTopic,
      difficulty: mcqDifficulty,
      question_count: mcqCount,
      mode: mcqExamMode,
      time_limit_minutes: mcqTimeLimitMinutes
    }

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/mcq/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: JSON.stringify(payload)
      })

      if (res.ok) {
        const data = await res.json()
        setMcqAttemptId(data.attempt_id)
        setMcqQuestions(data.questions)
        setCurrentMcqIndex(0)
        setMcqUserAnswers({})
        setMcqMarkedForReview({})
        setMcqPracticeFeedback({})
        const totalSecs = mcqTimeLimitMinutes * 60
        setMcqSecondsLeft(totalSecs)
        setMcqTotalDurationSeconds(totalSecs)
        setMcqStage('exam')
        setIsStartingMcq(false)
        return
      }
    } catch (err) {
      console.warn('FastAPI MCQ start error:', err)
    }
    setIsStartingMcq(false)
  }

  // Instant Check in Practice Mode
  const handleCheckPracticeQuestion = async (qId, selectedOpt) => {
    if (!selectedOpt || isCheckingSingle) return
    setIsCheckingSingle(true)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/mcq/check-single`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: JSON.stringify({
          question_id: qId,
          selected_option: selectedOpt
        })
      })

      if (res.ok) {
        const data = await res.json()
        setMcqPracticeFeedback((prev) => ({
          ...prev,
          [qId]: data
        }))
      }
    } catch (err) {
      console.warn('Practice check error:', err)
    } finally {
      setIsCheckingSingle(false)
    }
  }

  // Submit Complete MCQ Assessment
  const handleSubmitMcq = async () => {
    setIsSubmittingMcq(true)
    setShowSubmitConfirmModal(false)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    const timeSpent = mcqTimeLimitMinutes > 0 ? (mcqTotalDurationSeconds - mcqSecondsLeft) : 0

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/mcq/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: JSON.stringify({
          attempt_id: mcqAttemptId,
          answers: mcqUserAnswers,
          time_spent_seconds: timeSpent
        })
      })

      if (res.ok) {
        const data = await res.json()
        setMcqResults(data)
        setMcqStage('results')
        setIsSubmittingMcq(false)
        return
      }
    } catch (err) {
      console.warn('MCQ submit error:', err)
    }
    setIsSubmittingMcq(false)
  }

  const handleAutoSubmitMcq = () => {
    handleSubmitMcq()
  }

  // =========================================================================
  // STATE: MODE B - AI MOCK INTERVIEW (TEXT AND VOICE)
  // =========================================================================
  const [aiStage, setAiStage] = useState('config') // 'config' | 'interview' | 'report'
  const [aiRole, setAiRole] = useState('Software Engineer')
  const [aiType, setAiType] = useState('Mixed')
  const [aiDifficulty, setAiDifficulty] = useState('Intermediate')
  const [aiQuestionCount, setAiQuestionCount] = useState(5)
  const [userResumes, setUserResumes] = useState([])
  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [isStartingAi, setIsStartingAi] = useState(false)
  const [previousSessions, setPreviousSessions] = useState([])

  // Active AI Interview
  const [aiSessionId, setAiSessionId] = useState('')
  const [currentAiQuestion, setCurrentAiQuestion] = useState(null)
  const [currentAiQuestionNumber, setCurrentAiQuestionNumber] = useState(1)
  const [totalAiQuestions, setTotalAiQuestions] = useState(5)
  const [aiUserAnswer, setAiUserAnswer] = useState('')
  const [isSubmittingAiAnswer, setIsSubmittingAiAnswer] = useState(false)
  const [aiLatestEvaluation, setAiLatestEvaluation] = useState(null)
  const [aiFollowUpBanner, setAiFollowUpBanner] = useState('')
  const [isLastAiQuestion, setIsLastAiQuestion] = useState(false)
  const [aiElapsedSeconds, setAiElapsedSeconds] = useState(0)
  const aiTimerRef = useRef(null)

  // Voice STT (Whisper Audio Recording) & TTS (Edge-TTS Spoken Questions)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false)
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false)
  const [isPlayingAudio, setIsPlayingAudio] = useState(false)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const activeAudioPlayerRef = useRef(null)

  // AI Final Report
  const [aiFinalReport, setAiFinalReport] = useState(null)
  const [aiAccordionOpen, setAiAccordionOpen] = useState(null)

  // Fetch Resumes & Previous Interview Sessions
  const fetchUserData = async () => {
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/resumes`, {
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid }
      })
      if (res.ok) {
        const data = await res.json()
        setUserResumes(data || [])
        if (data?.length > 0) setSelectedResumeId(data[0].id)
      }
    } catch {}

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews`, {
        headers: { Authorization: `Bearer ${token}`, 'x-user-id': uid }
      })
      if (res.ok) {
        const hist = await res.json()
        setPreviousSessions(hist || [])
      }
    } catch {}
  }

  useEffect(() => {
    fetchUserData()
  }, [user?.id])

  // AI Interview Elapsed Timer
  useEffect(() => {
    if (aiStage === 'interview') {
      aiTimerRef.current = setInterval(() => {
        setAiElapsedSeconds((p) => p + 1)
      }, 1000)
    } else {
      clearInterval(aiTimerRef.current)
    }
    return () => clearInterval(aiTimerRef.current)
  }, [aiStage])

  // Start AI Interview
  const handleStartAiInterview = async () => {
    setIsStartingAi(true)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    const payload = {
      job_role: aiRole,
      interview_type: aiType,
      difficulty: aiDifficulty,
      question_count: aiQuestionCount,
      resume_id: selectedResumeId || null
    }

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: JSON.stringify(payload)
      })

      if (res.ok) {
        const data = await res.json()
        setAiSessionId(data.session_id)
        setCurrentAiQuestion(data.first_question)
        setCurrentAiQuestionNumber(1)
        setTotalAiQuestions(data.total_questions || aiQuestionCount)
        setIsLastAiQuestion(false)
        setAiLatestEvaluation(null)
        setAiFollowUpBanner('')
        setAiUserAnswer('')
        setAiElapsedSeconds(0)
        setAiStage('interview')
        setIsStartingAi(false)
        return
      }
    } catch (err) {
      console.warn('FastAPI AI Interview start error:', err)
    }
    setIsStartingAi(false)
  }

  // Voice Recording via Browser MediaRecorder -> Whisper STT API
  const handleToggleVoiceRecording = async () => {
    if (isRecordingVoice) {
      // Stop recording
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
      setIsRecordingVoice(false)
    } else {
      // Start recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        audioChunksRef.current = []
        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
        mediaRecorderRef.current = recorder

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data)
        }

        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop())
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
          await transcribeSpeech(audioBlob)
        }

        recorder.start()
        setIsRecordingVoice(true)
      } catch (err) {
        alert('Microphone permission is required for voice answering.')
      }
    }
  }

  const transcribeSpeech = async (blob) => {
    setIsTranscribingVoice(true)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    const formData = new FormData()
    formData.append('audio', blob, 'recording.webm')

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/ai/transcribe`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: formData
      })

      if (res.ok) {
        const data = await res.json()
        if (data.transcript) {
          setAiUserAnswer((prev) => (prev ? `${prev} ${data.transcript}` : data.transcript))
        }
      }
    } catch (err) {
      console.warn('Voice transcription error:', err)
    } finally {
      setIsTranscribingVoice(false)
    }
  }

  // Spoken Question Audio via Edge-TTS API
  const handleSpeakQuestion = async (text) => {
    if (isPlayingAudio) {
      if (activeAudioPlayerRef.current) {
        activeAudioPlayerRef.current.pause()
        activeAudioPlayerRef.current = null
      }
      setIsPlayingAudio(false)
      return
    }

    setIsPlayingAudio(true)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/ai/speak`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: JSON.stringify({ text })
      })

      if (res.ok) {
        const audioBlob = await res.blob()
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)
        activeAudioPlayerRef.current = audio

        audio.onended = () => {
          setIsPlayingAudio(false)
          activeAudioPlayerRef.current = null
        }
        audio.onerror = () => {
          setIsPlayingAudio(false)
          activeAudioPlayerRef.current = null
        }

        audio.play()
        return
      }
    } catch (err) {
      console.warn('TTS playback error:', err)
    }
    setIsPlayingAudio(false)
  }

  // Submit Answer to AI Interview
  const handleSubmitAiAnswer = async () => {
    if (!aiUserAnswer.trim() || isSubmittingAiAnswer) return
    setIsSubmittingAiAnswer(true)
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/${aiSessionId}/answers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        },
        body: JSON.stringify({
          question_id: currentAiQuestion.question_id,
          answer_text: aiUserAnswer,
          duration_seconds: aiElapsedSeconds
        })
      })

      if (res.ok) {
        const evalData = await res.json()
        setAiLatestEvaluation(evalData)
        if (evalData.follow_up_question) {
          setAiFollowUpBanner(evalData.follow_up_question)
        }
        setIsLastAiQuestion(currentAiQuestionNumber >= totalAiQuestions)
        setIsSubmittingAiAnswer(false)
        return
      }
    } catch (err) {
      console.warn('AI Answer evaluation error:', err)
    }
    setIsSubmittingAiAnswer(false)
  }

  // Advance to Next AI Question
  const handleNextAiQuestion = async () => {
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/${aiSessionId}/next-question`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        }
      })

      if (res.ok) {
        const data = await res.json()
        if (data.has_next) {
          setCurrentAiQuestion(data.question)
          setCurrentAiQuestionNumber((p) => p + 1)
          setAiUserAnswer('')
          setAiLatestEvaluation(null)
          setAiFollowUpBanner('')
          setAiElapsedSeconds(0)
          return
        }
      }
    } catch (err) {
      console.warn('Error fetching next question:', err)
    }

    // Complete session
    handleCompleteAiSession()
  }

  // Complete AI Interview & Load Final Report
  const handleCompleteAiSession = async () => {
    const token = await getAuthToken()
    const uid = user?.id || 'guest'

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/interviews/${aiSessionId}/complete`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-user-id': uid
        }
      })

      if (res.ok) {
        const rep = await res.json()
        setAiFinalReport(rep)
        setAiStage('report')
        return
      }
    } catch (err) {
      console.warn('Error completing session:', err)
    }
  }

  // Helper formatting for seconds to MM:SS
  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* =========================================================================
          TOP NAVIGATION HEADER & MODE SWITCHER
         ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md bg-[#ECFDF5] text-[#0D9488] border border-[#0D9488]/30">
              Assessment Studio
            </span>
            <span className="text-xs text-[var(--text-secondary)]">Deterministic Grading &amp; AI Interview</span>
          </div>
          <h1 className="text-2xl font-black text-[#0F172A] mt-1">Mock Interview &amp; Assessment</h1>
        </div>

        {/* Dual Mode Switcher */}
        <div className="flex items-center bg-[var(--ui-bg)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setActiveMode('mcq')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'mcq'
                ? 'bg-[#0D9488] text-white shadow-md'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Mode A: Technical MCQ Assessment</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('ai_interview')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'ai_interview'
                ? 'bg-[#0D9488] text-white shadow-md'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>Mode B: AI Mock Interview (Voice &amp; Text)</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          MODE A: TECHNICAL MCQ INTERVIEW & ASSESSMENT
         ========================================================================= */}
      {activeMode === 'mcq' && (
        <div className="space-y-6">
          {/* MCQ STAGE 1: CONFIGURATION */}
          {mcqStage === 'config' && (
            <div className="space-y-6">
              <div className="bg-[var(--ui-surface)] rounded-2xl p-6 sm:p-8 border border-[var(--border-subtle)] space-y-6 shadow-xl">
                <div>
                  <h3 className="text-lg font-black text-[#0F172A] flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-[#0D9488]" />
                    Configure Technical MCQ Exam
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Select your target engineering track, specific topic, difficulty, and examination mode.
                  </p>
                </div>

                {/* Role and Topic Selectors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                      1. Target Job Role
                    </label>
                    <select
                      value={mcqRole}
                      onChange={(e) => setMcqRole(e.target.value)}
                      className="w-full text-xs bg-[var(--ui-bg)] border border-[var(--border-strong)] rounded-xl px-4 py-3 font-semibold text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                    >
                      {AVAILABLE_ROLES.map((r) => (
                        <option key={r} value={r} className="bg-[var(--ui-bg)] text-[#0F172A]">
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                      2. Topic / Subject Focus
                    </label>
                    <select
                      value={mcqTopic}
                      onChange={(e) => setMcqTopic(e.target.value)}
                      className="w-full text-xs bg-[var(--ui-bg)] border border-[var(--border-strong)] rounded-xl px-4 py-3 font-semibold text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                    >
                      {availableTopics.map((t) => (
                        <option key={t} value={t} className="bg-[var(--ui-bg)] text-[#0F172A]">
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Difficulty Selector */}
                <div>
                  <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2.5">
                    3. Difficulty Level
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {MCQ_DIFFICULTIES.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setMcqDifficulty(d.id)}
                        className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer ${
                          mcqDifficulty === d.id
                            ? 'border-[#0D9488] bg-[#ECFDF5]'
                            : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-xs font-black ${mcqDifficulty === d.id ? 'text-[#0D9488]' : 'text-[#0F172A]'}`}>
                            {d.name}
                          </span>
                          {mcqDifficulty === d.id && <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)]">{d.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Question Count & Exam Mode */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2.5">
                      4. Number of Questions
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {MCQ_QUESTION_COUNTS.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setMcqCount(cnt)}
                          className={`py-2.5 rounded-xl text-center text-xs font-bold border transition-all cursor-pointer ${
                            mcqCount === cnt
                              ? 'border-[#0D9488] bg-[#0D9488] text-white font-black'
                              : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] text-[#475569] hover:border-[#444444]'
                          }`}
                        >
                          {cnt} Qs
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2.5">
                      5. Assessment Mode
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setMcqExamMode('exam')}
                        className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                          mcqExamMode === 'exam'
                            ? 'border-[#0D9488] bg-[#ECFDF5]'
                            : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-[#0F172A]">Exam Mode</span>
                          <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                        </div>
                        <p className="text-[10px] text-[var(--text-secondary)]">
                          Answers withheld until submission. Palette navigation &amp; timer.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMcqExamMode('practice')}
                        className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                          mcqExamMode === 'practice'
                            ? 'border-[#0D9488] bg-[#ECFDF5]'
                            : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-[#0F172A]">Practice Mode</span>
                          <HelpCircle className="w-4 h-4 text-[#16794C]" />
                        </div>
                        <p className="text-[10px] text-[var(--text-secondary)]">
                          Instant answer checking &amp; verified explanations after each option.
                        </p>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Optional Timer Selector */}
                <div>
                  <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                    6. Exam Duration (Timer)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { min: 10, label: '10 Mins' },
                      { min: 15, label: '15 Mins' },
                      { min: 30, label: '30 Mins' },
                      { min: 45, label: '45 Mins' },
                      { min: 0, label: 'Untimed' }
                    ].map((tm) => (
                      <button
                        key={tm.min}
                        type="button"
                        onClick={() => setMcqTimeLimitMinutes(tm.min)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          mcqTimeLimitMinutes === tm.min
                            ? 'border-[#0D9488] bg-[#0D9488] text-white font-black'
                            : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] text-[#475569] hover:border-[#444444]'
                        }`}
                      >
                        {tm.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Start Button */}
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleStartMcq}
                    disabled={isStartingMcq}
                    className="flex items-center gap-2 bg-[#0D9488] text-white font-black text-sm px-8 py-3.5 rounded-xl hover:bg-[#FFA500] transition-all cursor-pointer disabled:opacity-50 shadow-lg shadow-[#FF8C00]/20"
                  >
                    {isStartingMcq ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Loading Questions...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-black" />
                        Start MCQ Assessment
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MCQ STAGE 2: ACTIVE EXAMINATION INTERFACE */}
          {mcqStage === 'exam' && mcqQuestions.length > 0 && (
            <div className="space-y-6">
              {/* Top Banner: Status, Timers & Controls */}
              <div className="bg-[var(--ui-surface)] rounded-2xl p-4 sm:p-5 border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-black px-3 py-1 rounded-lg bg-[#ECFDF5] text-[#0D9488] border border-[#0D9488]/30">
                    {mcqRole}
                  </span>
                  <span className="text-xs text-[#475569] font-bold">
                    {mcqQuestions[currentMcqIndex]?.topic}
                  </span>
                  <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--ui-bg)] text-[#64748B] border border-[var(--border-subtle)]">
                    {mcqQuestions[currentMcqIndex]?.difficulty}
                  </span>
                </div>

                {/* Timer or Untimed indicator */}
                <div className="flex items-center gap-3">
                  {mcqTimeLimitMinutes > 0 ? (
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black ${
                      mcqSecondsLeft < 120
                        ? 'bg-rose-500/20 border-rose-500/50 text-[#C83A3A] animate-pulse'
                        : 'bg-[var(--ui-bg)] border-[var(--border-strong)] text-[#0F172A]'
                    }`}>
                      <Clock className="w-4 h-4 text-[#0D9488]" />
                      <span>{formatTimer(mcqSecondsLeft)}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-[var(--text-secondary)] bg-[var(--ui-bg)] px-3 py-1.5 rounded-xl border border-[var(--border-strong)]">
                      Untimed Mode
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowSubmitConfirmModal(true)}
                    className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer"
                  >
                    Finish &amp; Submit
                  </button>
                </div>
              </div>

              {/* Main Examination Grid: Question Box (Left) + Question Palette (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Main Question Card */}
                <div className="lg:col-span-3 bg-[var(--ui-surface)] rounded-2xl p-6 sm:p-8 border border-[var(--border-subtle)] space-y-6">
                  {/* Question Header */}
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                    <span className="text-xs font-bold text-[#64748B]">
                      Question {currentMcqIndex + 1} of {mcqQuestions.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const qId = mcqQuestions[currentMcqIndex].id
                        setMcqMarkedForReview((prev) => ({
                          ...prev,
                          [qId]: !prev[qId]
                        }))
                      }}
                      className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                        mcqMarkedForReview[mcqQuestions[currentMcqIndex]?.id]
                          ? 'bg-amber-500/20 text-[#B47808] border-amber-500/40'
                          : 'bg-[var(--ui-bg)] text-[#64748B] border-[var(--border-strong)] hover:text-[#0F172A]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {mcqMarkedForReview[mcqQuestions[currentMcqIndex]?.id] ? 'Marked for Review' : 'Mark for Review'}
                    </button>
                  </div>

                  {/* Question Text (with Code Snippet support) */}
                  <div className="space-y-3">
                    <div className="text-sm sm:text-base font-semibold text-[#0F172A] leading-relaxed whitespace-pre-line">
                      {mcqQuestions[currentMcqIndex]?.question}
                    </div>
                  </div>

                  {/* 4 Options Grid */}
                  <div className="space-y-3 pt-2">
                    {['A', 'B', 'C', 'D'].map((optKey) => {
                      const optText = mcqQuestions[currentMcqIndex]?.options?.[optKey]
                      if (!optText) return null
                      const currentQId = mcqQuestions[currentMcqIndex].id
                      const isSelected = mcqUserAnswers[currentQId] === optKey

                      return (
                        <button
                          key={optKey}
                          type="button"
                          onClick={() => {
                            setMcqUserAnswers((prev) => ({
                              ...prev,
                              [currentQId]: optKey
                            }))
                          }}
                          className={`w-full p-4 rounded-xl text-left border transition-all cursor-pointer flex items-start gap-3.5 ${
                            isSelected
                              ? 'border-[#0D9488] bg-[#ECFDF5] shadow-sm'
                              : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] hover:border-[#444444]'
                          }`}
                        >
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                            isSelected
                              ? 'bg-[#0D9488] text-white'
                              : 'bg-[var(--ui-surface-raised)] text-[#475569]'
                          }`}>
                            {optKey}
                          </div>
                          <span className={`text-xs sm:text-sm font-medium pt-0.5 leading-relaxed ${
                            isSelected ? 'text-white font-semibold' : 'text-[#475569]'
                          }`}>
                            {optText}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Practice Mode Instant Explanation Banner */}
                  {mcqExamMode === 'practice' && (
                    <div className="pt-2">
                      {mcqPracticeFeedback[mcqQuestions[currentMcqIndex]?.id] ? (
                        <div className={`p-4 rounded-xl border space-y-2 ${
                          mcqPracticeFeedback[mcqQuestions[currentMcqIndex]?.id]?.is_correct
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16794C]'
                            : 'bg-rose-500/10 border-rose-500/30 text-[#C83A3A]'
                        }`}>
                          <div className="flex items-center gap-2 font-black text-xs">
                            {mcqPracticeFeedback[mcqQuestions[currentMcqIndex]?.id]?.is_correct ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-[#16794C]" />
                                <span>Correct Answer! (Option {mcqPracticeFeedback[mcqQuestions[currentMcqIndex]?.id]?.correct_answer})</span>
                              </>
                            ) : (
                              <>
                                <AlertCircle className="w-4 h-4 text-[#C83A3A]" />
                                <span>Incorrect. Correct is Option {mcqPracticeFeedback[mcqQuestions[currentMcqIndex]?.id]?.correct_answer}</span>
                              </>
                            )}
                          </div>
                          <p className="text-xs text-gray-200 leading-relaxed font-normal">
                            {mcqPracticeFeedback[mcqQuestions[currentMcqIndex]?.id]?.explanation}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!mcqUserAnswers[mcqQuestions[currentMcqIndex]?.id] || isCheckingSingle}
                          onClick={() => {
                            const qId = mcqQuestions[currentMcqIndex].id
                            handleCheckPracticeQuestion(qId, mcqUserAnswers[qId])
                          }}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-40"
                        >
                          {isCheckingSingle ? 'Verifying...' : 'Check Answer & Explanation'}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Navigation & Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={currentMcqIndex === 0}
                        onClick={() => setCurrentMcqIndex((p) => p - 1)}
                        className="px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--ui-bg)] text-xs font-bold text-[#475569] hover:text-[#0F172A] hover:border-[#444444] transition-all cursor-pointer disabled:opacity-30"
                      >
                        Previous
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const qId = mcqQuestions[currentMcqIndex].id
                          setMcqUserAnswers((prev) => {
                            const copy = { ...prev }
                            delete copy[qId]
                            return copy
                          })
                        }}
                        className="px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--ui-bg)] text-xs text-[#64748B] hover:text-[#C83A3A] transition-all cursor-pointer"
                      >
                        Clear Choice
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {currentMcqIndex < mcqQuestions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setCurrentMcqIndex((p) => p + 1)}
                          className="px-6 py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-black hover:bg-[#FFA500] transition-all cursor-pointer shadow-md"
                        >
                          Next Question
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowSubmitConfirmModal(true)}
                          className="px-6 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-black hover:bg-emerald-400 transition-all cursor-pointer shadow-md"
                        >
                          Review &amp; Submit
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Question Navigation Palette (Right Column) */}
                <div className="bg-[var(--ui-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] space-y-4 h-fit">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                    <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">Question Palette</h4>
                    <span className="text-[11px] text-[#64748B] font-bold">
                      {Object.keys(mcqUserAnswers).length}/{mcqQuestions.length} Done
                    </span>
                  </div>

                  {/* Grid of question numbers */}
                  <div className="grid grid-cols-5 gap-2">
                    {mcqQuestions.map((q, idx) => {
                      const isAnswered = Boolean(mcqUserAnswers[q.id])
                      const isMarked = Boolean(mcqMarkedForReview[q.id])
                      const isCurrent = idx === currentMcqIndex

                      let btnStyle = 'bg-[var(--ui-bg)] text-[#64748B] border-[var(--border-subtle)]'
                      if (isMarked) {
                        btnStyle = 'bg-amber-500/20 text-[#B47808] border-amber-500/50'
                      } else if (isAnswered) {
                        btnStyle = 'bg-emerald-500/20 text-[#16794C] border-emerald-500/40'
                      }

                      if (isCurrent) {
                        btnStyle += ' ring-2 ring-[#FF8C00] font-black text-[#0F172A]'
                      }

                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setCurrentMcqIndex(idx)}
                          className={`h-9 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${btnStyle}`}
                        >
                          {idx + 1}
                        </button>
                      )
                    })}
                  </div>

                  {/* Palette Status Legend */}
                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5 text-[11px] text-[#64748B]">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500/40" />
                      <span>Answered</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-[var(--ui-bg)] border border-[var(--border-subtle)]" />
                      <span>Unanswered</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded bg-amber-500/20 border border-amber-500/50" />
                      <span>Marked for Review</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded border-2 border-[#0D9488]" />
                      <span>Current</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Submit Confirmation Modal */}
              {showSubmitConfirmModal && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                  <div className="bg-[var(--ui-surface)] border border-[var(--border-strong)] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
                    <h3 className="text-base font-black text-[#0F172A]">Confirm Exam Submission</h3>
                    <div className="bg-[var(--ui-bg)] p-4 rounded-xl border border-[var(--border-subtle)] space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Total Questions:</span>
                        <span className="font-bold text-[#0F172A]">{mcqQuestions.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Answered:</span>
                        <span className="font-bold text-[#16794C]">{Object.keys(mcqUserAnswers).length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Unanswered:</span>
                        <span className="font-bold text-[#C83A3A]">
                          {mcqQuestions.length - Object.keys(mcqUserAnswers).length}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Marked for Review:</span>
                        <span className="font-bold text-[#B47808]">
                          {Object.values(mcqMarkedForReview).filter(Boolean).length}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Are you sure you want to finalize your submission? Your score and verified answer explanations will be generated immediately.
                    </p>
                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowSubmitConfirmModal(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-[#475569] hover:text-[#0F172A] transition-all cursor-pointer"
                      >
                        Keep Answering
                      </button>
                      <button
                        type="button"
                        disabled={isSubmittingMcq}
                        onClick={handleSubmitMcq}
                        className="bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black px-6 py-2.5 rounded-xl transition-all cursor-pointer shadow-md disabled:opacity-50"
                      >
                        {isSubmittingMcq ? 'Grading...' : 'Yes, Submit Now'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MCQ STAGE 3: RESULTS & COMPREHENSIVE AUDIT REPORT */}
          {mcqStage === 'results' && mcqResults && (
            <div className="space-y-6">
              {/* Score Hero Card */}
              <div className="bg-[var(--ui-surface)] rounded-2xl p-6 sm:p-8 border border-[var(--border-subtle)] space-y-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
                  <div>
                    <span className="text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded bg-[#ECFDF5] text-[#0D9488] border border-[#0D9488]/30">
                      Assessment Report
                    </span>
                    <h2 className="text-2xl font-black text-[#0F172A] mt-1.5">
                      {mcqResults.job_role} Technical Exam
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Deterministic server-side grading. Tested on {mcqResults.total_questions} questions across core competency tracks.
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-3xl font-black text-[#0F172A]">
                        {mcqResults.score_percentage}%
                      </div>
                      <div className="text-[11px] text-[#64748B]">Final Score</div>
                    </div>
                    <div className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider ${
                      mcqResults.passed
                        ? 'bg-emerald-500/20 text-[#16794C] border border-emerald-500/40'
                        : 'bg-rose-500/20 text-[#C83A3A] border border-rose-500/40'
                    }`}>
                      {mcqResults.passed ? 'PASSED' : 'NEEDS REVISION'}
                    </div>
                  </div>
                </div>

                {/* Performance Stat Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                    <div className="text-xs text-[#64748B]">Total Questions</div>
                    <div className="text-xl font-black text-[#0F172A] mt-1">{mcqResults.total_questions}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                    <div className="text-xs text-[#16794C]">Correct Answers</div>
                    <div className="text-xl font-black text-[#16794C] mt-1">{mcqResults.correct_answers}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                    <div className="text-xs text-[#C83A3A]">Incorrect Answers</div>
                    <div className="text-xl font-black text-[#C83A3A] mt-1">{mcqResults.incorrect_answers}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                    <div className="text-xs text-[#64748B]">Unanswered</div>
                    <div className="text-xl font-black text-[#475569] mt-1">{mcqResults.unanswered_questions}</div>
                  </div>
                </div>

                {/* Topic Breakdown Bars */}
                {mcqResults.topic_performance && Object.keys(mcqResults.topic_performance).length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">Topic Mastery Breakdown</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {Object.entries(mcqResults.topic_performance).map(([topName, stats]) => {
                        const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0
                        return (
                          <div key={topName} className="p-3.5 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)] space-y-1.5">
                            <div className="flex justify-between text-xs">
                              <span className="font-bold text-[#0F172A]">{topName}</span>
                              <span className="font-bold text-[#0D9488]">{stats.correct}/{stats.total} ({pct}%)</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[var(--ui-surface-raised)] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Actionable Recommendations */}
                {mcqResults.recommendations && mcqResults.recommendations.length > 0 && (
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)] space-y-2">
                    <h4 className="text-xs font-black text-[#0D9488] uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Personalized Action Items
                    </h4>
                    <ul className="space-y-1 text-xs text-[#475569]">
                      {mcqResults.recommendations.map((rec, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-[#0D9488] font-bold">•</span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Reset / Retake Button */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMcqStage('config')
                      setMcqResults(null)
                    }}
                    className="flex items-center gap-2 bg-[#0D9488] text-white text-xs font-black px-6 py-3 rounded-xl hover:bg-[#FFA500] transition-all cursor-pointer shadow-md"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Configure New MCQ Test
                  </button>
                </div>
              </div>

              {/* Comprehensive Question Review Accordion */}
              <div className="bg-[var(--ui-surface)] rounded-2xl p-6 border border-[var(--border-subtle)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                  <div>
                    <h3 className="text-sm font-black text-[#0F172A]">Question-by-Question Solution Review</h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Review all questions, your submitted options, and verified technical explanations.
                    </p>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-1.5 bg-[var(--ui-bg)] p-1 rounded-xl border border-[var(--border-subtle)]">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'incorrect', label: 'Incorrect' },
                      { id: 'correct', label: 'Correct' }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setReviewFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          reviewFilter === f.id
                            ? 'bg-[#0D9488] text-white'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Questions List */}
                <div className="space-y-4 pt-2">
                  {mcqResults.questions_review
                    .filter((q) => {
                      if (reviewFilter === 'incorrect') return !q.is_correct
                      if (reviewFilter === 'correct') return q.is_correct
                      return true
                    })
                    .map((q, idx) => (
                      <div
                        key={q.id}
                        className={`p-5 rounded-xl border space-y-4 ${
                          q.is_correct
                            ? 'bg-[var(--ui-bg)] border-emerald-500/30'
                            : q.status === 'unanswered'
                            ? 'bg-[var(--ui-bg)] border-gray-700'
                            : 'bg-[var(--ui-bg)] border-rose-500/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-[#0D9488]">Q{idx + 1}</span>
                              <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--ui-surface-raised)] text-[#475569] font-bold">
                                {q.topic}
                              </span>
                            </div>
                            <div className="text-xs sm:text-sm font-semibold text-[#0F172A] whitespace-pre-line pt-1">
                              {q.question}
                            </div>
                          </div>

                          <div className={`px-2.5 py-1 rounded text-xs font-black shrink-0 ${
                            q.is_correct
                              ? 'bg-emerald-500/20 text-[#16794C] border border-emerald-500/40'
                              : q.status === 'unanswered'
                              ? 'bg-gray-700 text-[#475569]'
                              : 'bg-rose-500/20 text-[#C83A3A] border border-rose-500/40'
                          }`}>
                            {q.is_correct ? 'Correct' : q.status === 'unanswered' ? 'Unanswered' : 'Incorrect'}
                          </div>
                        </div>

                        {/* Options View */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {['A', 'B', 'C', 'D'].map((k) => {
                            const optText = q.options?.[k]
                            if (!optText) return null
                            const isUserChoice = q.submitted_answer === k
                            const isCorrectChoice = q.correct_answer === k

                            let cardClass = 'bg-[var(--ui-surface)] border-[var(--border-subtle)] text-[#475569]'
                            if (isCorrectChoice) {
                              cardClass = 'bg-emerald-500/15 border-emerald-500/50 text-[#16794C] font-bold'
                            } else if (isUserChoice && !q.is_correct) {
                              cardClass = 'bg-rose-500/15 border-rose-500/50 text-[#C83A3A] line-through'
                            }

                            return (
                              <div
                                key={k}
                                className={`p-2.5 rounded-lg border flex items-center gap-2.5 ${cardClass}`}
                              >
                                <span className="w-5 h-5 rounded flex items-center justify-center bg-black/40 text-[10px] font-black shrink-0">
                                  {k}
                                </span>
                                <span className="leading-snug">{optText}</span>
                              </div>
                            )
                          })}
                        </div>

                        {/* Explanation */}
                        <div className="p-3 rounded-lg bg-[#222222] border border-[var(--border-strong)] space-y-1 text-xs">
                          <span className="font-bold text-[#0D9488]">Technical Explanation:</span>
                          <p className="text-[#475569] leading-relaxed font-normal">{q.explanation}</p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODE B: CONVERSATIONAL AI MOCK INTERVIEW (TEXT AND VOICE)
         ========================================================================= */}
      {activeMode === 'ai_interview' && (
        <div className="space-y-6">
          {/* AI STAGE 1: CONFIGURATION */}
          {aiStage === 'config' && (
            <div className="bg-[var(--ui-surface)] rounded-2xl p-6 sm:p-8 border border-[var(--border-subtle)] space-y-6 shadow-xl">
              <div>
                <h3 className="text-lg font-black text-[#0F172A] flex items-center gap-2">
                  <Bot className="w-5 h-5 text-[#0D9488]" />
                  Configure Conversational AI Interview
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Interactive dialogue with an AI interviewer. Supports speech-to-text voice answering and spoken interviewer audio.
                </p>
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                  1. Target Job Role
                </label>
                <select
                  value={aiRole}
                  onChange={(e) => setAiRole(e.target.value)}
                  className="w-full text-xs bg-[var(--ui-bg)] border border-[var(--border-strong)] rounded-xl px-4 py-3 font-semibold text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                >
                  {AVAILABLE_ROLES.map((r) => (
                    <option key={r} value={r} className="bg-[var(--ui-bg)] text-[#0F172A]">
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {/* Interview Type */}
              <div>
                <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2.5">
                  2. Interview Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {INTERVIEW_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAiType(t.id)}
                      className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer ${
                        aiType === t.id
                          ? 'border-[#0D9488] bg-[#ECFDF5]'
                          : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-black ${aiType === t.id ? 'text-[#0D9488]' : 'text-[#0F172A]'}`}>
                          {t.name}
                        </span>
                        {aiType === t.id && <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">{t.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty & Count */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                    3. Difficulty
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {AI_DIFFICULTIES.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setAiDifficulty(d.id)}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          aiDifficulty === d.id
                            ? 'border-[#0D9488] bg-[#0D9488] text-white font-black'
                            : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] text-[#475569] hover:border-[#444444]'
                        }`}
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                    4. Question Count
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {AI_QUESTION_COUNTS.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setAiQuestionCount(cnt)}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          aiQuestionCount === cnt
                            ? 'border-[#0D9488] bg-[#0D9488] text-white font-black'
                            : 'border-[var(--border-subtle)] bg-[var(--ui-bg)] text-[#475569] hover:border-[#444444]'
                        }`}
                      >
                        {cnt} Questions
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Resume Context */}
              <div className="p-4 bg-[var(--ui-bg)] rounded-xl border border-[var(--border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-[#0D9488] shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-[#0F172A]">Tailored to Your Resume</h4>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      AI questions probe your actual projects, frameworks, and skill gaps.
                    </p>
                  </div>
                </div>
                {userResumes.length > 0 && (
                  <span className="text-xs font-bold text-[#0D9488] bg-[#ECFDF5] border border-[#0D9488]/30 px-3 py-1 rounded-lg">
                    {userResumes[0].file_name || 'Active Resume Connected'}
                  </span>
                )}
              </div>

              {/* Start Button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleStartAiInterview}
                  disabled={isStartingAi}
                  className="flex items-center gap-2 bg-[#0D9488] text-white font-black text-sm px-8 py-3.5 rounded-xl hover:bg-[#FFA500] transition-all cursor-pointer disabled:opacity-50 shadow-lg shadow-[#FF8C00]/20"
                >
                  {isStartingAi ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Initializing AI Interviewer...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-black" />
                      Start Conversational Interview
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* AI STAGE 2: ACTIVE CONVERSATION SCREEN */}
          {aiStage === 'interview' && currentAiQuestion && (
            <div className="space-y-6">
              {/* Question Card */}
              <div className="bg-[var(--ui-surface)] rounded-2xl p-6 sm:p-8 border border-[var(--border-subtle)] space-y-5 shadow-xl">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-black px-2.5 py-1 rounded bg-[#ECFDF5] text-[#0D9488] border border-[#0D9488]/30">
                      Question {currentAiQuestionNumber} of {totalAiQuestions}
                    </span>
                    <span className="text-xs font-bold text-[#475569]">
                      {currentAiQuestion.category || 'Technical Evaluation'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSpeakQuestion(currentAiQuestion.question_text)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        isPlayingAudio
                          ? 'bg-[#0D9488] text-white border-[#0D9488]'
                          : 'bg-[var(--ui-bg)] text-[#475569] border-[var(--border-strong)] hover:text-[#0F172A]'
                      }`}
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>{isPlayingAudio ? 'Speaking...' : 'Listen Question'}</span>
                    </button>

                    <div className="text-xs text-[#64748B] bg-[var(--ui-bg)] px-3 py-1.5 rounded-xl border border-[var(--border-strong)]">
                      <Clock className="w-3.5 h-3.5 inline mr-1 text-[#0D9488]" />
                      {formatTimer(aiElapsedSeconds)}
                    </div>
                  </div>
                </div>

                {/* Question Prompt */}
                <div className="text-base sm:text-lg font-semibold text-[#0F172A] leading-relaxed">
                  {currentAiQuestion.question_text}
                </div>

                {/* Follow-up question banner if present */}
                {aiFollowUpBanner && (
                  <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#B47808] text-xs flex items-start gap-2.5">
                    <HelpCircle className="w-4 h-4 text-[#B47808] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-bold">Interviewer Follow-up:</strong>
                      {aiFollowUpBanner}
                    </div>
                  </div>
                )}

                {/* Answer Input Area (Text + Voice Recording) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#475569] uppercase tracking-wider">
                      Your Answer
                    </label>

                    {/* Microphone Voice Answering Button */}
                    <button
                      type="button"
                      onClick={handleToggleVoiceRecording}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isRecordingVoice
                          ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                          : 'bg-[var(--ui-bg)] text-[#475569] border-[var(--border-strong)] hover:text-[#0F172A] hover:border-[#0D9488]'
                      }`}
                    >
                      {isRecordingVoice ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Stop Recording</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5 text-[#0D9488]" />
                          <span>Speak Answer (Whisper STT)</span>
                        </>
                      )}
                    </button>
                  </div>

                  {isTranscribingVoice && (
                    <div className="text-xs text-[#0D9488] flex items-center gap-2">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Transcribing speech with Whisper Small...
                    </div>
                  )}

                  <textarea
                    rows={6}
                    value={aiUserAnswer}
                    onChange={(e) => setAiUserAnswer(e.target.value)}
                    placeholder="Type your structured technical answer or click 'Speak Answer' to talk into your microphone..."
                    disabled={isSubmittingAiAnswer || aiLatestEvaluation !== null}
                    className="w-full text-xs sm:text-sm bg-[var(--ui-bg)] border border-[var(--border-strong)] rounded-xl p-4 text-[#0F172A] focus:outline-none focus:border-[#0D9488] leading-relaxed disabled:opacity-60"
                  />

                  {/* Submission and Evaluation Controls */}
                  <div className="flex items-center justify-end gap-3 pt-2">
                    {!aiLatestEvaluation ? (
                      <button
                        type="button"
                        disabled={!aiUserAnswer.trim() || isSubmittingAiAnswer}
                        onClick={handleSubmitAiAnswer}
                        className="flex items-center gap-2 bg-[#0D9488] text-white text-xs font-black px-6 py-3 rounded-xl hover:bg-[#FFA500] transition-all cursor-pointer disabled:opacity-40 shadow-md"
                      >
                        {isSubmittingAiAnswer ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Evaluating Rubric...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            Submit Answer
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleNextAiQuestion}
                        className="flex items-center gap-2 bg-[#0D9488] text-white text-xs font-black px-6 py-3 rounded-xl hover:bg-[#FFA500] transition-all cursor-pointer shadow-md"
                      >
                        {isLastAiQuestion ? 'Finish & Generate Report' : 'Next Question'}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Rubric Feedback Card */}
                {aiLatestEvaluation && (
                  <div className="mt-6 p-5 rounded-2xl bg-[var(--ui-bg)] border border-[var(--border-strong)] space-y-4">
                    <div className="flex items-center justify-between border-b border-[#282828] pb-3">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#0D9488]" />
                        <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">Evaluation &amp; Rubric Feedback</h4>
                      </div>
                      <div className="text-sm font-black text-[#0D9488]">
                        Score: {aiLatestEvaluation.score} / 10
                      </div>
                    </div>

                    {/* Breakdown bars */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-2.5 rounded-lg bg-[var(--ui-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[#64748B]">Technical:</span>
                        <div className="font-black text-[#0F172A] mt-0.5">{aiLatestEvaluation.technical_score}/10</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[var(--ui-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[#64748B]">Clarity:</span>
                        <div className="font-black text-[#0F172A] mt-0.5">{aiLatestEvaluation.clarity_score}/10</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[var(--ui-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[#64748B]">Relevance:</span>
                        <div className="font-black text-[#0F172A] mt-0.5">{aiLatestEvaluation.relevance_score}/10</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[var(--ui-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[#64748B]">Completeness:</span>
                        <div className="font-black text-[#0F172A] mt-0.5">{aiLatestEvaluation.completeness_score}/10</div>
                      </div>
                    </div>

                    {/* Strengths & Improvements */}
                    <div className="space-y-2 text-xs">
                      {aiLatestEvaluation.strengths && (
                        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[#16794C]">
                          <strong className="block font-bold mb-0.5">Key Strengths:</strong>
                          {aiLatestEvaluation.strengths}
                        </div>
                      )}
                      {aiLatestEvaluation.areas_for_improvement && (
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[#B47808]">
                          <strong className="block font-bold mb-0.5">Areas for Improvement:</strong>
                          {aiLatestEvaluation.areas_for_improvement}
                        </div>
                      )}
                    </div>

                    {/* Model Answer */}
                    {aiLatestEvaluation.suggested_improved_answer && (
                      <div className="p-3 rounded-lg bg-[#222222] border border-[var(--border-strong)] space-y-1 text-xs">
                        <strong className="block text-[#0D9488] font-bold">Model Ideal Answer:</strong>
                        <p className="text-[#475569] leading-relaxed">{aiLatestEvaluation.suggested_improved_answer}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI STAGE 3: FINAL AUDIT REPORT */}
          {aiStage === 'report' && aiFinalReport && (
            <div className="space-y-6">
              <div className="bg-[var(--ui-surface)] rounded-2xl p-6 sm:p-8 border border-[var(--border-subtle)] space-y-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
                  <div>
                    <span className="text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded bg-[#ECFDF5] text-[#0D9488] border border-[#0D9488]/30">
                      Interview Performance Audit
                    </span>
                    <h2 className="text-2xl font-black text-[#0F172A] mt-1.5">{aiFinalReport.job_role} Interview</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Concluded {aiFinalReport.total_questions} questions in {Math.round(aiFinalReport.duration_seconds / 60)} minutes.
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-3xl font-black text-[#0F172A]">{aiFinalReport.overall_score}%</div>
                    <div className="text-[11px] text-[#0D9488] font-bold">Overall Candidate Score</div>
                  </div>
                </div>

                {/* Score Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                    <span className="text-xs text-[#64748B]">Technical Knowledge Accuracy</span>
                    <div className="text-xl font-black text-[#0F172A] mt-1">
                      {aiFinalReport.technical_knowledge_score}%
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                    <span className="text-xs text-[#64748B]">Communication &amp; Clarity</span>
                    <div className="text-xl font-black text-[#0F172A] mt-1">
                      {aiFinalReport.communication_clarity_score}%
                    </div>
                  </div>
                </div>

                {/* Summary Feedback */}
                {aiFinalReport.summary_feedback && (
                  <div className="p-4 rounded-xl bg-[var(--ui-bg)] border border-[var(--border-subtle)] space-y-1.5 text-xs text-[#475569]">
                    <h4 className="font-black text-[#0D9488] uppercase tracking-wider">Overall Feedback</h4>
                    <p className="leading-relaxed">{aiFinalReport.summary_feedback}</p>
                  </div>
                )}

                {/* Reset Button */}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAiStage('config')
                      setAiFinalReport(null)
                    }}
                    className="flex items-center gap-2 bg-[#0D9488] text-white text-xs font-black px-6 py-3 rounded-xl hover:bg-[#FFA500] transition-all cursor-pointer shadow-md"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Start Another Interview
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
