import { useState, useEffect, useRef } from 'react'
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Award,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  BookOpen,
  ArrowRight,
  Send,
  RefreshCw,
  Flame,
  BarChart2,
  ListOrdered,
  Layers,
  ChevronRight,
  Info,
  ShieldCheck
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase, isSupabaseConfigured } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'

const BACKEND_URL = `${API_BASE_URL}/english`

// Preset Structured Speaking Challenges
const SPEAKING_CHALLENGES = [
  {
    id: 'ch_intro',
    title: 'Introduce Yourself in 60 Seconds',
    category: 'Interview Prep',
    difficulty: 'Beginner',
    timeLimit: 60,
    prompt: 'State your name, college, degree, key technical interests, and what kind of software role you are aiming for.',
    tips: 'Speak slowly, make sure your degree and college name are articulated clearly, and keep pauses natural.'
  },
  {
    id: 'ch_project',
    title: 'Explain Your College Project',
    category: 'Technical Pitch',
    difficulty: 'Intermediate',
    timeLimit: 90,
    prompt: 'Describe your main project: what problem it solves, the tech stack (React, FastAPI, DB), and one engineering hurdle you overcame.',
    tips: 'Use transition words like "firstly", "in addition to", and "as a result of this design".'
  },
  {
    id: 'ch_hr_strength',
    title: 'Answer: "What is Your Greatest Strength?"',
    category: 'HR Interview',
    difficulty: 'Intermediate',
    timeLimit: 60,
    prompt: 'Share a core strength (e.g., fast problem solving, team collaboration) and give a brief real-life example proving it.',
    tips: 'Structure your answer using the STAR method: Situation, Task, Action, and Result.'
  },
  {
    id: 'ch_jam_tech',
    title: 'JAM: "Will AI Replace Programmers?"',
    category: 'Public Speaking',
    difficulty: 'Advanced',
    timeLimit: 60,
    prompt: 'Speak continuously for 60 seconds without long hesitations on whether AI tools empower or threaten junior developers.',
    tips: 'Avoid saying "um" or "like". If you need to think, take a silent 1-second breath instead of filling the pause.'
  },
  {
    id: 'ch_daily_routine',
    title: 'Describe Your Ideal Productive Day',
    category: 'Daily Fluency',
    difficulty: 'Beginner',
    timeLimit: 60,
    prompt: 'Walk through how you balance coding, classes, exercise, and leisure during a productive weekday.',
    tips: 'Use sequence adverbs: "In the morning", "Afterwards", "Later in the afternoon", "Finally".'
  }
]

