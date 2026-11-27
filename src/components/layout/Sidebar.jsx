import { NavLink, useNavigate } from 'react-router-dom'
import {
  Rocket,
  LayoutDashboard,
  Upload,
  FileSearch,
  Target,
  MessageSquare,
  Map,
  Compass,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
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
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-40 lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside
        aria-label="Dashboard Sidebar"
        className={`fixed top-0 left-0 h-full bg-surface text-ink-primary z-50 border-r border-white/10 transition-all duration-300 flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'w-64'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/10 shrink-0">
          <NavLink to="/" className="flex items-center gap-2.5 overflow-hidden group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-brand-500/20 group-hover:scale-105 transition-transform">
              <Rocket className="w-4 h-4 stroke-[2.5]" />
            </div>
            {!isCollapsed && (
              <span className="text-sm font-bold tracking-tight text-ink-primary whitespace-nowrap">
                CareerPilot<span className="text-brand-400">.ai</span>
              </span>
            )}
          </NavLink>

          {onCollapseToggle && (
            <button
              type="button"
              onClick={onCollapseToggle}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className="hidden lg:flex p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-white/5 transition-colors cursor-pointer"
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
            className="lg:hidden p-1.5 text-ink-secondary hover:text-ink-primary hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCollapsed && (
                <div className="px-3 pb-1 text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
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
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 group ${
                        isActive
                          ? 'bg-brand-500/15 text-brand-300 border border-brand-500/30 shadow-sm'
                          : 'text-ink-secondary hover:bg-white/5 hover:text-ink-primary border border-transparent'
                      } ${isCollapsed ? 'justify-center px-0' : ''}`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-105" />
                    {!isCollapsed && <span className="truncate">{item.name}</span>}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Active Target Track Indicator */}
        {!isCollapsed && activeProfile && (
          <div className="mx-3 mb-3 px-3.5 py-2.5 bg-surface-elevated border border-white/10 rounded-xl flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase text-ink-muted block tracking-wider">
                Active Track
              </span>
              <span className="text-xs font-bold text-brand-400 truncate block">
                {activeProfile.target_job_role}
              </span>
            </div>
            <Target className="w-4 h-4 text-brand-400 shrink-0" />
          </div>
        )}

        {/* User Card & Sign Out */}
        <div className="p-3 border-t border-white/10 bg-surface-inset/70">
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-ink-primary truncate">
                    {displayName}
                  </div>
                  <div className="text-[11px] text-ink-muted truncate">{displayEmail}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                title="Sign Out"
                className="p-2 text-ink-secondary hover:text-rose-400 hover:bg-white/5 rounded-lg transition-colors shrink-0 cursor-pointer"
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
              className="w-full flex justify-center p-2 text-ink-secondary hover:text-rose-400 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
