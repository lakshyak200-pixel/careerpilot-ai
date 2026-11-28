import { Navigate, Outlet, useLocation, Link } from 'react-router-dom'
import { ShieldAlert, ArrowLeft } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import LoadingSpinner from '../ui/LoadingSpinner'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <LoadingSpinner />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <Outlet />
}

export function AdminRoute() {
  const { user, loading, isAdmin, adminLoading } = useAuth()
  const location = useLocation()

  if (loading || adminLoading) {
    return <LoadingSpinner />
  }

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#060B19] text-[#F4F7FF] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#0D162D]/90 border border-rose-500/35 p-7 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Access Denied</h1>
          <p className="text-sm text-[#A9B8D0] leading-relaxed">
            Your account does not have administrator privileges. Only authorized CareerPilot AI administrators can access this portal.
          </p>
          <div className="pt-2 flex justify-center">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#162344] hover:bg-[#1E315C] border border-[#55D6FF]/30 text-xs font-semibold text-[#55D6FF] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Student Dashboard
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return <Outlet />
}

export function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <LoadingSpinner />
  }

  if (user) {
    const from = location.state?.from?.pathname || '/dashboard'
    return <Navigate to={from} replace />
  }

  return children
}
