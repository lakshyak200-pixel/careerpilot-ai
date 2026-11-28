import { NavLink, useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  FileSearch,
  Languages,
  LayoutDashboard,
  LogOut,
  Map,
  MessageSquare,
  Rocket,
  Settings,
  Target,
  Upload,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard', end: true }],
  },
  {
    label: 'Career Tools',
    items: [
      { name: 'My Resumes', icon: Upload, path: '/dashboard/upload-resume' },
      { name: 'Resume Analysis', icon: FileSearch, path: '/dashboard/resume-analysis' },
      { name: 'Skill Gap Analysis', icon: Target, path: '/dashboard/skill-gap' },
      { name: 'Mock Interviews', icon: MessageSquare, path: '/dashboard/mock-interview' },
      { name: 'Spoken English', icon: Languages, path: '/dashboard/spoken-english' },
      { name: 'Learning Roadmap', icon: Map, path: '/dashboard/roadmap' },
    ],
  },
  {
    label: 'Discovery & Account',
    items: [
      { name: 'Explore Careers', icon: Compass, path: '/dashboard/explore-careers' },
      { name: 'Profile & Settings', icon: Settings, path: '/dashboard/profile' },
    ],
  },
]

export default function Sidebar({
  isOpen,
  onToggle,
  isCollapsed = false,
  onCollapseToggle = null,
}) {
  const navigate = useNavigate()
  const { user, profile, activeProfile, signOut } = useAuth()

  const displayName = profile?.full_name || user?.user_metadata?.full_name || 'Student'
  const displayEmail = user?.email || 'student@university.edu'

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST'

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside
        aria-label="Dashboard Sidebar"
        className={`fixed top-0 left-0 h-full bg-[rgba(15,19,26,0.95)] backdrop-blur-xl text-[var(--text-primary)] z-50 border-r border-[var(--border-subtle)] transition-all duration-300 flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'w-64'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 sm:h-[72px] border-b border-[var(--border-subtle)] shrink-0">
          <NavLink to="/" className="flex items-center gap-2.5 overflow-hidden group">
            <div className="w-9 h-9 rounded-lg bg-[var(--ui-surface-raised)] border border-[var(--border-strong)] flex items-center justify-center shrink-0 group-hover:border-[var(--accent-primary)] transition-colors">
              <Rocket className="w-4 h-4 text-[var(--accent-primary)]" />
            </div>
            {!isCollapsed && (
              <span className="font-heading text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                CareerPilot{' '}
                <span className="bg-gradient-to-r from-[#65c9e8] to-[#a78bfa] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
            )}
          </NavLink>

          {onCollapseToggle && (
            <button
              type="button"
              onClick={onCollapseToggle}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className="hidden lg:flex p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--ui-surface-raised)] transition-colors cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggle}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--ui-surface-raised)] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCollapsed && (
                <div className="px-3 pb-1.5 text-[13px] font-medium text-[var(--text-muted)]">
                  {group.label}
                </div>
              )}

              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={() => {
                      if (window.innerWidth < 1024 && onToggle) onToggle()
                    }}
                    title={isCollapsed ? item.name : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-3.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-[15px] font-medium transition-all duration-150 group ${
                        isActive
                          ? 'bg-[var(--ui-surface-raised)] text-[var(--text-primary)] border-l-[3px] border-[var(--accent-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[rgba(255,255,255,0.05)] hover:text-[var(--text-primary)] border-l-[3px] border-transparent'
                      } ${isCollapsed ? 'justify-center px-0 border-l-0' : ''}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                            isActive
                              ? 'text-[var(--accent-primary)]'
                              : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                          }`}
                        />
                        {!isCollapsed && <span className="truncate">{item.name}</span>}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Active Target Track Indicator */}
        {!isCollapsed && activeProfile && (
          <div className="mx-3 mb-3 px-3.5 py-2.5 bg-[var(--ui-surface)] border border-[var(--border-subtle)] rounded-xl flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs text-[var(--text-muted)] block">Active Goal</span>
              <span className="text-sm font-medium text-[var(--text-primary)] truncate block">
                {activeProfile.target_job_role}
              </span>
            </div>
            <Target className="w-4 h-4 text-[var(--accent-warm)] shrink-0" />
          </div>
        )}

        {/* User Profile Footer */}
        <div className="p-3 border-t border-[var(--border-subtle)] bg-[rgba(16,19,24,0.85)]">
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#3ba8cc] to-[#8b74e8] text-[#f8f7f4] font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {displayName}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate">{displayEmail}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                title="Sign Out"
                className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--ui-surface-raised)] rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign Out"
              className="w-full flex justify-center p-2.5 min-h-[44px] items-center text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--ui-surface-raised)] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
