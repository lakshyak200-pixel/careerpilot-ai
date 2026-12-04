import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Compass,
  Database,
  Menu,
  Search,
  Server,
} from 'lucide-react'
import Sidebar from './Sidebar'
import ProfileSwitcher from '../profile/ProfileSwitcher'
import TargetRoleOnboardingModal from '../profile/TargetRoleOnboardingModal'
import { useAuth } from '../../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../../utils/supabaseClient'
import { API_BASE_URL } from '../../utils/apiClient'

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/dashboard/upload-resume': 'My Resumes & Upload',
  '/dashboard/resume-analysis': 'Resume Analysis',
  '/dashboard/skill-gap': 'Skill Gap Analysis',
  '/dashboard/mock-interview': 'Mock Interview Studio',
  '/dashboard/roadmap': 'Learning Roadmap',
  '/dashboard/explore-careers': 'Explore Career Roles',
  '/dashboard/profile': 'Profile & Account Settings',
  '/explore-careers': 'Explore Career Roles',
}

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusOpen, setStatusOpen] = useState(false)
  const [backendStatus, setBackendStatus] = useState('checking')
  const [supabaseStatus, setSupabaseStatus] = useState(() =>
    isSupabaseConfigured() ? 'checking' : 'not-configured'
  )

  const statusRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, session, profile, isConfigured } = useAuth()
  const pageTitle = PAGE_TITLES[location.pathname] || 'Dashboard'

  const isDemoAccount = Boolean(user?.id?.startsWith('demo-'))

  useEffect(() => {
    let active = true
    const healthUrl = `${API_BASE_URL.replace(/\/api$/, '')}/health`
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 3000)

    fetch(healthUrl, { signal: controller.signal })
      .then((res) => {
        if (!active) return
        setBackendStatus(res.ok ? 'online' : 'offline')
      })
      .catch(() => {
        if (!active) return
        setBackendStatus('offline')
      })
      .finally(() => clearTimeout(timeout))

    if (isConfigured) {
      Promise.resolve(supabase.from('profiles').select('id', { head: true }).limit(1))
        .then(({ error }) => {
          if (!active) return
          const isUnreachable =
            Boolean(error) &&
            (error.message?.toLowerCase().includes('failed to fetch') ||
              error.message?.toLowerCase().includes('network') ||
              error.code === '')
          setSupabaseStatus(isUnreachable ? 'offline' : 'online')
        })
        .catch(() => {
          if (!active) return
          setSupabaseStatus('offline')
        })
    }

    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [isConfigured, statusOpen])

  useEffect(() => {
    if (!statusOpen) return undefined
    const onClickOutside = (e) => {
      if (statusRef.current && !statusRef.current.contains(e.target)) {
        setStatusOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setStatusOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [statusOpen])

  const displayName = profile?.full_name || user?.user_metadata?.full_name || 'Student'
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST'

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/dashboard/explore-careers?q=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        isCollapsed={isCollapsed}
        onCollapseToggle={() => setIsCollapsed((prev) => !prev)}
      />

      <div
        className={`transition-all duration-200 min-h-screen flex flex-col ${
          isCollapsed ? 'lg:ml-20' : 'lg:ml-[272px]'
        }`}
      >
        <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-[68px]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight flex items-center gap-2.5 truncate">
                  <span className="w-1.5 h-6 bg-[#0D9488] rounded-full inline-block shrink-0" />
                  <span className="truncate">{pageTitle}</span>
                </h1>
              </div>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="hidden md:flex items-center relative w-64 lg:w-80"
            >
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roles, skills..."
                aria-label="Search roles and skills"
                className="w-full rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] pl-10 pr-4 py-1.5 text-sm focus:outline-none focus:bg-white focus:border-[#2563EB]"
              />
            </form>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div className="hidden sm:block">
                <ProfileSwitcher />
              </div>

              <Link
                to="/dashboard/explore-careers"
                title="Explore Career Catalog"
                className="hidden xl:flex items-center gap-1.5 px-3.5 py-2 bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-sm font-medium text-[#0F172A] rounded-full transition-colors"
              >
                <Compass className="w-4 h-4 text-[#0D9488]" />
                <span>Careers</span>
              </Link>

              <div className="relative" ref={statusRef}>
                <button
                  type="button"
                  onClick={() => setStatusOpen((prev) => !prev)}
                  aria-label="System and session status"
                  aria-expanded={statusOpen}
                  title="System & Session Status"
                  className="relative flex items-center gap-2 p-2 text-[#475569] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-full transition-colors"
                >
                  <Activity className="w-4 h-4" />
                  <span
                    className={`w-2 h-2 rounded-full ${
                      backendStatus === 'online'
                        ? 'bg-[#16A34A]'
                        : backendStatus === 'offline'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#94A3B8] animate-pulse'
                    }`}
                  />
                </button>

                {statusOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E2E8F0] rounded-xl shadow-lg p-4 z-50 space-y-3 text-[#0F172A]">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        Workspace Status
                      </span>
                      <span className="text-xs font-medium text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded-md border border-[#DBEAFE]">
                        Live Check
                      </span>
                    </div>

                    <div className="space-y-2 text-[13px]">
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="flex items-center gap-2 text-[#475569]">
                          <Server className="w-3.5 h-3.5 text-[#0F172A]" />
                          FastAPI Engine
                        </span>
                        <span
                          className={`font-medium flex items-center gap-1 ${
                            backendStatus === 'online' ? 'text-[#16A34A]' : 'text-[#64748B]'
                          }`}
                        >
                          {backendStatus === 'online' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {backendStatus === 'online'
                            ? 'Connected'
                            : backendStatus === 'offline'
                            ? 'Offline'
                            : 'Checking...'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="flex items-center gap-2 text-[#475569]">
                          <Database className="w-3.5 h-3.5 text-[#0F172A]" />
                          Supabase
                        </span>
                        <span
                          className={`font-medium flex items-center gap-1 ${
                            supabaseStatus === 'online' ? 'text-[#16A34A]' : 'text-[#64748B]'
                          }`}
                        >
                          {supabaseStatus === 'online' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {supabaseStatus === 'online'
                            ? 'Connected'
                            : supabaseStatus === 'offline'
                            ? 'Offline'
                            : supabaseStatus === 'not-configured'
                            ? 'Not Configured'
                            : 'Checking...'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="flex items-center gap-2 text-[#475569]">
                          <Activity className="w-3.5 h-3.5 text-[#2563EB]" />
                          Session Mode
                        </span>
                        <span
                          className={`font-medium ${
                            !isDemoAccount && Boolean(session)
                              ? 'text-[#16A34A]'
                              : 'text-[#2563EB]'
                          }`}
                        >
                          {!isDemoAccount && Boolean(session) ? 'Authenticated' : 'Demo Session'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/dashboard/profile"
                title={`${displayName} — Profile & Settings`}
                className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-[#F8FAFC] transition-colors"
              >
                <span className="w-9 h-9 rounded-full bg-[#0D9488] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden lg:inline text-sm font-semibold text-[#0F172A] max-w-[130px] truncate">
                  {displayName}
                </span>
              </Link>
            </div>
          </div>

          {!isConfigured && (
            <div className="bg-[#F0FDF4] border-t border-[#BBF7D0] px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between text-xs text-[#166534]">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                <span>
                  <strong className="font-semibold">Demo Mode:</strong>{' '}
                  Add Supabase credentials in <code className="font-mono">.env</code> for cloud sync.
                </span>
              </div>
              <span className="font-medium text-[#475569] hidden sm:inline">
                Local Session
              </span>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <TargetRoleOnboardingModal />
    </div>
  )
}