export default function EnglishFluencyPage() {
  const { user, profile } = useAuth()

  // Active Tab: 'conversation' | 'practice' | 'grammar' | 'assessment' | 'history'
  const [activeTab, setActiveTab] = useState('conversation')

  // Available topics
  const [topics, setTopics] = useState([])
  const [selectedTopic, setSelectedTopic] = useState('intro')
  const [difficulty, setDifficulty] = useState('intermediate') // beginner | intermediate | advanced

  // Conversation State
  const [sessionId, setSessionId] = useState(() => `sess_${Date.now().toString(36)}`)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hello! I'm Emma, your English speaking coach. Choose a topic and practice speaking naturally with me. You can speak into your microphone or type below!",
      time: 'Just now'
    }
  ])
  const [textInput, setTextInput] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStage, setProcessingStage] = useState('')
  const [audioBase64, setAudioBase64] = useState(null)
  const [isPlayingAudio, setIsPlayingAudio] = useState(false)
  const audioPlayerRef = useRef(null)

  // Recording State
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const recordingTimerRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])

  // Latest Assessment & Metrics
  const [latestAssessment, setLatestAssessment] = useState(null)
  const [latestTranscript, setLatestTranscript] = useState('')
  const [externalAiEnabled, setExternalAiEnabled] = useState(false)
  const [externalConsent, setExternalConsent] = useState(true)

  // Grammar Doctor State
  const [grammarInput, setGrammarInput] = useState('')
  const [grammarFindings, setGrammarFindings] = useState([])
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false)

  // Practice Challenge State
  const [selectedChallenge, setSelectedChallenge] = useState(SPEAKING_CHALLENGES[0])

  // Session History
  const [historySessions, setHistorySessions] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem('careerpilot_auth_user') || '{}')
      const cached = localStorage.getItem('careerpilot_english_history_' + (u.id || 'demo'))
      if (cached) return JSON.parse(cached)
    } catch {}
    return []
  })

  // Fetch topics on mount
  useEffect(() => {
    const fetchTopics = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/topics`)
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.topics) && data.topics.length > 0) {
            setTopics(data.topics)
          }
          setExternalAiEnabled(Boolean(data.external_ai_enabled))
        }
      } catch (e) {
        console.warn('Could not fetch English topics:', e)
      }
    }
    fetchTopics()
    loadHistory()
  }, [])

  // Load History from Supabase & cache
  const loadHistory = async () => {
    const uid = user?.id || 'demo'
    if (isSupabaseConfigured() && user?.id && !user.id.startsWith('demo-')) {
      try {
        const { data, error } = await supabase
          .from('english_speaking_sessions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(25)

        if (!error && Array.isArray(data) && data.length > 0) {
          setHistorySessions(data)
          localStorage.setItem('careerpilot_english_history_' + uid, JSON.stringify(data))
          return
        }
      } catch (err) {
        console.warn('Supabase english history error:', err)
      }
    }

    try {
      const local = localStorage.getItem('careerpilot_english_history_' + uid)
      if (local) setHistorySessions(JSON.parse(local))
    } catch {}
  }

  // Handle Recording Start
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunksRef.current = []

      // Choose supported MIME type
      let mimeType = 'audio/webm'
      if (!MediaRecorder.isTypeSupported('audio/webm')) {
        if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4'
        else if (MediaRecorder.isTypeSupported('audio/ogg')) mimeType = 'audio/ogg'
        else mimeType = ''
      }

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        stream.getTracks().forEach((track) => track.stop())
        await processRecordedAudio(audioBlob)
      }

      recorder.start(250) // slice every 250ms
      setIsRecording(true)
      setRecordingSeconds(0)

      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1)
      }, 1000)
    } catch (err) {
      console.error('Microphone access denied or unsupported:', err)
      alert('Microphone access was denied or is not supported in this browser. Please enable microphone permissions in your browser address bar.')
    }
  }

  // Handle Recording Stop
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      clearInterval(recordingTimerRef.current)
    }
  }

  // Process Recorded Audio through backend /api/english/assess
  const processRecordedAudio = async (audioBlob) => {
    setIsProcessing(true)
    setProcessingStage('Uploading recording & transcribing speech...')
    const formData = new FormData()
    formData.append('audio', audioBlob, 'speech_recording.webm')
    formData.append('session_id', sessionId)
    formData.append('topic_id', selectedTopic)
    formData.append('difficulty', difficulty)
    formData.append('include_voice', 'false')
    formData.append('external_consent', externalConsent ? 'true' : 'false')

    try {
      const headers = {
        'x-user-id': user?.id || '',
      }
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: {} }))
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`
        }
      }

      const res = await fetch(`${BACKEND_URL}/assess`, {
        method: 'POST',
        headers,
        body: formData,
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.detail || 'Assessment failed.')
      }

      const report = await res.json()
      setLatestAssessment(report)
      setLatestTranscript(report.transcript)

      // Add to conversation thread immediately (do not block UI on TTS synthesis)
      const aiMsgId = `ai_${Date.now()}`
      const userMsg = {
        role: 'user',
        content: report.transcript,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      const aiMsg = {
        id: aiMsgId,
        role: 'assistant',
        content: report.ai_response,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        voiceBase64: report.voice_base64 || null,
      }

      setMessages((prev) => [...prev, userMsg, aiMsg])

      if (report.voice_base64) {
        playBase64Audio(report.voice_base64)
      } else if (report.ai_response) {
        // Fetch optional Edge TTS audio asynchronously after assessment is already displayed
        fetch(`${BACKEND_URL}/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: report.ai_response }),
        })
          .then((ttsRes) => (ttsRes.ok ? ttsRes.json() : null))
          .then((ttsData) => {
            if (ttsData?.voice_base64) {
              setMessages((prev) =>
                prev.map((m) => (m.id === aiMsgId ? { ...m, voiceBase64: ttsData.voice_base64 } : m))
              )
              playBase64Audio(ttsData.voice_base64)
            }
          })
          .catch(() => {})
      }

      // Update history in state & localStorage
      const newHistoryItem = {
        id: 'sess_' + Date.now(),
        topic: report.topic_id || 'Spoken Practice',
        difficulty: report.difficulty,
        transcript: report.transcript,
        wpm: report.speech_metrics?.wpm || 0,
        duration_seconds: report.speech_metrics?.duration_seconds || 0,
        vocabulary_diversity: report.speech_metrics?.vocabulary_diversity || 0,
        filler_words: report.speech_metrics?.filler_words || [],
        grammar_findings: report.grammar_findings || [],
        overall_score_10: report.overall_score_10 ?? null,
        spoken_language: report.spoken_language || 'English',
        ai_response: report.ai_response,
        created_at: new Date().toISOString(),
      }

      const updatedHistory = [newHistoryItem, ...historySessions]
      setHistorySessions(updatedHistory)
      localStorage.setItem('careerpilot_english_history_' + (user?.id || 'demo'), JSON.stringify(updatedHistory))
    } catch (err) {
      console.error('Audio processing error:', err)
      alert(`Could not process recording: ${err.message}`)
    } finally {
      setIsProcessing(false)
      setProcessingStage('')
    }
  }

  // Play audio from base64 MP3
  const playBase64Audio = (b64Data) => {
    if (!b64Data) return
    try {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause()
      }
      const audioUrl = `data:audio/mpeg;base64,${b64Data}`
      const audio = new Audio(audioUrl)
      audioPlayerRef.current = audio
      setIsPlayingAudio(true)

      audio.onended = () => setIsPlayingAudio(false)
      audio.onerror = () => setIsPlayingAudio(false)
      audio.play().catch(() => setIsPlayingAudio(false))
    } catch (e) {
      console.warn('Audio playback error:', e)
      setIsPlayingAudio(false)
    }
  }

  // Send Typed Message
  const handleSendText = async () => {
    if (!textInput.trim() || isProcessing) return
    const textToSend = textInput.trim()
    setTextInput('')
    setIsProcessing(true)

    // Append user message immediately
    const userMsg = {
      role: 'user',
      content: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, userMsg])

    try {
      const res = await fetch(`${BACKEND_URL}/conversation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSend,
          session_id: sessionId,
          difficulty: difficulty,
          topic_id: selectedTopic,
          include_voice: true,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        const aiMsg = {
          role: 'assistant',
          content: data.ai_response,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          voiceBase64: data.voice_base64,
        }
        setMessages((prev) => [...prev, aiMsg])
        if (data.voice_base64) {
          playBase64Audio(data.voice_base64)
        }
      }
    } catch (err) {
      console.warn('Conversation request error:', err)
    } finally {
      setIsProcessing(false)
      setProcessingStage('')
    }
  }

  // Run Grammar Check
  const handleCheckGrammar = async (sentence = null) => {
    const textToCheck = sentence || grammarInput
    if (!textToCheck.trim() || isCheckingGrammar) return
    setIsCheckingGrammar(true)

    try {
      const res = await fetch(`${BACKEND_URL}/grammar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToCheck }),
      })

      if (res.ok) {
        const data = await res.json()
        setGrammarFindings(data.findings || [])
      }
    } catch (e) {
      console.warn('Grammar check failed:', e)
    } finally {
      setIsCheckingGrammar(false)
    }
  }

  // Helper formatting for seconds to MM:SS
  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60)
    const secs = totalSeconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* =========================================================================
          PAGE HEADER & MODULE OVERVIEW
         ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 bg-gradient-to-r from-[#1E1E1E] via-[#222222] to-[#1E1E1E] border border-[#2F2F2F] rounded-2xl shadow-lg relative overflow-hidden">
        <div className="space-y-1.5 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#5cd4f5]/15 border border-[#5cd4f5]/30 text-[#5cd4f5] text-xs font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Spoken English & Fluency AI</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            EnglishFluency <span className="text-[#5cd4f5]">AI Coach</span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-400 max-w-2xl leading-relaxed">
            Practice spoken English conversations with AI teacher Emma, track your speaking speed (WPM), eliminate filler words, and refine grammar for campus placements and workplace confidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-[#282828] border border-[#3A3A3A] text-[11px] text-gray-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold">Voice Practice</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#282828] border border-[#3A3A3A] text-[11px] text-gray-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#5cd4f5]" />
            <span className="font-bold">Grammar Feedback</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          MODULE NAVIGATION TABS
         ========================================================================= */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#2C2C2C] scrollbar-none">
        {[
          { id: 'conversation', label: 'AI English Conversation', icon: Mic },
          { id: 'practice', label: 'Speaking Challenges', icon: Flame },
          { id: 'grammar', label: 'Grammar Doctor', icon: ShieldCheck },
          { id: 'assessment', label: 'Speaking Assessment', icon: Award },
          { id: 'history', label: 'Learning History & Progress', icon: BarChart2 }
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#5cd4f5] text-black shadow-[0_8px_24px_rgba(92,212,245,0.20)]'
                  : 'bg-[var(--ui-surface)] text-gray-400 hover:text-white hover:bg-[#282828] border border-[#2D2D2D]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* =========================================================================
          TAB 1: AI CONVERSATION PRACTICE
         ========================================================================= */}
      {activeTab === 'conversation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls & Topic Selection (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            {/* Conversation Settings Card */}
            <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-4 sm:p-5 space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#5cd4f5]" />
                <span>Conversation Settings</span>
              </h3>

              {/* Difficulty Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">
                  Speaking Difficulty
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['beginner', 'intermediate', 'advanced'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                        difficulty === lvl
                          ? 'bg-[#5cd4f5]/20 border border-[#5cd4f5] text-[#5cd4f5]'
                          : 'bg-[#151515] border border-[#282828] text-gray-400 hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Topic Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">
                  Practice Topic
                </label>
                <select
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="w-full bg-[#151515] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#5cd4f5]"
                >
                  <option value="intro">Self Introduction & College Life</option>
                  <option value="hr_interview">HR & Behavioral Interview</option>
                  <option value="project_presentation">Explaining Your Project</option>
                  <option value="workplace_chat">Workplace Communication</option>
                  <option value="daily_routine">Daily Routine & Hobbies</option>
                  <option value="impromptu_speech">1-Minute Impromptu Speech</option>
                </select>
              </div>

              {/* Reset Session */}
              <button
                type="button"
                onClick={() => {
                  setSessionId(`sess_${Date.now().toString(36)}`)
                  setMessages([
                    {
                      role: 'assistant',
                      content: `New session started! We are practicing '${selectedTopic}'. Press the microphone and speak whenever you're ready!`,
                      time: 'Just now'
                    }
                  ])
                }}
                className="w-full py-2 bg-[var(--ui-surface-raised)] hover:bg-[#303030] text-gray-300 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border border-[#333]"
              >
                <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
                <span>New Session Context</span>
              </button>

              {externalAiEnabled && (
                <label className="flex items-start gap-2 pt-2 border-t border-[#2A2A2A] text-[11px] text-gray-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={externalConsent}
                    onChange={(e) => setExternalConsent(e.target.checked)}
                    className="mt-0.5 accent-[#5cd4f5]"
                  />
                  <span>
                    Allow external AI speech processing for enhanced pronunciation &amp; fluency feedback (uncheck to use on-device mode).
                  </span>
                </label>
              )}
            </div>

            {/* Speaking Tips Card */}
            <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-4 sm:p-5 space-y-3">
              <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#5cd4f5]" />
                <span>Fluency Guidelines</span>
              </h4>
              <ul className="text-xs text-gray-400 space-y-2 list-disc list-inside">
                <li><strong className="text-gray-200">Ideal Pace:</strong> 125–150 words per minute.</li>
                <li><strong className="text-gray-200">Pause Intentionally:</strong> Breathe instead of saying &ldquo;um&rdquo; or &ldquo;like&rdquo;.</li>
                <li><strong className="text-gray-200">Connect Ideas:</strong> Use &ldquo;furthermore&rdquo;, &ldquo;on the other hand&rdquo;.</li>
                <li><strong className="text-gray-200">Replay Voice:</strong> Listen to the AI teacher pronunciation.</li>
              </ul>
            </div>
          </div>

          {/* Conversation Chat & Recording Panel (8 cols) */}
          <div className="lg:col-span-8 bg-[#1B1B1B] border border-[#2C2C2C] rounded-2xl flex flex-col h-[580px] shadow-xl overflow-hidden">
            {/* Chat Messages Box */}
            <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 max-w-[85%] ${m.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-black ${
                      m.role === 'user' ? 'bg-[#5cd4f5] text-black' : 'bg-[var(--ui-surface-soft)] text-white border border-[var(--border-strong)]'
                    }`}
                  >
                    {m.role === 'user' ? 'YOU' : 'AI'}
                  </div>

                  <div className="space-y-1">
                    <div
                      className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#5cd4f5] text-black font-medium rounded-tr-none'
                          : 'bg-[var(--ui-surface-raised)] text-gray-200 border border-[#333] rounded-tl-none'
                      }`}
                    >
                      <p>{m.content}</p>

                      {/* AI Voice Replay Button */}
                      {m.role === 'assistant' && m.voiceBase64 && (
                        <div className="mt-2.5 pt-2 border-t border-[var(--border-strong)] flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => playBase64Audio(m.voiceBase64)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#303030] hover:bg-[#3D3D3D] text-[11px] font-bold text-gray-200 transition-colors"
                          >
                            <Volume2 className="w-3 h-3 text-[#5cd4f5]" />
                            <span>Replay Voice</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-gray-500 block px-1">{m.time}</span>
                  </div>
                </div>
              ))}

              {isProcessing && (
                <div className="flex items-center gap-2 text-xs text-[#5cd4f5] italic animate-pulse p-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{processingStage || 'Emma is listening, assessing fluency & generating response...'}</span>
                </div>
              )}
            </div>

            {/* Microphone Recording & Input Bar */}
            <div className="p-3 sm:p-4 bg-[var(--ui-bg)] border-t border-[var(--border-subtle)] space-y-3">
              {/* Live Recording Status Card */}
              {isRecording && (
                <div className="flex items-center justify-between p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-xs text-red-300 animate-pulse">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <span className="font-bold">Recording in progress... Speak clearly into your mic!</span>
                  </div>
                  <span className="font-mono font-black text-sm">{formatTime(recordingSeconds)}</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                {/* Voice Record Toggle Button */}
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isProcessing}
                  className={`p-3 rounded-xl flex items-center gap-2 text-xs font-black transition-all cursor-pointer ${
                    isRecording
                      ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                      : 'bg-[#5cd4f5] hover:bg-[#7ee0fa] text-black shadow-[0_8px_24px_rgba(92,212,245,0.20)]'
                  } disabled:opacity-50`}
                >
                  {isRecording ? <MicOff className="w-4 h-4 font-black" /> : <Mic className="w-4 h-4 font-black" />}
                  <span className="hidden sm:inline">{isRecording ? 'Stop & Assess' : 'Speak'}</span>
                </button>

                {/* Text Message Fallback Input */}
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
                  placeholder={isRecording ? 'Listening...' : 'Or type a response to Emma...'}
                  disabled={isRecording || isProcessing}
                  className="flex-1 bg-[#1F1F1F] border border-[#333] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#5cd4f5] disabled:opacity-50"
                />

                <button
                  type="button"
                  onClick={handleSendText}
                  disabled={!textInput.trim() || isProcessing}
                  className="p-2.5 bg-[#282828] hover:bg-[#333] text-[#5cd4f5] rounded-xl border border-[var(--border-strong)] transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: STRUCTURED SPEAKING CHALLENGES
         ========================================================================= */}
      {activeTab === 'practice' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2.5">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-wider px-1">
              Select Speaking Challenge
            </h3>
            {SPEAKING_CHALLENGES.map((ch) => (
              <div
                key={ch.id}
                onClick={() => setSelectedChallenge(ch)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  selectedChallenge.id === ch.id
                    ? 'bg-[#5cd4f5]/10 border-[#5cd4f5]'
                    : 'bg-[var(--ui-surface)] border-[#2C2C2C] hover:border-[#3D3D3D]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--ui-surface-raised)] text-gray-300">
                    {ch.category}
                  </span>
                  <span className="text-[10px] font-bold text-[#5cd4f5]">{ch.difficulty}</span>
                </div>
                <h4 className="text-xs font-bold text-white">{ch.title}</h4>
                <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">{ch.prompt}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8 bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="space-y-2 border-b border-[#2C2C2C] pb-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#5cd4f5]/20 text-[#5cd4f5] text-[10px] font-black uppercase">
                <Flame className="w-3 h-3" />
                <span>{selectedChallenge.category} &bull; {selectedChallenge.timeLimit}s Target</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white">{selectedChallenge.title}</h2>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed bg-[#151515] p-3.5 rounded-xl border border-[#282828]">
                {selectedChallenge.prompt}
              </p>
              <p className="text-xs text-amber-400/90 italic flex items-center gap-1.5 pt-1">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Coach Tip: {selectedChallenge.tips}</span>
              </p>
            </div>

            {/* Recording Controls */}
            <div className="bg-[#171717] border border-[var(--border-subtle)] rounded-2xl p-6 text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--ui-surface)] border border-[var(--border-subtle)]">
                <Mic className={`w-8 h-8 ${isRecording ? 'text-red-500 animate-pulse' : 'text-[#5cd4f5]'}`} />
              </div>

              <div>
                <h3 className="text-sm font-bold text-white">
                  {isRecording ? 'Recording your speech response...' : 'Ready to begin your challenge'}
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  {isRecording ? `Timer: ${formatTime(recordingSeconds)}` : `Aim to speak for ${selectedChallenge.timeLimit} seconds.`}
                </p>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isProcessing}
                  className={`px-6 py-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    isRecording
                      ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                      : 'bg-[#5cd4f5] hover:bg-[#7ee0fa] text-black shadow-[0_8px_24px_rgba(92,212,245,0.20)]'
                  }`}
                >
                  {isRecording ? 'Stop Recording & Score' : 'Start Recording'}
                </button>
              </div>
            </div>

            {/* Display Transcript if recorded */}
            {latestTranscript && (
              <div className="p-4 bg-[var(--ui-bg)] border border-[#282828] rounded-xl space-y-2">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wide">
                  Your Spoken Answer:
                </h4>
                <p className="text-xs sm:text-sm text-gray-200 leading-relaxed italic">
                  &ldquo;{latestTranscript}&rdquo;
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: GRAMMAR DOCTOR
         ========================================================================= */}
      {activeTab === 'grammar' && (
        <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#5cd4f5]" />
              <span>Grammar Doctor & Sentence Refinement</span>
            </h3>
            <p className="text-xs text-gray-400">
              Type or speak any sentence to check grammar, prepositions, and phrasing.
            </p>
          </div>

          <div className="space-y-3">
            <textarea
              rows={3}
              value={grammarInput}
              onChange={(e) => setGrammarInput(e.target.value)}
              placeholder="e.g. She don't like playing chess. He is very good in mathematics."
              className="w-full bg-[#151515] border border-[var(--border-subtle)] rounded-xl p-3.5 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#5cd4f5]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCheckGrammar()}
                  disabled={!grammarInput.trim() || isCheckingGrammar}
                  className="px-5 py-2.5 bg-[#5cd4f5] hover:bg-[#7ee0fa] text-black text-xs font-black rounded-xl transition-all disabled:opacity-40 flex items-center gap-2 cursor-pointer shadow-[0_8px_24px_rgba(92,212,245,0.20)]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isCheckingGrammar ? 'Analyzing...' : 'Analyze Grammar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGrammarInput('She don\'t likes playing chess. He is good in mathematics.')}
                  className="px-3 py-2 bg-[var(--ui-surface-raised)] hover:bg-[#2F2F2F] text-gray-300 text-xs font-bold rounded-xl border border-[var(--border-strong)]"
                >
                  Load Example Error
                </button>
              </div>
            </div>
          </div>

          {/* Grammar Findings List */}
          {grammarFindings.length > 0 ? (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider">
                Grammar Corrections ({grammarFindings.length}):
              </h4>
              <div className="space-y-3">
                {grammarFindings.map((f, i) => (
                  <div key={i} className="p-4 bg-[var(--ui-bg)] border border-amber-500/30 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                        {f.error_category || 'Grammar Refinement'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-red-950/20 border border-red-500/20 rounded-lg">
                        <span className="text-[10px] font-bold text-red-400 uppercase block mb-1">Original Sentence</span>
                        <p className="text-gray-300 line-through decoration-red-400/60">{f.original}</p>
                      </div>

                      <div className="p-3 bg-emerald-950/20 border border-emerald-500/20 rounded-lg">
                        <span className="text-[10px] font-bold text-emerald-400 uppercase block mb-1">Corrected Version</span>
                        <p className="text-emerald-300 font-bold">{f.suggestion}</p>
                      </div>
                    </div>

                    <p className="text-xs text-gray-400 pt-1">
                      <strong className="text-gray-200">Why: </strong>{f.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : grammarInput && !isCheckingGrammar ? (
            <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-xl flex items-center gap-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Great job! No major grammatical or collocation errors detected in this text.</span>
            </div>
          ) : null}
        </div>
      )}

      {/* =========================================================================
          TAB 4: SPEAKING ASSESSMENT DASHBOARD
         ========================================================================= */}
      {activeTab === 'assessment' && (
        <div className="space-y-6">
          {latestAssessment ? (
            <div className="space-y-6">
              {latestAssessment.fallback_reason && (
                <div className="p-3.5 bg-amber-950/30 border border-amber-500/30 rounded-xl flex items-center gap-2 text-xs text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{latestAssessment.fallback_reason}</span>
                </div>
              )}

              {latestAssessment.assessment && (
                <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#5cd4f5]" />
                        <span>Speaking Rubric Scores (0–10)</span>
                      </h4>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Coaching estimate to guide your practice — not a formal proficiency exam.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#5cd4f5]/15 border border-[#5cd4f5]/40">
                      <span className="text-lg font-black text-[#5cd4f5]">
                        {latestAssessment.overall_score_10 ?? latestAssessment.assessment.overall_score_10}/10
                      </span>
                      <span className="text-xs font-bold text-white">
                        {latestAssessment.rating || latestAssessment.assessment.rating}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { label: 'Fluency', value: latestAssessment.assessment.fluency_score_10 },
                      { label: 'Grammar', value: latestAssessment.assessment.grammar_score_10 },
                      { label: 'Vocabulary', value: latestAssessment.assessment.vocabulary_score_10 },
                      { label: 'Pronunciation', value: latestAssessment.assessment.pronunciation_score_10 },
                      { label: 'English Usage', value: latestAssessment.assessment.english_usage_score_10 },
                    ].map((dim) => (
                      <div key={dim.label} className="p-3 bg-[#151515] border border-[#282828] rounded-xl text-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase block">{dim.label}</span>
                        <span className="text-xl font-black text-white mt-1 block">{dim.value ?? '--'}</span>
                      </div>
                    ))}
                  </div>

                  {latestAssessment.hindi_detected && latestAssessment.language_note && (
                    <div className="p-3 bg-[#151515] border border-[#2F2F2F] rounded-xl text-xs text-cyan-200">
                      {latestAssessment.language_note}
                    </div>
                  )}
                </div>
              )}

              {/* Metric Cards Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase">Speaking Speed</span>
                  <div className="text-2xl font-black text-[#5cd4f5]">
                    {latestAssessment.speech_metrics?.wpm || 0} <span className="text-xs text-gray-400 font-normal">WPM</span>
                  </div>
                  <span className="text-[11px] text-gray-300 block">{latestAssessment.speech_metrics?.pace_label} pace</span>
                </div>

                <div className="p-4 bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase">Filler Words</span>
                  <div className="text-2xl font-black text-white">
                    {latestAssessment.speech_metrics?.total_fillers || 0}
                  </div>
                  <span className="text-[11px] text-gray-400 block">
                    {latestAssessment.speech_metrics?.total_fillers === 0 ? 'Flawless clarity' : 'Words like "um", "like"'}
                  </span>
                </div>

                <div className="p-4 bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase">Vocabulary Diversity</span>
                  <div className="text-2xl font-black text-cyan-400">
                    {latestAssessment.speech_metrics?.vocabulary_diversity
                      ? `${(latestAssessment.speech_metrics.vocabulary_diversity * 100).toFixed(0)}%`
                      : '--'}
                  </div>
                  <span className="text-[11px] text-gray-400 block">Unique vs total words</span>
                </div>

                <div className="p-4 bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase">Speaking Duration</span>
                  <div className="text-2xl font-black text-white">
                    {latestAssessment.speech_metrics?.duration_seconds || 0}s
                  </div>
                  <span className="text-[11px] text-gray-400 block">
                    {latestAssessment.speech_metrics?.word_count || 0} words transcribed
                  </span>
                </div>
              </div>

              {/* Transcript & Recommendations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-5 space-y-3">
                  <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Mic className="w-4 h-4 text-[#5cd4f5]" />
                    <span>Your Transcript</span>
                  </h4>
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed bg-[#151515] p-3.5 rounded-xl border border-[#282828] italic">
                    &ldquo;{latestAssessment.transcript}&rdquo;
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {latestAssessment.speech_metrics?.pace_advice}
                  </p>
                </div>

                <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-5 space-y-3">
                  <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#5cd4f5]" />
                    <span>Personalized Strengths & Action Plan</span>
                  </h4>
                  <div className="space-y-2 text-xs">
                    {latestAssessment.strengths?.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                        <span>{s}</span>
                      </div>
                    ))}
                    {latestAssessment.areas_for_improvement?.map((a, i) => (
                      <div key={i} className="flex items-start gap-2 text-amber-300">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                        <span>{a}</span>
                      </div>
                    ))}
                    {latestAssessment.recommendations?.length > 0 && (
                      <div className="pt-2 border-t border-[#282828] space-y-1.5">
                        <span className="text-[11px] font-bold text-[#5cd4f5] uppercase block">Next Practice Steps</span>
                        {latestAssessment.recommendations.map((rec, i) => (
                          <div key={i} className="flex items-start gap-2 text-gray-300">
                            <ArrowRight className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#5cd4f5]" />
                            <span>{rec}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-8 text-center space-y-3">
              <Mic className="w-10 h-10 text-gray-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">No active speaking assessment yet</h3>
              <p className="text-xs text-gray-400 max-w-md mx-auto">
                Record a speaking response in the &ldquo;AI English Conversation&rdquo; or &ldquo;Speaking Challenges&rdquo; tab to see your pace (WPM), vocabulary diversity, and personalized feedback.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('conversation')}
                className="px-4 py-2 bg-[#5cd4f5] text-black text-xs font-bold rounded-xl cursor-pointer"
              >
                Go to Conversation Practice
              </button>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 5: LEARNING HISTORY & PROGRESS
         ========================================================================= */}
      {activeTab === 'history' && (
        <div className="bg-[#1D1D1D] border border-[#2C2C2C] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#5cd4f5]" />
              <span>Speaking Sessions History ({historySessions.length})</span>
            </h3>
            <button
              type="button"
              onClick={loadHistory}
              className="text-xs text-gray-400 hover:text-[#5cd4f5] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
          </div>

          {historySessions.length === 0 ? (
            <p className="text-xs text-gray-500 italic py-6 text-center">
              No speaking sessions recorded yet. Practice a conversation to build your progress!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#2C2C2C] text-gray-400">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Topic / Difficulty</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">WPM</th>
                    <th className="py-2.5 px-3">Transcript Preview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {historySessions.map((s, idx) => (
                    <tr key={idx} className="hover:bg-[#232323] transition-colors">
                      <td className="py-3 px-3 text-gray-400">
                        {new Date(s.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-white block">{s.topic}</span>
                        <span className="text-[10px] text-[#5cd4f5] capitalize">{s.difficulty}</span>
                      </td>
                      <td className="py-3 px-3 text-gray-300">{s.duration_seconds}s</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {s.wpm}
                        {s.overall_score_10 != null && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-[#5cd4f5]/15 text-[#5cd4f5]">
                            {s.overall_score_10}/10
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-400 max-w-xs truncate">{s.transcript}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
