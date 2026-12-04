import { useEffect, useState } from 'react'
import { AlertCircle, BarChart3 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '../../context/AuthContext'
import { API_BASE_URL } from '../../utils/apiClient'

const API_ADMIN = `${API_BASE_URL}/admin`

export default function AdminAnalyticsPage() {
  const { session } = useAuth()
  const [days, setDays] = useState(14)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!session?.access_token) return
    let active = true
    fetch(`${API_ADMIN}/analytics?days=${days}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json.detail || 'Unable to load analytics.')
        return json
      })
      .then((json) => active && setData(json))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [session?.access_token, days])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#55D6FF]" />
            <span>Platform Analytics</span>
          </h1>
          <p className="text-xs text-[#A9B8D0] mt-1">Daily activity counts aggregated from Supabase records</p>
        </div>

        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-3 py-2 rounded-xl bg-[#0D162D] border border-[#1F3056] text-xs text-white"
        >
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center gap-2 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Daily Module Usage ({data.aggregation_window_days} days)
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.daily_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3058" />
                  <XAxis dataKey="date" tick={{ fill: '#8FA2C4', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#8FA2C4', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#0A1328', borderColor: '#1F3056', color: '#fff', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="registrations" name="Signups" fill="#55D6FF" />
                  <Bar dataKey="resumes" name="Resumes" fill="#6957E8" />
                  <Bar dataKey="interviews" name="Interviews" fill="#34D399" />
                  <Bar dataKey="mcqs" name="MCQs" fill="#FBBF24" />
                  <Bar dataKey="english" name="English" fill="#F472B6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Learning Roadmap Status</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-[#091022] border border-[#1A294B]">
                  <span className="text-xs text-[#8FA2C4] block">Completed</span>
                  <span className="text-xl font-black text-emerald-400">{data.roadmap_breakdown.completed}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#091022] border border-[#1A294B]">
                  <span className="text-xs text-[#8FA2C4] block">In Progress</span>
                  <span className="text-xl font-black text-[#55D6FF]">{data.roadmap_breakdown.in_progress}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#091022] border border-[#1A294B]">
                  <span className="text-xs text-[#8FA2C4] block">Not Started</span>
                  <span className="text-xl font-black text-white">{data.roadmap_breakdown.not_started}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] p-5 space-y-2">
              <h3 className="text-sm font-bold text-white">Scoring Method Notes</h3>
              <ul className="text-xs text-[#A9B8D0] space-y-1.5">
                {Object.entries(data.scoring_notes || {}).map(([k, v]) => (
                  <li key={k}><strong className="text-white capitalize">{k.replace('_', ' ')}:</strong> {v}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
