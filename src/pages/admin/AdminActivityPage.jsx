import { useEffect, useState } from 'react'
import { Activity, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { API_BASE_URL } from '../../utils/apiClient'

const API_ADMIN = `${API_BASE_URL}/admin`

export default function AdminActivityPage() {
  const { session } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!session?.access_token) return
    fetch(`${API_ADMIN}/activity`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json.detail || 'Unable to load activity.')
        return json
      })
      .then(setData)
      .catch((err) => setError(err.message))
  }, [session?.access_token])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white flex items-center gap-2">
        <Activity className="w-6 h-6 text-[#0D9488]" />
        <span>Platform Activity & Audit Logs</span>
      </h1>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center gap-2 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-[#0D162D]/90 border border-[#E2E8F0] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Student Activity</h2>
            <div className="divide-y divide-[#1A294B]">
              {data.student_activity?.length ? data.student_activity.map((a) => (
                <div key={a.id} className="py-2.5 text-xs flex justify-between gap-3">
                  <div>
                    <span className="font-semibold text-white">{a.activity_type}</span>
                    <span className="text-[#8FA2C4] block">{a.user_email || a.user_id}</span>
                  </div>
                  <span className="text-[#8FA2C4] shrink-0">{new Date(a.created_at).toLocaleString()}</span>
                </div>
              )) : <p className="text-xs text-[#8FA2C4] py-4">No student activity found.</p>}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0D162D]/90 border border-[#E2E8F0] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Admin Audit Logs</h2>
            <div className="divide-y divide-[#1A294B]">
              {data.admin_audit_logs?.length ? data.admin_audit_logs.map((l) => (
                <div key={l.id} className="py-2.5 text-xs flex justify-between gap-3">
                  <div>
                    <span className="font-semibold text-[#0D9488]">{l.action}</span>
                    <span className="text-[#8FA2C4] block">{l.admin_email || l.admin_user_id}</span>
                  </div>
                  <span className="text-[#8FA2C4] shrink-0">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              )) : <p className="text-xs text-[#8FA2C4] py-4">No admin audit logs recorded yet.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
