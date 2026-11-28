import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  LayoutDashboard,
  LogOut,
  Menu,
  Rocket,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import CosmicBackground from '../cosmic/CosmicBackground'

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin/dashboard', icon: LayoutDashboard, end: true },
  { label: 'Students', to: '/admin/students', icon: Users },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Platform Activity', to: '/admin/activity', icon: Activity },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
]

export default function AdminLayout() {
  const { user, adminRole, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="relative min-h-screen flex bg-[#060B19] text-[#F4F7FF]">
      <CosmicBackground />

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Admin Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-[#0A1328]/95 backdrop-blur-xl border-r border-[#1F3056] flex flex-col transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#1F3056] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#3ba8cc] to-[#6957E8] flex items-center justify-center">
              <Rocket className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold text-sm text-white block leading-none">CareerPilot AI</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55D6FF]">Admin Portal</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-[#A9B8D0] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#55D6FF]/15 text-[#55D6FF] border border-[#55D6FF]/35'
                      : 'text-[#A9B8D0] hover:text-white hover:bg-white/5 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t border-[#1F3056] space-y-2">
          <div className="px-3 py-2 rounded-xl bg-[#0E1A36] border border-[#1F3056] flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#55D6FF] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.email || 'Administrator'}</p>
              <p className="text-[10px] text-[#55D6FF] uppercase tracking-wider">{adminRole || 'admin'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/15 border border-rose-500/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="h-16 px-4 sm:px-6 border-b border-[#1F3056] bg-[#081023]/80 backdrop-blur-md flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-lg text-[#A9B8D0] hover:text-white hover:bg-white/5"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#A9B8D0]">
            Administrator Workspace
          </span>
          <span className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Server-Verified Session
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
