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
import CosmicBackground from '../cosmic/CosmicBackground'
import { useAuth } from '../../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../../utils/supabaseClient'
import { API_BASE_URL } from '../../utils/apiClient'

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/dashboard/upload-resume': 'My Resumes & Upload',
  '/dashboard/resume-analysis': 'AI Resume Analysis',
  '/dashboard/skill-gap': 'Skill Gap Analysis',
  '/dashboard/mock-interview': 'AI Mock Interview Studio',
  '/dashboard/spoken-english': 'Spoken English & Fluency AI',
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

  // Live FastAPI GET /health check & live Supabase connection query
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
      navigate(`/dashboard/explore-careers?search=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  return (
    <div className="relative min-h-screen bg-canvas text-ink-primary">
      <CosmicBackground variant="workspace" />

      <Sidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        isCollapsed={isCollapsed}
        onCollapseToggle={() => setIsCollapsed((prev) => !prev)}
      />

      <div
        className={`relative z-10 transition-all duration-300 min-h-screen flex flex-col ${
          isCollapsed ? 'lg:ml-20' : 'lg:ml-64'
        }`}
      >
        <header className="sticky top-0 z-30 bg-[rgba(15,19,26,0.90)] backdrop-blur-xl border-b border-[var(--border-subtle)]">
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-9 h-16 sm:h-[72px]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--ui-surface-raised)] rounded-lg border border-[var(--border-subtle)] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-heading text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2.5 truncate">
                  <span className="w-1.5 h-5 bg-gradient-to-b from-[#5cd4f5] to-[#a78bfa] rounded-full inline-block shrink-0" />
                  <span className="truncate">{pageTitle}</span>
                </h1>
                <p className="text-[13px] text-[var(--text-muted)] hidden sm:block truncate">
                  Signed in as <span className="text-[var(--text-secondary)] font-medium">{displayName}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div className="hidden sm:block">
                <ProfileSwitcher />
              </div>

              <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search roles, skills..."
                  aria-label="Search roles and skills"
                  className="earth-input rounded-lg pl-9 pr-3 py-1.5 !text-sm !min-h-[40px] w-44 lg:w-56"
                />
              </form>

              <Link
                to="/dashboard/explore-careers"
                title="Explore Career Catalog"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 min-h-[40px] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-raised)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] rounded-lg transition-colors"
              >
                <Compass className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Careers</span>
              </Link>

              <div className="relative" ref={statusRef}>
                <button
                  type="button"
                  onClick={() => setStatusOpen((prev) => !prev)}
                  aria-label="System and session status"
                  aria-expanded={statusOpen}
                  title="System & Session Status"
                  className="relative flex items-center gap-2 p-2 min-h-[40px] sm:px-2.5 sm:py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-raised)] border border-[var(--border-subtle)] rounded-lg transition-colors cursor-pointer"
                >
                  <Activity className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span
                    className={`w-2 h-2 rounded-full ${
                      backendStatus === 'online'
                        ? 'bg-[var(--success)]'
                        : backendStatus === 'offline'
                        ? 'bg-[var(--accent-warm)]'
                        : 'bg-[var(--text-muted)] animate-pulse'
                    }`}
                  />
                </button>

                {statusOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-[var(--ui-surface)] border border-[var(--border-strong)] rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.55)] p-4 z-50 space-y-3 animate-fade-in">
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        Workspace Status
                      </span>
                      <span className="text-xs font-mono text-[var(--accent-primary)]">Live Check</span>
                    </div>

                    <div className="space-y-2 text-[13px]">
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                        <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                          <Server className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                          FastAPI Engine
                        </span>
                        <span
                          className={`font-medium flex items-center gap-1 ${
                            backendStatus === 'online'
                              ? 'text-[var(--success)]'
                              : backendStatus === 'offline'
                              ? 'text-[var(--text-secondary)]'
                              : 'text-[var(--text-muted)]'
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

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                        <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                          <Database className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                          Supabase
                        </span>
                        <span
                          className={`font-medium flex items-center gap-1 ${
                            supabaseStatus === 'online'
                              ? 'text-[var(--success)]'
                              : supabaseStatus === 'offline' || supabaseStatus === 'not-configured'
                              ? 'text-[var(--text-secondary)]'
                              : 'text-[var(--text-muted)]'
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

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--ui-bg)] border border-[var(--border-subtle)]">
                        <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                          <Activity className="w-3.5 h-3.5 text-[var(--accent-warm)]" />
                          Session Mode
                        </span>
                        <span
                          className={`font-medium ${
                            !isDemoAccount && Boolean(session) ? 'text-[var(--success)]' : 'text-[var(--accent-primary)]'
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
                className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#3ba8cc] to-[#8b74e8] text-[#f8f7f4] font-bold text-xs flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                {initials}
              </Link>
            </div>
          </div>

          {!isConfigured && (
            <div className="bg-[var(--ui-surface)] border-t border-[var(--border-subtle)] px-4 sm:px-6 lg:px-9 py-2 flex items-center justify-between text-[13px] text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[var(--accent-warm)] shrink-0" />
                <span>
                  <strong className="font-semibold text-[var(--text-primary)]">Demo Mode Active:</strong>{' '}
                  Configure Supabase credentials in <code className="text-[var(--accent-primary)]">.env</code> for
                  cloud persistence.
                </span>
              </div>
              <span className="font-mono text-xs text-[var(--text-muted)] hidden sm:inline">
                Local Session
              </span>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-5 lg:p-6">
          <Outlet />
        </main>
      </div>

      <TargetRoleOnboardingModal />
    </div>
  )
}
