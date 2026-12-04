import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowUpDown, ChevronLeft, ChevronRight, Eye, Search, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { API_BASE_URL } from '../../utils/apiClient'

const API_ADMIN = `${API_BASE_URL}/admin`

export default function AdminStudentsPage() {
  const { session } = useAuth()
  const [students, setStudents] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 15
  const [search, setSearch] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!session?.access_token) return
    let active = true
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      sort_by: sortBy,
      sort_dir: sortDir,
    })
    if (search.trim()) params.set('search', search.trim())
    if (targetRole.trim()) params.set('target_role', targetRole.trim())

    fetch(`${API_ADMIN}/students?${params.toString()}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json.detail || 'Failed to load students.')
        return json
      })
      .then((json) => {
        if (!active) return
        setStudents(json.students || [])
        setTotal(json.total || 0)
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))

    return () => {
      active = false
    }
  }, [session?.access_token, page, search, targetRole, sortBy, sortDir])

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-[#55D6FF]" />
            <span>Student Directory</span>
          </h1>
          <p className="text-xs text-[#A9B8D0] mt-1">{total} registered student(s)</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8FA2C4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search name, email, role..."
              className="pl-9 pr-3 py-2 rounded-xl bg-[#0D162D] border border-[#1F3056] text-xs text-white focus:outline-none focus:border-[#55D6FF]"
            />
          </div>
          <select
            value={targetRole}
            onChange={(e) => {
              setTargetRole(e.target.value)
              setPage(1)
            }}
            className="px-3 py-2 rounded-xl bg-[#0D162D] border border-[#1F3056] text-xs text-white focus:outline-none focus:border-[#55D6FF]"
          >
            <option value="">All target roles</option>
            <option value="Software Engineer">Software Engineer</option>
            <option value="Full Stack Developer">Full Stack Developer</option>
            <option value="Frontend Developer">Frontend Developer</option>
            <option value="Backend Developer">Backend Developer</option>
            <option value="Data Scientist">Data Scientist</option>
            <option value="ML Engineer">ML Engineer</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-start gap-2 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-2xl bg-[#0D162D]/90 border border-[#1F3056] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#1F3056] text-[#8FA2C4]">
              <th className="py-3 px-4">
                <button type="button" onClick={() => toggleSort('full_name')} className="inline-flex items-center gap-1 cursor-pointer hover:text-white">
                  Student <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-4">Target Role</th>
              <th className="py-3 px-4">Profile</th>
              <th className="py-3 px-4">
                <button type="button" onClick={() => toggleSort('resume_analysis_count')} className="inline-flex items-center gap-1 cursor-pointer hover:text-white">
                  Resumes <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-4">Interviews</th>
              <th className="py-3 px-4">MCQs</th>
              <th className="py-3 px-4">English</th>
              <th className="py-3 px-4">
                <button type="button" onClick={() => toggleSort('last_activity_at')} className="inline-flex items-center gap-1 cursor-pointer hover:text-white">
                  Last Activity <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#182647]">
            {loading ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-[#8FA2C4]">Loading students...</td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-[#8FA2C4]">No matching students found.</td>
              </tr>
            ) : (
              students.map((s) => (
                <tr key={s.id} className="hover:bg-white/5 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-white">{s.full_name}</div>
                    <div className="text-[11px] text-[#8FA2C4]">{s.email}</div>
                  </td>
                  <td className="py-3 px-4 text-[#A9B8D0]">{s.target_job_role || '—'}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.profile_completed ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                      {s.profile_completed ? 'Complete' : 'Partial'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-white font-semibold">{s.resume_analysis_count}</td>
                  <td className="py-3 px-4 text-white font-semibold">{s.mock_interview_count}</td>
                  <td className="py-3 px-4 text-white font-semibold">{s.mcq_count}</td>
                  <td className="py-3 px-4 text-white font-semibold">{s.english_session_count}</td>
                  <td className="py-3 px-4 text-[#8FA2C4]">
                    {s.last_activity_at ? new Date(s.last_activity_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      to={`/admin/students/${s.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#55D6FF]/15 hover:bg-[#55D6FF]/25 text-[#55D6FF] font-semibold transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Profile
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-[#8FA2C4]">
        <span>Page {page} of {totalPages}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-2 rounded-lg bg-[#0D162D] border border-[#1F3056] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-2 rounded-lg bg-[#0D162D] border border-[#1F3056] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
