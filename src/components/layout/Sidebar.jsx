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
  Settings,
  Target,
  Upload,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import BrandLogo from '../common/BrandLogo'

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
          className="fixed inset-0 bg-[#0F172A]/30 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside
        aria-label="Dashboard Sidebar"
        className={`fixed top-0 left-0 h-full bg-[#F1F5F9] text-[#0F172A] border-r border-[#CBD5E1] z-50 transition-all duration-200 flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'w-[272px]'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 h-[68px] bg-white border-b border-[#E2E8F0] shrink-0">
          <NavLink to="/" className="flex items-center overflow-hidden">
            <BrandLogo compact={isCollapsed} />
          </NavLink>

          {onCollapseToggle && (
            <button
              type="button"
              onClick={onCollapseToggle}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className="hidden lg:flex p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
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
            className="lg:hidden p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 px-3.5 py-5 space-y-6 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1.5">
              {!isCollapsed && (
                <div className="px-3 pb-1.5 text-xs font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]">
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
                      `flex items-center gap-3 px-3.5 py-3 min-h-[46px] rounded-xl text-[15.5px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                          : 'text-[#1E293B] hover:bg-white hover:text-[#0D9488]'
                      } ${isCollapsed ? 'justify-center px-0' : ''}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`w-5 h-5 shrink-0 ${
                            isActive ? 'text-white' : 'text-[#475569]'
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
          <div className="mx-3.5 mb-3 px-3.5 py-3 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl flex items-center justify-between gap-2 shadow-xs">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#0D9488] block">Active Goal</span>
              <span className="text-sm font-bold text-[#0F172A] truncate block">
                {activeProfile.target_job_role}
              </span>
            </div>
            <Target className="w-4 h-4 text-[#0D9488] shrink-0" />
          </div>
        )}

        {/* User Profile Footer */}
        <div className="p-3 border-t border-[#CBD5E1] bg-white/80">
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#0D9488] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0F172A] truncate">
                    {displayName}
                  </div>
                  <div className="text-xs text-[#64748B] truncate">{displayEmail}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                title="Sign Out"
                className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors shrink-0"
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
              className="w-full flex justify-center p-2.5 min-h-[42px] items-center text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
