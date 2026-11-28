import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import CosmicBackground from '../../components/cosmic/CosmicBackground'
import LoadingSpinner from '../../components/ui/LoadingSpinner'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isAdmin, loading: authLoading, adminLoading, signIn, signOut, verifyAdminStatus } = useAuth()

  const redirectTo = location.state?.from?.pathname || '/admin/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  if (authLoading || adminLoading) {
    return <LoadingSpinner />
  }

  // If already signed in as a server-verified administrator, go straight to /admin/dashboard
  if (user && isAdmin) {
    return <Navigate to={redirectTo} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Please enter your administrator email and password.')
      return
    }
    setLoading(true)
    try {
      const res = await signIn({ email: email.trim(), password })
      if (res?.error) {
        setError(res.error.message || 'Invalid login credentials.')
        return
      }
      const token = res?.data?.session?.access_token
      const adminCheck = await verifyAdminStatus(token)
      if (!adminCheck.isAdmin) {
        await signOut()
        if (adminCheck.status === 403) {
          setError('Access Denied: This account does not have administrator privileges.')
        } else {
          setError(adminCheck.error || 'Unable to verify administrator privileges.')
        }
        return
      }
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please verify your administrator credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10 overflow-x-hidden">
      <CosmicBackground variant="hero" />

      <div className="relative z-10 w-full max-w-[520px] mb-4 flex items-center justify-between">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A9B8D0] hover:text-[#F4F7FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#55D6FF]" />
          Student Sign In
        </Link>
      </div>

      <main className="relative z-10 w-full max-w-[520px] animate-fade-in">
        <section className="earth-glass-panel px-6 py-8 sm:px-11 sm:py-10">
          <div className="text-center mb-7">
            <div className="w-14 h-14 mx-auto mb-3.5 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#10264B]/95 to-[#08142A]/95 border border-[#55D6FF]/45 shadow-[0_0_24px_rgba(57,197,255,0.28)]">
              <ShieldCheck className="w-6 h-6 text-[#55D6FF]" />
            </div>
            <h1 className="type-page-title text-[#F4F7FF] leading-tight">
              Admin <span className="text-[#55D6FF]">Portal</span>
            </h1>
            <p className="mt-2 text-sm text-[#A9B8D0]">
              Restricted administrator access for CareerPilot AI
            </p>
          </div>

          {user && !isAdmin && !error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-amber-500/12 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-100">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                You are currently signed in as <strong>{user.email}</strong>, which is not an administrator account. Sign in with an administrator account below.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-500/14 border border-rose-400/40 px-3.5 py-2.5 text-sm text-rose-100"
            >
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Mail className="w-[18px] h-[18px] text-[#A9B8D0] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Administrator email"
                className="earth-input w-full h-[50px] rounded-xl pl-12 pr-4 text-base"
              />
            </div>

            <div className="relative">
              <Lock className="w-[18px] h-[18px] text-[#A9B8D0] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="earth-input w-full h-[50px] rounded-xl pl-12 pr-12 text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#A9B8D0] hover:text-[#F4F7FF] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="earth-btn-primary w-full h-[50px] rounded-full text-base font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying Access...
                </>
              ) : (
                <>
                  Sign In to Admin Portal
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  )
}
