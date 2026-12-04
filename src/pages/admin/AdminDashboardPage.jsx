import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  BookOpen,
  FileText,
  Mic,
  RefreshCw,
  Target,
  Users,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { API_BASE_URL } from '../../utils/apiClient'

const API_ADMIN = `${API_BASE_URL}/admin`

export default function AdminDashboardPage() {
  const { session } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadOverview = async () => {
    if (!session?.access_token) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_ADMIN}/overview`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.detail || 'Unable to load admin overview.')
      setData(json)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOverview()
  }, [session?.access_token])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Platform Overview</h1>
          <p className="text-xs text-[#A9B8D0] mt-1">
            Live student metrics and module engagement from Supabase
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101C38] hover:bg-[#16274E] border border-[#253B6E] text-xs font-semibold text-[#55D6FF] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-start gap-2.5 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Registered Students', value: data.total_students, icon: Users, sub: `${data.active_students_7d} active in last ${data.activity_window_days}d` },
              { label: 'Resume Analyses', value: data.total_resume_analyses, icon: FileText, sub: data.comparable_averages?.resume_match_pct != null ? `Avg match: ${data.comparable_averages.resume_match_pct}%` : 'No scores yet' },
              { label: 'Mock Interviews', value: data.total_mock_interviews, icon: Target, sub: data.comparable_averages?.mock_interview_score_pct != null ? `Avg score: ${data.comparable_averages.mock_interview_score_pct}%` : 'No completed scores' },
              { label: 'MCQ Assessments', value: data.total_mcq_attempts, icon: BookOpen, sub: data.comparable_averages?.mcq_score_pct != null ? `Avg accuracy: ${data.comparable_averages.mcq_score_pct}%` : 'No attempts yet' },
              { label: 'Spoken English Sessions', value: data.total_english_sessions, icon: Mic, sub: data.comparable_averages?.english_fluency_score_10 != null ? `Avg coaching score: ${data.comparable_averages.english_fluency_score_10}/10` : 'No scored sessions' },
              { label: `Active (${data.activity_window_days}d window)`, value: data.active_students_7d, icon: Activity, sub: 'Distinct students with login or practice' },
            ].map((card) => {
              const Icon = card.icon
              return (
                <div key={card.label} className="p-5 rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] space-y-2">
                  <div className="flex items-center justify-between text-[#A9B8D0]">
                    <span className="text-xs font-semibold uppercase tracking-wider">{card.label}</span>
                    <Icon className="w-4 h-4 text-[#55D6FF]" />
                  </div>
                  <div className="text-3xl font-black text-white">{card.value}</div>
                  <p className="text-xs text-[#8FA2C4]">{card.sub}</p>
                </div>
              )
            })}
          </div>

          <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Recent Student Activity</h2>
              <Link to="/admin/activity" className="text-xs text-[#55D6FF] hover:underline">
                View all activity
              </Link>
            </div>
            {data.recent_activity?.length ? (
              <div className="divide-y divide-[#1A294B]">
                {data.recent_activity.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between text-xs gap-4">
                    <div>
                      <span className="font-semibold text-white">{item.activity_type}</span>
                      <span className="text-[#8FA2C4] ml-2">{item.user_email || item.user_id}</span>
                    </div>
                    <span className="text-[#8FA2C4] shrink-0">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#8FA2C4] py-4 text-center">No recent student activity recorded yet.</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
