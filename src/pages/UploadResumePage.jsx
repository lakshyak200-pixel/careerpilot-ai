import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle,
  ChevronRight,
  Cpu,
  Download,
  FileText,
  GraduationCap,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'
import SectionHeader from '../components/common/SectionHeader'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/ToastProvider'

const FASTAPI_BASE_URL = `${API_BASE_URL}/resumes`

function createRecordUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export default function UploadResumePage() {
  const navigate = useNavigate()
  const { user, session } = useAuth()
  const { toast } = useToast()
  const fileInputRef = useRef(null)

  // Upload State
  const [selectedFile, setSelectedFile] = useState(null)
  const [actualFileObj, setActualFileObj] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStage, setUploadStage] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Extracted Data & Review State
  const [activeResumeRecord, setActiveResumeRecord] = useState(null)
  const [extractedData, setExtractedData] = useState(null)
  const [activeTab, setActiveTab] = useState('review')
  const [isSavingCorrections, setIsSavingCorrections] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Inputs for adding new items
  const [newSkillInput, setNewSkillInput] = useState('')
  const [newSoftSkillInput, setNewSoftSkillInput] = useState('')
  const [newCertInput, setNewCertInput] = useState('')

  // Resumes History
  const [previousResumes, setPreviousResumes] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(true)

  const getAuthCredentials = useCallback(async () => {
    let token = session?.access_token || ''
    let uid = user?.id || ''
    let email = user?.email || ''
    let fullName = user?.user_metadata?.full_name || ''

    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session) {
          token = data.session.access_token
          uid = data.session.user?.id || uid
          email = data.session.user?.email || email
          fullName = data.session.user?.user_metadata?.full_name || fullName
        }
      } catch (e) {
        console.warn('Session refresh check error:', e)
      }
    }

    if (!token) {
      token = session?.access_token || ''
    }

    return { token, uid: uid || 'guest-user', email, fullName }
  }, [session?.access_token, user])

  const loadResumes = useCallback(async () => {
    const creds = await getAuthCredentials()

    try {
      try {
        const res = await fetch(FASTAPI_BASE_URL, {
          headers: {
            Authorization: `Bearer ${creds.token}`,
            'x-user-id': creds.uid,
            'x-user-email': creds.email,
            'x-user-name': creds.fullName,
          },
        })
        if (res.ok) {
          const data = await res.json()
          setPreviousResumes(data)
          if (creds.uid && Array.isArray(data)) {
            try {
              localStorage.setItem(`careerpilot_resumes_${creds.uid}`, JSON.stringify(data))
              window.dispatchEvent(new Event('careerpilot_resumes_updated'))
            } catch {}
          }
          setLoadingHistory(false)
          return
        }
      } catch {
        // Fallback to Supabase / local cache
      }

      if (
        isSupabaseConfigured() &&
        creds.uid &&
        !creds.uid.startsWith('demo-') &&
        creds.uid !== 'guest-user'
      ) {
        const { data, error } = await supabase
          .from('resumes')
          .select('*')
          .eq('user_id', creds.uid)
          .order('created_at', { ascending: false })

        if (!error && data) {
          setPreviousResumes(data)
          setLoadingHistory(false)
          return
        }
      }

      const cached = localStorage.getItem(`careerpilot_resumes_${creds.uid}`)
      if (cached) {
        setPreviousResumes(JSON.parse(cached))
      } else {
        setPreviousResumes([])
      }
    } catch (err) {
      console.warn('Error loading resume history:', err)
    } finally {
      setLoadingHistory(false)
    }
  }, [getAuthCredentials])

  useEffect(() => {
    let ignore = false
    async function init() {
      if (!ignore) {
        await loadResumes()
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [loadResumes])

  const handleFile = (file) => {
    if (!file) return

    const allowedExtensions = ['.pdf', '.docx', '.txt']
    const name = file.name.toLowerCase()
    const isAllowed = allowedExtensions.some((ext) => name.endsWith(ext))

    if (!isAllowed) {
      setErrorMsg('Invalid file type. Only PDF, DOCX, and TXT documents are accepted.')
      setSelectedFile(null)
      setActualFileObj(null)
      return
    }

    const maxSizeBytes = 5 * 1024 * 1024 // 5 MB
    if (file.size > maxSizeBytes) {
      setErrorMsg(`File size exceeds the 5 MB limit (${(file.size / 1024 / 1024).toFixed(2)} MB).`)
      setSelectedFile(null)
      setActualFileObj(null)
      return
    }

    setErrorMsg('')
    setSuccessMsg('')
    setActualFileObj(file)
    setSelectedFile({
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      type: file.type || 'application/octet-stream',
      uploadedAt: 'Ready to parse',
      isPdf: name.endsWith('.pdf'),
      isDocx: name.endsWith('.docx'),
    })
    setUploadProgress(0)
    setUploadStage('Ready to upload and process')
  }

  const handleFileChange = (e) => {
    handleFile(e.target.files?.[0])
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const handleUploadAndParse = async () => {
    if (!actualFileObj) return

    setIsUploading(true)
    setErrorMsg('')
    setSuccessMsg('')
    setUploadProgress(15)
    setUploadStage('Verifying file signature & 5 MB size limit...')

    const creds = await getAuthCredentials()

    try {
      setUploadProgress(35)
      setUploadStage('Uploading to private Supabase Storage path...')

      const formData = new FormData()
      formData.append('file', actualFileObj)

      setUploadProgress(60)
      setUploadStage('Parsing text with PyMuPDF / python-docx & extracting NLP entities...')

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 25000)

      let response = null
      try {
        response = await fetch(`${FASTAPI_BASE_URL}/upload`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${creds.token}`,
            'x-user-id': creds.uid,
            'x-user-email': creds.email,
            'x-user-name': creds.fullName,
          },
          body: formData,
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeoutId)
      }

      if (response && response.ok) {
        setUploadProgress(90)
        setUploadStage('Persisting structured metadata in PostgreSQL...')
        const result = await response.json()
        setUploadProgress(100)
        setUploadStage('Completed!')

        setActiveResumeRecord(result)
        setExtractedData(result.parsed_data || {})

        try {
          const key = `careerpilot_resumes_${creds.uid}`
          const existing = JSON.parse(localStorage.getItem(key) || '[]')
          const updated = [result, ...existing.filter((r) => r.id !== result.id)]
          localStorage.setItem(key, JSON.stringify(updated))
          window.dispatchEvent(new Event('careerpilot_resumes_updated'))
        } catch {}

        if (result.parsed_data?.is_scanned_pdf) {
          setErrorMsg(
            result.parsed_data.warning ||
              'Scanned or image-based PDF detected with little selectable text. Review and add your details manually below.'
          )
        } else {
          setSuccessMsg('Resume parsed cleanly. Review and verify your extracted details below.')
          toast?.success?.('Resume uploaded and parsed successfully!')
        }

        await loadResumes()
        setIsUploading(false)
        return
      } else if (response) {
        const errData = await response.json().catch(() => ({}))
        const detail = errData.detail || 'Backend parsing error.'
        if (response.status !== 500 && response.status !== 503) {
          setErrorMsg(detail)
          setIsUploading(false)
          return
        }
      }
    } catch (backendErr) {
      console.warn('FastAPI unreachable or timed out; falling back to direct upload:', backendErr)
    }

    // Client-side Fallback
    try {
      setUploadProgress(70)
      setUploadStage('Saving file to private Supabase Storage path...')

      const sanitizedName = actualFileObj.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const filePath = `${creds.uid}/${Date.now()}_${sanitizedName}`
      const isLiveSupabaseUser =
        isSupabaseConfigured() &&
        creds.uid &&
        !creds.uid.startsWith('demo-') &&
        creds.uid !== 'guest-user'

      if (isLiveSupabaseUser) {
        try {
          const uploadPromise = supabase.storage
            .from('resumes')
            .upload(filePath, actualFileObj, { upsert: true })

          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Storage timeout')), 15000)
          )
          await Promise.race([uploadPromise, timeoutPromise])
        } catch (e) {
          console.warn('Supabase storage save skipped/timed out:', e.message)
        }
      }

      setUploadProgress(85)
      setUploadStage('Saving resume record...')

      let rawText = ''
      if (actualFileObj.name.toLowerCase().endsWith('.txt')) {
        rawText = await actualFileObj.text().catch(() => '')
      }

      const emptyParsedData = {
        full_name: creds.fullName || '',
        email: creds.email || '',
        phone: '',
        technical_skills: [],
        soft_skills: [],
        education: [],
        projects: [],
        internship_experience: [],
        work_experience: [],
        certifications: [],
        summary: rawText ? rawText.slice(0, 350) : null,
        is_scanned_pdf: false,
        warning:
          'FastAPI NLP parsing service is currently offline. Your document was saved; enter or verify your details below and click Save Corrections.',
      }

      const nowIso = new Date().toISOString()
      const resolvedMime =
        actualFileObj.type ||
        (actualFileObj.name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : actualFileObj.name.toLowerCase().endsWith('.docx')
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : 'text/plain')

      const newRecord = {
        id: createRecordUuid(),
        user_id: creds.uid,
        file_name: actualFileObj.name,
        file_path: filePath,
        file_size_bytes: actualFileObj.size,
        mime_type: resolvedMime,
        extracted_text: rawText,
        processing_status: 'pending',
        parsed_data: emptyParsedData,
        created_at: nowIso,
        updated_at: nowIso,
      }

      if (isLiveSupabaseUser) {
        const { error: insErr } = await supabase.from('resumes').insert([newRecord]).select()
        if (insErr && insErr.message?.includes('parsed_data')) {
          const { parsed_data: _ignored, ...withoutParsed } = newRecord
          await supabase.from('resumes').insert([withoutParsed]).select()
        }
      }

      const key = `careerpilot_resumes_${creds.uid}`
      const existing = JSON.parse(localStorage.getItem(key) || '[]')
      const updated = [newRecord, ...existing]
      localStorage.setItem(key, JSON.stringify(updated))
      window.dispatchEvent(new Event('careerpilot_resumes_updated'))

      setUploadProgress(100)
      setActiveResumeRecord(newRecord)
      setExtractedData(emptyParsedData)
      setErrorMsg(emptyParsedData.warning)
      await loadResumes()
    } catch (fallbackErr) {
      console.error('Fallback upload error:', fallbackErr)
      setErrorMsg('Failed to upload resume. Please ensure the file is valid and try again.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleRemoveSkill = (skillToRemove, type = 'tech') => {
    const key = type === 'tech' ? 'technical_skills' : 'soft_skills'
    setExtractedData((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((s) => s !== skillToRemove),
    }))
  }

  const handleAddSkill = (type = 'tech') => {
    const isTech = type === 'tech'
    const key = isTech ? 'technical_skills' : 'soft_skills'
    const val = (isTech ? newSkillInput : newSoftSkillInput).trim()
    if (!val) return

    if (!(extractedData?.[key] || []).some((s) => s.toLowerCase() === val.toLowerCase())) {
      setExtractedData((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), val],
      }))
    }
    if (isTech) setNewSkillInput('')
    else setNewSoftSkillInput('')
  }

  const handleAddCert = () => {
    const val = newCertInput.trim()
    if (!val) return
    if (!(extractedData?.certifications || []).includes(val)) {
      setExtractedData((prev) => ({
        ...prev,
        certifications: [...(prev.certifications || []), val],
      }))
    }
    setNewCertInput('')
  }

  const handleRemoveCert = (cert) => {
    setExtractedData((prev) => ({
      ...prev,
      certifications: (prev.certifications || []).filter((c) => c !== cert),
    }))
  }

  const handleUpdateEducation = (index, field, value) => {
    setExtractedData((prev) => {
      const updated = [...(prev?.education || [])]
      if (!updated[index]) return prev
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, education: updated }
    })
  }

  const handleAddEducation = () => {
    setExtractedData((prev) => ({
      ...prev,
      education: [
        ...(prev.education || []),
        {
          institution: '',
          degree: 'B.Tech',
          field_of_study: 'Computer Science',
          year: '2026',
          gpa: '',
        },
      ],
    }))
  }

  const handleRemoveEducation = (index) => {
    setExtractedData((prev) => ({
      ...prev,
      education: (prev.education || []).filter((_, i) => i !== index),
    }))
  }

  const handleUpdateProject = (index, field, value) => {
    setExtractedData((prev) => {
      const updated = [...(prev?.projects || [])]
      if (!updated[index]) return prev
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, projects: updated }
    })
  }

  const handleAddProject = () => {
    setExtractedData((prev) => ({
      ...prev,
      projects: [
        ...(prev.projects || []),
        {
          title: 'New Project',
          technologies: ['React', 'Python'],
          description: 'Key accomplishments and metrics.',
        },
      ],
    }))
  }

  const handleRemoveProject = (index) => {
    setExtractedData((prev) => ({
      ...prev,
      projects: (prev.projects || []).filter((_, i) => i !== index),
    }))
  }

  const handleUpdateExperience = (index, field, value, isIntern = false) => {
    const key = isIntern ? 'internship_experience' : 'work_experience'
    setExtractedData((prev) => {
      const updated = [...(prev?.[key] || [])]
      if (!updated[index]) return prev
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, [key]: updated }
    })
  }

  const handleAddExperience = (isIntern = false) => {
    const key = isIntern ? 'internship_experience' : 'work_experience'
    setExtractedData((prev) => ({
      ...prev,
      [key]: [
        ...(prev[key] || []),
        {
          role: isIntern ? 'Software Engineering Intern' : 'Software Engineer',
          organization: 'Company Name',
          duration: '3-6 months',
          description: 'Key deliverables, technical stack, and results achieved.',
          is_internship: isIntern,
        },
      ],
    }))
  }

  const handleRemoveExperience = (index, isIntern = false) => {
    const key = isIntern ? 'internship_experience' : 'work_experience'
    setExtractedData((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((_, i) => i !== index),
    }))
  }

  const handleSaveCorrections = async () => {
    if (!activeResumeRecord?.id || !extractedData) return

    setIsSavingCorrections(true)
    setErrorMsg('')

    const creds = await getAuthCredentials()
    let saved = false

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/${activeResumeRecord.id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${creds.token}`,
          'Content-Type': 'application/json',
          'x-user-id': creds.uid,
          'x-user-email': creds.email,
          'x-user-name': creds.fullName,
        },
        body: JSON.stringify({ parsed_data: extractedData }),
      })

      if (res.ok) {
        saved = true
      }
    } catch {}

    if (!saved && isSupabaseConfigured() && !creds.uid.startsWith('demo-')) {
      try {
        const { error } = await supabase
          .from('resumes')
          .update({ parsed_data: extractedData })
          .eq('id', activeResumeRecord.id)

        if (!error) saved = true
      } catch (dbErr) {
        console.error('Supabase update failed:', dbErr)
      }
    }

    // Keep local cache synced
    try {
      const key = `careerpilot_resumes_${creds.uid}`
      const cached = JSON.parse(localStorage.getItem(key) || '[]')
      const updated = cached.map((item) =>
        item.id === activeResumeRecord.id ? { ...item, parsed_data: extractedData } : item
      )
      localStorage.setItem(key, JSON.stringify(updated))
      window.dispatchEvent(new Event('careerpilot_resumes_updated'))
      if (creds.uid.startsWith('demo-')) saved = true
    } catch {}

    setIsSavingCorrections(false)

    if (saved) {
      setSuccessMsg('Corrections saved and synchronized with your resume record.')
      toast?.success?.('Resume details updated!')
      await loadResumes()
    } else {
      setErrorMsg('Could not update resume record. Check your backend or network connection.')
    }
  }

  const handleConfirmDeleteResume = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    const resumeId = deleteTarget.id

    const creds = await getAuthCredentials()
    let deleted = false

    try {
      const res = await fetch(`${FASTAPI_BASE_URL}/${resumeId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${creds.token}`,
          'x-user-id': creds.uid,
        },
      })
      if (res.ok) deleted = true
    } catch {}

    if (!deleted && isSupabaseConfigured() && !creds.uid.startsWith('demo-')) {
      if (deleteTarget.file_path) {
        try {
          await supabase.storage.from('resumes').remove([deleteTarget.file_path])
        } catch {}
      }
      const { error } = await supabase.from('resumes').delete().eq('id', resumeId)
      if (!error) deleted = true
    }

    const key = `careerpilot_resumes_${creds.uid}`
    const cached = JSON.parse(localStorage.getItem(key) || '[]')
    const filtered = cached.filter((r) => r.id !== resumeId)
    localStorage.setItem(key, JSON.stringify(filtered))
    window.dispatchEvent(new Event('careerpilot_resumes_updated'))

    if (activeResumeRecord?.id === resumeId) {
      setActiveResumeRecord(null)
      setExtractedData(null)
    }

    setIsDeleting(false)
    setDeleteTarget(null)
    setSuccessMsg('Resume deleted successfully.')
    toast?.success?.('Resume removed from your workspace.')
    await loadResumes()
  }

  const handleDownloadResume = async (resume) => {
    setDownloadingId(resume.id)
    try {
      const creds = await getAuthCredentials()
      try {
        const res = await fetch(`${FASTAPI_BASE_URL}/${resume.id}/signed-url`, {
          headers: {
            Authorization: `Bearer ${creds.token}`,
            'x-user-id': creds.uid,
          },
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

      toast?.error?.('Could not generate private signed download URL for this file.')
    } catch (err) {
      console.error('Download error:', err)
      toast?.error?.('Failed to download resume.')
    } finally {
      setDownloadingId(null)
    }
  }

  const handleReviewStoredResume = (r) => {
    setActiveResumeRecord(r)
    setExtractedData(
      r.parsed_data || {
        full_name: '',
        email: '',
        phone: '',
        technical_skills: [],
        soft_skills: [],
        education: [],
        projects: [],
        internship_experience: [],
        work_experience: [],
        certifications: [],
      }
    )
    setSuccessMsg(`Loaded extracted details for ${r.file_name}. Edit and save corrections below.`)
    window.scrollTo({ top: 380, behavior: 'smooth' })
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-6">
      <SectionHeader
        badge="PyMuPDF + spaCy NER"
        title="CV Upload & Resume Parser"
        subtitle="Upload PDF, DOCX, or TXT resumes to extract technical skills, education, and work experience into private storage."
        icon={UploadCloud}
        action={
          <button
            type="button"
            onClick={() => navigate('/dashboard/resume-analysis')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface hover:bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink-primary transition-colors cursor-pointer"
          >
            <span>Go to AI Analysis</span>
            <ChevronRight className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
          </button>
        }
      />

      {/* Pipeline Info Banner */}
      <div className="saas-card p-4 flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-brand-500/12 border border-brand-500/25 flex items-center justify-center shrink-0">
          <Cpu className="w-4 h-4 text-[var(--cp-cyan-bright)]" />
        </div>
        <div className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
          <strong className="text-ink-primary">FastAPI + Supabase Storage Pipeline:</strong> Uploaded
          resumes are checked against a 5 MB limit, stored under user-scoped paths (
          <code className="text-brand-300 bg-surface-inset px-1.5 py-0.5 rounded border border-border">
            resumes/&lt;user_id&gt;/
          </code>
          ), and parsed with PyMuPDF and python-docx.
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="saas-card border-rose-500/30 bg-rose-500/10 p-3.5 flex items-center gap-2.5 text-xs text-rose-200 animate-fade-in"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="saas-card border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center gap-2.5 text-xs text-emerald-200 animate-fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Drag & Drop Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            className={`rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-brand-500 bg-brand-500/10 scale-[0.99]'
                : 'border-border-strong bg-surface hover:border-brand-500/60 hover:bg-surface-elevated/60'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
            />

            <div className="w-16 h-16 rounded-2xl bg-brand-500/12 border border-brand-500/25 text-[var(--cp-cyan-bright)] mx-auto flex items-center justify-center mb-4">
              <UploadCloud className="w-8 h-8" />
            </div>

            <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
              Drag and drop your resume file here
            </h3>
            <p className="text-[15px] text-[var(--text-secondary)] mt-1.5">
              or <span className="text-[var(--cp-cyan-bright)] font-semibold underline">browse from device</span>
            </p>

            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 bg-surface-inset border border-border rounded-full text-[14px] text-[var(--text-secondary)]">
              <span>PDF, DOCX, TXT</span>
              <span>•</span>
              <span>Max 5 MB</span>
              <span>•</span>
              <span>PyMuPDF &amp; python-docx</span>
            </div>
          </div>

          {/* 3-Stage Parsing Overview (fills left column cleanly before a file is selected) */}
          {!selectedFile && !extractedData && (
            <div className="saas-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <h3 className="type-card-title text-[var(--text-primary)]">
                  How CV Parsing &amp; Extraction Works
                </h3>
                <span className="text-[13px] font-mono text-[var(--accent-primary)]">
                  3-Step Pipeline
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    step: '01',
                    title: 'Document Parsing',
                    desc: 'Extracts raw layout text cleanly from PDF, DOCX, or TXT files.',
                    color: 'text-[#5cd4f5] border-[rgba(92,212,245,0.28)] bg-[rgba(92,212,245,0.10)]',
                  },
                  {
                    step: '02',
                    title: 'spaCy NER V2',
                    desc: 'Identifies technical skills, degrees, projects, and experience.',
                    color: 'text-[#a78bfa] border-[rgba(167,139,250,0.28)] bg-[rgba(167,139,250,0.10)]',
                  },
                  {
                    step: '03',
                    title: 'Review & Sync',
                    desc: 'Edit any extracted field before saving to your active profile.',
                    color: 'text-[#4ade9a] border-[rgba(74,222,154,0.28)] bg-[rgba(74,222,154,0.10)]',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--ui-bg)] p-4 space-y-2"
                  >
                    <span className={`inline-flex px-2.5 py-0.5 rounded-md border font-mono text-xs font-semibold ${item.color}`}>
                      Step {item.step}
                    </span>
                    <h4 className="text-[16px] font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h4>
                    <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Selected File Upload Card */}
          {selectedFile && (
            <div className="saas-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-brand-500/12 border border-brand-500/25 text-[var(--cp-cyan-bright)] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                      {selectedFile.name}
                    </h4>
                    <p className="text-[15px] text-[var(--text-muted)]">
                      {selectedFile.size} • {selectedFile.uploadedAt}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null)
                    setActualFileObj(null)
                    setUploadProgress(0)
                  }}
                  aria-label="Clear selected file"
                  className="p-1.5 text-ink-muted hover:text-ink-primary hover:bg-surface-elevated rounded-lg cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isUploading && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs text-ink-secondary font-medium">
                    <span>{uploadStage || 'Processing document...'}</span>
                    <span className="font-bold text-[var(--cp-cyan-bright)]">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden border border-border">
                    <div
                      className="h-full bg-gradient-to-r from-[#39C5FF] via-[#347DFF] to-[#8174FF] rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleUploadAndParse}
                  disabled={isUploading}
                  className="cosmic-btn-primary px-6 py-3 text-sm disabled:opacity-50 cursor-pointer"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Processing with NLP Engine...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Upload &amp; Parse CV</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Extracted Resume Editor */}
          {extractedData && (
            <div className="saas-card p-6 space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-base font-semibold text-[var(--cp-text-primary)]">
                      Review &amp; Correct Extracted Details
                    </h3>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-500/15 text-[var(--cp-cyan-bright)] border border-brand-500/30">
                      Editable
                    </span>
                    {activeResumeRecord?.processing_status && (
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${
                          activeResumeRecord.processing_status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        Status: {activeResumeRecord.processing_status}
                      </span>
                    )}
                  </div>
                  <p className="text-[15px] text-[var(--text-secondary)] mt-1">
                    Verify extracted skills, education, projects, and work experience before running
                    role alignment analysis.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveCorrections}
                    disabled={isSavingCorrections}
                    className="px-4 py-2 border border-border-strong bg-surface-elevated hover:bg-surface text-ink-primary text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {isSavingCorrections ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                    )}
                    <span>Save Corrections</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigate('/dashboard/resume-analysis', {
                        state: {
                          resumeFile: actualFileObj,
                          resumeRecord: activeResumeRecord,
                        },
                      })
                    }
                    className="cosmic-btn-primary px-4 py-2 text-xs cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Run AI Analysis</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {extractedData.is_scanned_pdf && (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-300">
                      Scanned or Image-Based Document Detected
                    </p>
                    <p className="mt-0.5 leading-relaxed">
                      {extractedData.warning ||
                        'Little digital text could be selected from this PDF. Review and fill in your skills manually below.'}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex gap-2 border-b border-[rgba(164,179,204,0.14)] pb-2.5">
                {[
                  { id: 'review', label: 'Structured Form View' },
                  { id: 'json', label: 'Raw JSON Metadata' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-[var(--ui-surface-raised)] text-[var(--accent-primary)] border border-[var(--accent-primary)]'
                        : 'text-ink-muted hover:text-ink-primary hover:bg-[var(--ui-surface)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'review' ? (
                <div className="space-y-6">
                  {/* Contact */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[15px] font-medium text-ink-muted mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={extractedData.full_name || ''}
                        onChange={(e) =>
                          setExtractedData({ ...extractedData, full_name: e.target.value })
                        }
                        placeholder="Candidate Name"
                        className="w-full text-xs px-3 py-2 bg-surface-inset border border-border text-ink-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-ink-muted mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={extractedData.email || ''}
                        onChange={(e) =>
                          setExtractedData({ ...extractedData, email: e.target.value })
                        }
                        placeholder="candidate@email.com"
                        className="w-full text-xs px-3 py-2 bg-surface-inset border border-border text-ink-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-ink-muted mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={extractedData.phone || ''}
                        onChange={(e) =>
                          setExtractedData({ ...extractedData, phone: e.target.value })
                        }
                        placeholder="+91 / +1 ..."
                        className="w-full text-xs px-3 py-2 bg-surface-inset border border-border text-ink-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                      />
                    </div>
                  </div>

                  {/* Technical Skills */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Technical Skills ({extractedData.technical_skills?.length || 0})</span>
                      </span>
                      <span className="text-[14px] text-[var(--text-muted)]">Click × to remove</span>
                    </div>

                    <div className="flex flex-wrap gap-2 p-3 bg-surface-inset border border-border rounded-xl min-h-[52px]">
                      {(extractedData.technical_skills || []).map((skill, idx) => (
                        <span
                          key={`${skill}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-elevated text-ink-primary border border-border-strong"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(skill, 'tech')}
                            aria-label={`Remove ${skill}`}
                            className="text-ink-muted hover:text-[var(--cp-cyan-bright)] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      {(!extractedData.technical_skills ||
                        extractedData.technical_skills.length === 0) && (
                        <span className="text-[14px] text-[var(--text-muted)] italic py-1">
                          No technical skills detected. Add skills below.
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newSkillInput}
                        onChange={(e) => setNewSkillInput(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === 'Enter' && (e.preventDefault(), handleAddSkill('tech'))
                        }
                        placeholder="Add technical skill (e.g. React, PostgreSQL, Docker)..."
                        className="flex-1 text-xs px-3 py-2 bg-surface-inset border border-border text-ink-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSkill('tech')}
                        className="px-3.5 py-2 border border-border-strong bg-surface-elevated hover:bg-surface text-xs font-semibold text-ink-primary rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {/* Soft Skills */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Soft Skills ({extractedData.soft_skills?.length || 0})</span>
                      </span>
                      <span className="text-[14px] text-[var(--text-muted)]">Click × to remove</span>
                    </div>

                    <div className="flex flex-wrap gap-2 p-3 bg-surface-inset border border-border rounded-xl min-h-[52px]">
                      {(extractedData.soft_skills || []).map((skill, idx) => (
                        <span
                          key={`${skill}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-elevated text-ink-primary border border-border-strong"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(skill, 'soft')}
                            aria-label={`Remove ${skill}`}
                            className="text-ink-muted hover:text-[var(--cp-cyan-bright)] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      {(!extractedData.soft_skills || extractedData.soft_skills.length === 0) && (
                        <span className="text-[14px] text-[var(--text-muted)] italic py-1">
                          No soft skills detected. Add skills below.
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newSoftSkillInput}
                        onChange={(e) => setNewSoftSkillInput(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === 'Enter' && (e.preventDefault(), handleAddSkill('soft'))
                        }
                        placeholder="Add soft skill (e.g. Communication, Leadership)..."
                        className="flex-1 text-xs px-3 py-2 bg-surface-inset border border-border text-ink-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSkill('soft')}
                        className="px-3.5 py-2 border border-border-strong bg-surface-elevated hover:bg-surface text-xs font-semibold text-ink-primary rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {/* Education */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Education History</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleAddEducation}
                        className="text-xs text-[var(--cp-cyan-bright)] hover:text-[var(--cp-cyan-bright)] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add School</span>
                      </button>
                    </div>

                    {(extractedData.education || []).map((edu, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-surface-inset border border-border rounded-xl space-y-2.5 relative"
                      >
                        <button
                          type="button"
                          onClick={() => handleRemoveEducation(idx)}
                          aria-label="Remove education entry"
                          className="absolute top-2.5 right-2.5 text-ink-muted hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pr-6">
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">
                              Institution / College
                            </label>
                            <input
                              type="text"
                              value={edu.institution || ''}
                              onChange={(e) =>
                                handleUpdateEducation(idx, 'institution', e.target.value)
                              }
                              placeholder="University / Institute"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">
                              Degree
                            </label>
                            <input
                              type="text"
                              value={edu.degree || ''}
                              onChange={(e) =>
                                handleUpdateEducation(idx, 'degree', e.target.value)
                              }
                              placeholder="B.Tech / B.Sc"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">
                              Field of Study / Major
                            </label>
                            <input
                              type="text"
                              value={edu.field_of_study || ''}
                              onChange={(e) =>
                                handleUpdateEducation(idx, 'field_of_study', e.target.value)
                              }
                              placeholder="Computer Science"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">Year</label>
                            <input
                              type="text"
                              value={edu.year || ''}
                              onChange={(e) => handleUpdateEducation(idx, 'year', e.target.value)}
                              placeholder="2026"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">
                              GPA / Percentage
                            </label>
                            <input
                              type="text"
                              value={edu.gpa || ''}
                              onChange={(e) => handleUpdateEducation(idx, 'gpa', e.target.value)}
                              placeholder="8.5 CGPA or 85%"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Projects */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Projects</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleAddProject}
                        className="text-xs text-[var(--cp-cyan-bright)] hover:text-[var(--cp-cyan-bright)] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Project</span>
                      </button>
                    </div>

                    {(extractedData.projects || []).map((proj, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-surface-inset border border-border rounded-xl space-y-2.5 relative"
                      >
                        <button
                          type="button"
                          onClick={() => handleRemoveProject(idx)}
                          aria-label="Remove project"
                          className="absolute top-2.5 right-2.5 text-ink-muted hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="pr-6">
                          <label className="text-[15px] font-medium text-ink-muted">
                            Project Title
                          </label>
                          <input
                            type="text"
                            value={proj.title || ''}
                            onChange={(e) => handleUpdateProject(idx, 'title', e.target.value)}
                            placeholder="Project Name"
                            className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                          />
                        </div>

                        <div>
                          <label className="text-[15px] font-medium text-ink-muted">
                            Technologies (comma separated)
                          </label>
                          <input
                            type="text"
                            value={
                              Array.isArray(proj.technologies)
                                ? proj.technologies.join(', ')
                                : proj.technologies || ''
                            }
                            onChange={(e) =>
                              handleUpdateProject(
                                idx,
                                'technologies',
                                e.target.value.split(',').map((t) => t.trim())
                              )
                            }
                            placeholder="React, FastAPI, PostgreSQL"
                            className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                          />
                        </div>

                        <div>
                          <label className="text-[15px] font-medium text-ink-muted">
                            Description
                          </label>
                          <textarea
                            rows={2}
                            value={proj.description || ''}
                            onChange={(e) =>
                              handleUpdateProject(idx, 'description', e.target.value)
                            }
                            placeholder="Key features, metrics, and outcomes..."
                            className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Experience & Internships */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Internships &amp; Work Experience</span>
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleAddExperience(true)}
                          className="text-xs text-[var(--cp-cyan-bright)] hover:text-[var(--cp-cyan-bright)] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Internship</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddExperience(false)}
                          className="text-[15px] text-[var(--text-secondary)] hover:text-ink-primary font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Full-Time</span>
                        </button>
                      </div>
                    </div>

                    {[
                      ...(extractedData.internship_experience || []).map((e, originalIdx) => ({
                        ...e,
                        is_internship: true,
                        originalIdx,
                      })),
                      ...(extractedData.work_experience || []).map((e, originalIdx) => ({
                        ...e,
                        is_internship: false,
                        originalIdx,
                      })),
                    ].map((exp) => (
                      <div
                        key={`${exp.is_internship ? 'intern' : 'work'}-${exp.originalIdx}`}
                        className="p-3.5 bg-surface-inset border border-border rounded-xl space-y-2.5 relative"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveExperience(exp.originalIdx, exp.is_internship)
                          }
                          aria-label="Remove experience entry"
                          className="absolute top-2.5 right-2.5 text-ink-muted hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-6">
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">Role</label>
                            <input
                              type="text"
                              value={exp.role || ''}
                              onChange={(e) =>
                                handleUpdateExperience(
                                  exp.originalIdx,
                                  'role',
                                  e.target.value,
                                  exp.is_internship
                                )
                              }
                              placeholder="Software Intern"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                          <div>
                            <label className="text-[15px] font-medium text-ink-muted">
                              Organization / Company
                            </label>
                            <input
                              type="text"
                              value={exp.organization || ''}
                              onChange={(e) =>
                                handleUpdateExperience(
                                  exp.originalIdx,
                                  'organization',
                                  e.target.value,
                                  exp.is_internship
                                )
                              }
                              placeholder="Organization"
                              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[15px] font-medium text-ink-muted">
                            Duration &amp; Description
                          </label>
                          <textarea
                            rows={2}
                            value={exp.description || ''}
                            onChange={(e) =>
                              handleUpdateExperience(
                                exp.originalIdx,
                                'description',
                                e.target.value,
                                exp.is_internship
                              )
                            }
                            placeholder="Key responsibilities and achievements..."
                            className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border text-ink-primary rounded-lg mt-0.5"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Certifications */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                      <span>Certifications</span>
                    </span>

                    <div className="flex flex-wrap gap-2 p-3 bg-surface-inset border border-border rounded-xl min-h-[46px]">
                      {(extractedData.certifications || []).map((cert, idx) => (
                        <span
                          key={`${cert}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-elevated text-ink-primary border border-border-strong"
                        >
                          <span>{cert}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCert(cert)}
                            aria-label={`Remove ${cert}`}
                            className="text-ink-muted hover:text-[var(--cp-cyan-bright)] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      {(!extractedData.certifications ||
                        extractedData.certifications.length === 0) && (
                        <span className="text-[14px] text-[var(--text-muted)] italic py-1">
                          No certifications detected.
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newCertInput}
                        onChange={(e) => setNewCertInput(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === 'Enter' && (e.preventDefault(), handleAddCert())
                        }
                        placeholder="Add certification (e.g. AWS Certified Developer)..."
                        className="flex-1 text-xs px-3 py-2 bg-surface-inset border border-border text-ink-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                      />
                      <button
                        type="button"
                        onClick={handleAddCert}
                        className="px-3.5 py-2 border border-border-strong bg-surface-elevated hover:bg-surface text-xs font-semibold text-ink-primary rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--cp-cyan-bright)]" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <pre className="p-4 bg-surface-inset border border-border rounded-xl text-xs text-emerald-400 font-mono overflow-x-auto max-h-96">
                  {JSON.stringify(extractedData, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <div className="saas-card p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-brand-500/12 border border-brand-500/25 text-[var(--cp-cyan-bright)] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="type-card-title text-[var(--text-primary)]">ATS Optimization Tips</h3>
                <p className="text-[15px] text-[var(--text-muted)]">Maximize parsing fidelity</p>
              </div>
            </div>

            <ul className="space-y-3 text-[15px] text-[var(--text-secondary)]">
              {[
                {
                  title: 'Single-column layout',
                  body: 'Clean top-to-bottom sections prevent text extraction order issues.',
                },
                {
                  title: 'Quantified outcomes',
                  body: 'Include concrete metrics in project and internship descriptions.',
                },
                {
                  title: 'Clear headings',
                  body: 'Use standard headings like Education, Skills, Projects, and Experience.',
                },
                {
                  title: 'Selectable text PDFs',
                  body: 'Export PDFs directly rather than scanning paper copies as images.',
                },
              ].map((tip) => (
                <li key={tip.title} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--cp-cyan-bright)] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink-primary">{tip.title}:</strong> {tip.body}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="saas-card saas-gradient-hero p-5 space-y-3">
            <span className="text-[14px] font-semibold tracking-normal text-[var(--cp-cyan-bright)]">
              Next Recommended Step
            </span>
            <h3 className="type-card-title text-[var(--text-primary)]">
              Calculate Job Role Alignment
            </h3>
            <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
              Once your extracted skills look accurate, run AI Resume Analysis against target job
              benchmarks or a custom Job Description.
            </p>
            <button
              type="button"
              onClick={() =>
                navigate('/dashboard/resume-analysis', {
                  state: {
                    resumeFile: actualFileObj,
                    resumeRecord: activeResumeRecord,
                  },
                })
              }
              className="w-full cosmic-btn-primary py-2.5 text-sm cursor-pointer"
            >
              <span>Start AI Resume Analysis</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="saas-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="type-card-title text-[var(--text-primary)]">
                  My Resume ({previousResumes.length})
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {previousResumes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--cp-cyan)]/10 text-[var(--cp-cyan-bright)] hover:bg-[var(--cp-cyan)]/20 transition-colors cursor-pointer"
                  >
                    Replace
                  </button>
                )}
                <button
                  type="button"
                  onClick={loadResumes}
                  aria-label="Refresh uploaded resumes"
                  className="text-ink-muted hover:text-[var(--cp-cyan-bright)] p-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {loadingHistory ? (
              <div className="space-y-2 animate-pulse" aria-label="Loading resumes">
                <div className="h-12 rounded-xl bg-surface-inset/70 border border-border" />
                <div className="h-12 rounded-xl bg-surface-inset/50 border border-border/60" />
              </div>
            ) : previousResumes.length === 0 ? (
              <p className="text-[15px] text-[var(--text-muted)] italic">
                No resume uploaded yet. Upload your CV to get started.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {previousResumes.map((r) => (
                  <div
                    key={r.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                      activeResumeRecord?.id === r.id
                        ? 'border-brand-500/40 bg-brand-500/8'
                        : 'border-border bg-surface-inset/70 hover:bg-surface-elevated/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleReviewStoredResume(r)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="text-[15px] font-semibold text-ink-primary truncate hover:text-[var(--cp-cyan-bright)]">
                          {r.file_name}
                        </p>
                        {activeResumeRecord?.id === r.id && (
                          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--cp-cyan)]/15 text-[var(--cp-cyan-bright)]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[14px] text-[var(--text-muted)]">
                        {r.created_at || r.uploaded_at
                          ? `Uploaded ${new Date(r.created_at || r.uploaded_at).toLocaleDateString()}`
                          : 'Recent'}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadResume(r)}
                        disabled={downloadingId === r.id}
                        title="View / Download Resume"
                        aria-label={`View or download ${r.file_name}`}
                        className="p-1.5 text-ink-muted hover:text-[var(--cp-cyan-bright)] rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        title="Delete Resume"
                        aria-label={`Delete ${r.file_name}`}
                        className="p-1.5 text-ink-muted hover:text-rose-400 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteResume}
        isLoading={isDeleting}
        title="Delete Resume"
        description={`Delete "${deleteTarget?.file_name || 'this resume'}" from storage and your history?`}
        confirmLabel="Delete Resume"
        variant="danger"
      />
    </div>
  )
}
