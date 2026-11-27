import { useState, useEffect, useRef } from 'react'
import { Outlet, useLocation, Link, useNavigate } from 'react-router-dom'
import {
  Menu,
  Search,
  AlertCircle,
  Compass,
  Activity,
  CheckCircle2,
  Database,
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
  '/dashboard/resume-analysis': 'AI Resume Analysis',
  '/dashboard/skill-gap': 'Skill Gap Analysis',
  '/dashboard/mock-interview': 'AI Mock Interview Studio',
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
  const [backendStatus, setBackendStatus] = useState('checking') // 'checking' | 'online' | 'offline'
  const [supabaseStatus, setSupabaseStatus] = useState(() =>
    isSupabaseConfigured() ? 'checking' : 'not-configured'
  )

  const statusRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, session, profile, isConfigured } = useAuth()
  const pageTitle = PAGE_TITLES[location.pathname] || 'Dashboard'

  const isDemoAccount = Boolean(user?.id?.startsWith('demo-'))

  // Check real FastAPI health status via GET /health and real Supabase connection when popover opens or on mount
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
          // Network or CORS failure reports an error without a Postgres status code or explicitly Failed to fetch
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

  // Close status popover on outside click / Escape
  useEffect(() => {
    if (!statusOpen) return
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
    <div className="min-h-screen bg-canvas text-ink-primary">
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        isCollapsed={isCollapsed}
        onCollapseToggle={() => setIsCollapsed((prev) => !prev)}
      />

      {/* Main Content Area */}
      <div
        className={`transition-all duration-300 min-h-screen flex flex-col ${
          isCollapsed ? 'lg:ml-20' : 'lg:ml-64'
        }`}
      >
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-xl border-b border-white/10">
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 h-16">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 text-ink-secondary hover:text-ink-primary hover:bg-white/5 rounded-xl border border-white/10 transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-ink-primary tracking-tight flex items-center gap-2 truncate">
                  <span className="w-1.5 h-4 bg-brand-500 rounded-full inline-block shrink-0" />
                  <span className="truncate">{pageTitle}</span>
                </h1>
                <p className="text-xs text-ink-secondary hidden sm:block truncate">
                  Welcome back, <span className="text-ink-primary font-semibold">{displayName}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Target Job Profile Switcher */}
              <ProfileSwitcher />

              {/* Search Bar */}
              <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search roles, skills..."
                  aria-label="Search roles and skills"
                  className="bg-surface border border-white/10 focus:border-brand-500/70 text-xs text-ink-primary placeholder-ink-muted rounded-xl pl-9 pr-3 py-2 outline-none w-44 lg:w-56 transition-all"
                />
              </form>

              {/* Explore Careers Shortcut */}
              <Link
                to="/dashboard/explore-careers"
                title="Explore Career Catalog"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 bg-surface hover:bg-surface-elevated border border-white/10 hover:border-brand-500/40 text-xs font-semibold text-ink-primary rounded-xl transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-brand-400" />
                <span>Careers</span>
              </Link>

              {/* Real Session & Backend Status Popover */}
              <div className="relative" ref={statusRef}>
                <button
                  type="button"
                  onClick={() => setStatusOpen((prev) => !prev)}
                  aria-label="System and session status"
                  aria-expanded={statusOpen}
                  title="System & Session Status"
                  className="relative flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-2 text-ink-secondary hover:text-ink-primary bg-surface hover:bg-surface-elevated border border-white/10 rounded-xl transition-colors cursor-pointer"
                >
                  <Activity className="w-4 h-4 text-brand-400" />
                  <span
                    className={`w-2 h-2 rounded-full ${
                      backendStatus === 'online'
                        ? 'bg-emerald-400'
                        : backendStatus === 'offline'
                        ? 'bg-amber-400'
                        : 'bg-slate-400 animate-pulse'
                    }`}
                  />
                </button>

                {statusOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-surface-elevated border border-white/10 rounded-2xl shadow-2xl p-4 z-50 space-y-3 animate-fade-in">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <span className="text-xs font-bold text-ink-primary">Workspace Status</span>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                        Live Check
                      </span>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface border border-white/5">
                        <span className="flex items-center gap-2 text-ink-secondary">
                          <Server className="w-3.5 h-3.5 text-brand-400" />
                          FastAPI Engine
                        </span>
                        <span
                          className={`font-semibold flex items-center gap-1 ${
                            backendStatus === 'online'
                              ? 'text-emerald-400'
                              : backendStatus === 'offline'
                              ? 'text-amber-400'
                              : 'text-ink-muted'
                          }`}
                        >
                          {backendStatus === 'online' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {backendStatus === 'online'
                            ? 'Connected'
                            : backendStatus === 'offline'
                            ? 'Unreachable'
                            : 'Checking...'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface border border-white/5">
                        <span className="flex items-center gap-2 text-ink-secondary">
                          <Database className="w-3.5 h-3.5 text-brand-400" />
                          Supabase
                        </span>
                        <span
                          className={`font-semibold flex items-center gap-1 ${
                            supabaseStatus === 'online'
                              ? 'text-emerald-400'
                              : supabaseStatus === 'offline' || supabaseStatus === 'not-configured'
                              ? 'text-amber-400'
                              : 'text-ink-muted'
                          }`}
                        >
                          {supabaseStatus === 'online' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {supabaseStatus === 'online'
                            ? 'Connected'
                            : supabaseStatus === 'offline'
                            ? 'Unreachable'
                            : supabaseStatus === 'not-configured'
                            ? 'Not Configured'
                            : 'Checking...'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface border border-white/5">
                        <span className="flex items-center gap-2 text-ink-secondary">
                          <Activity className="w-3.5 h-3.5 text-brand-400" />
                          Session Mode
                        </span>
                        <span
                          className={`font-semibold ${
                            !isDemoAccount && Boolean(session) ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {!isDemoAccount && Boolean(session) ? 'Authenticated' : 'Demo Session'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Avatar */}
              <Link
                to="/dashboard/profile"
                title={`${displayName} — Profile & Settings`}
                className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 font-bold text-xs flex items-center justify-center hover:scale-105 transition-transform shadow-lg shadow-brand-500/20"
              >
                {initials}
              </Link>
            </div>
          </div>

          {!isConfigured && (
            <div className="bg-amber-500/10 border-t border-amber-500/20 px-4 sm:px-6 py-1.5 flex items-center justify-between text-xs text-amber-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  <strong className="font-semibold text-amber-200">Demo Mode Active:</strong>{' '}
                  Connect Supabase credentials in <code className="text-amber-200">.env</code> for
                  cloud persistence.
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-amber-400 hidden sm:inline">
                Local Session
              </span>
            </div>
          )}
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 bg-canvas">
          <Outlet />
        </main>
      </div>

      {/* Target Role Onboarding Modal */}
      <TargetRoleOnboardingModal />
    </div>
  )
}
