import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, BookOpen, CheckCircle2, FileText, Map, Mic, Target } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { API_BASE_URL } from '../../utils/apiClient'

const API_ADMIN = `${API_BASE_URL}/admin`

export default function AdminStudentDetailPage() {
  const { studentId } = useParams()
  const { session } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!session?.access_token || !studentId) return
    let active = true
    setLoading(true)
    setError(null)
    fetch(`${API_ADMIN}/students/${studentId}/progress`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json.detail || 'Unable to load student progress.')
        return json
      })
      .then((json) => active && setData(json))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [session?.access_token, studentId])

  if (loading) {
    return <div className="p-8 text-center text-sm text-[#8FA2C4]">Loading student progress...</div>
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/admin/students" className="inline-flex items-center gap-1.5 text-xs text-[#55D6FF] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Students
        </Link>
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center gap-2 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      </div>
    )
  }

  if (!data) return null
  const { student, resume_analysis, mock_interviews, mcq_performance, spoken_english, roadmap } = data

  return (
    <div className="space-y-6">
      <Link to="/admin/students" className="inline-flex items-center gap-1.5 text-xs text-[#55D6FF] hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Student Directory
      </Link>

      {/* Student Overview */}
      <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">{student.full_name}</h1>
            <p className="text-xs text-[#8FA2C4] mt-0.5">{student.email}</p>
            <p className="text-xs text-[#A9B8D0] mt-2">
              {student.college || 'College not set'} · {student.degree || 'Degree N/A'} {student.branch ? `(${student.branch})` : ''} · Class of {student.graduation_year || '—'}
            </p>
          </div>
          <div className="text-right text-xs text-[#8FA2C4] space-y-1">
            <div>Target Career: <span className="text-[#55D6FF] font-semibold">{student.target_job_role || 'Not set'}</span></div>
            <div>Registered: {student.created_at ? new Date(student.created_at).toLocaleDateString() : '—'}</div>
            <div>Last Sign-in: {student.last_sign_in_at ? new Date(student.last_sign_in_at).toLocaleDateString() : '—'}</div>
          </div>
        </div>
        {student.skills?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#182647]">
            {student.skills.slice(0, 15).map((sk, idx) => (
              <span key={idx} className="px-2.5 py-1 rounded-lg bg-[#132245] border border-[#22396E] text-[11px] text-[#A9B8D0]">
                {sk}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Module Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Resume Analysis */}
        <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#55D6FF]" />
            Resume Analysis ({resume_analysis.total})
          </h2>
          <p className="text-xs text-[#8FA2C4]">
            Average match: {resume_analysis.average_match_pct != null ? `${resume_analysis.average_match_pct}%` : 'Unavailable'}
          </p>
          {resume_analysis.items.length === 0 ? (
            <p className="text-xs text-[#8FA2C4]">No resume analyses recorded.</p>
          ) : (
            <div className="space-y-2">
              {resume_analysis.items.slice(0, 5).map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-[#091022] border border-[#1A294B] text-xs space-y-1">
                  <div className="flex justify-between font-semibold text-white">
                    <span>{r.target_role || 'General Audit'}</span>
                    <span className="text-[#55D6FF]">{r.match_score}% match</span>
                  </div>
                  <div className="text-[11px] text-[#8FA2C4]">
                    Missing skills: {r.missing_skills?.slice(0, 4).join(', ') || 'None listed'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mock Interviews */}
        <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-[#55D6FF]" />
            Mock Interviews ({mock_interviews.total})
          </h2>
          <p className="text-xs text-[#8FA2C4]">
            Average score: {mock_interviews.average_score_pct != null ? `${mock_interviews.average_score_pct}%` : 'Unavailable'}
          </p>
          {mock_interviews.items.length === 0 ? (
            <p className="text-xs text-[#8FA2C4]">No mock interviews recorded.</p>
          ) : (
            <div className="space-y-2">
              {mock_interviews.items.slice(0, 5).map((iv) => (
                <div key={iv.id} className="p-3 rounded-xl bg-[#091022] border border-[#1A294B] text-xs flex justify-between">
                  <div>
                    <span className="font-semibold text-white capitalize">{iv.interview_type} · {iv.difficulty}</span>
                    <span className="block text-[11px] text-[#8FA2C4]">{new Date(iv.created_at).toLocaleDateString()}</span>
                  </div>
                  <span className="font-bold text-[#55D6FF]">
                    {iv.overall_score != null ? `${iv.overall_score}%` : iv.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* MCQ Performance */}
        <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#55D6FF]" />
            MCQ Performance ({mcq_performance.total_attempts})
          </h2>
          <p className="text-xs text-[#8FA2C4]">
            Average: {mcq_performance.average_score_pct != null ? `${mcq_performance.average_score_pct}%` : 'Unavailable'} · Correct: {mcq_performance.total_correct}/{mcq_performance.total_questions}
          </p>
          {mcq_performance.subject_breakdown.length === 0 ? (
            <p className="text-xs text-[#8FA2C4]">No MCQ attempts recorded.</p>
          ) : (
            <div className="space-y-2">
              {mcq_performance.subject_breakdown.map((s) => (
                <div key={s.subject} className="p-2.5 rounded-xl bg-[#091022] border border-[#1A294B] text-xs flex justify-between">
                  <span className="text-white">{s.subject} ({s.attempts})</span>
                  <span className="text-[#55D6FF] font-semibold">{s.average_pct ?? '—'}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Spoken English */}
        <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Mic className="w-4 h-4 text-[#55D6FF]" />
            Spoken English Progress ({spoken_english.total_sessions})
          </h2>
          <p className="text-xs text-[#8FA2C4]">
            Avg coaching score: {spoken_english.average_overall_10 != null ? `${spoken_english.average_overall_10}/10` : 'Unavailable'} · Avg pace: {spoken_english.average_wpm != null ? `${spoken_english.average_wpm} WPM` : 'Unavailable'}
          </p>
          {spoken_english.sessions.length === 0 ? (
            <p className="text-xs text-[#8FA2C4]">No spoken English sessions recorded.</p>
          ) : (
            <div className="space-y-2">
              {spoken_english.sessions.slice(0, 5).map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-[#091022] border border-[#1A294B] text-xs space-y-1">
                  <div className="flex justify-between font-semibold text-white">
                    <span>{s.topic} ({s.difficulty})</span>
                    <span className="text-[#55D6FF]">{s.overall_score_10 != null ? `${s.overall_score_10}/10` : `${s.wpm} WPM`}</span>
                  </div>
                  {s.assessment?.fluency_score_10 != null && (
                    <div className="text-[11px] text-[#8FA2C4]">
                      Fluency {s.assessment.fluency_score_10} · Grammar {s.assessment.grammar_score_10} · Vocab {s.assessment.vocabulary_score_10} · Pronun {s.assessment.pronunciation_score_10}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Roadmap Progress */}
      <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Map className="w-4 h-4 text-[#55D6FF]" />
          Learning Roadmap ({roadmap.completed_milestones}/{roadmap.total_milestones} completed)
        </h2>
        {roadmap.items.length === 0 ? (
          <p className="text-xs text-[#8FA2C4]">No roadmap milestones saved yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {roadmap.items.map((m) => (
              <div key={m.id} className="p-3 rounded-xl bg-[#091022] border border-[#1A294B] text-xs flex items-center justify-between">
                <span className="text-white font-medium truncate">{m.skill_name}</span>
                <span className={`inline-flex items-center gap-1 text-[11px] ${m.completion_status === 'completed' ? 'text-emerald-400' : 'text-[#8FA2C4]'}`}>
                  {m.completion_status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {m.completion_status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
