import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
  Rocket,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import CosmicBackground from '../components/cosmic/CosmicBackground'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn, isConfigured } = useAuth()

  const redirectTo = location.state?.from?.pathname || '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.')
      return
    }
    setLoading(true)
    try {
      await signIn({ email: email.trim(), password })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please verify your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handleDemoLogin = async () => {
    setError(null)
    setLoading(true)
    try {
      await signIn({ email: 'demo@careerpilot.ai', password: 'demo1234' })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err?.message || 'Demo sign-in could not be completed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10 overflow-x-hidden">
      <CosmicBackground variant="hero" />

      {/* Subtle navigation back to Landing Page */}
      <div className="relative z-10 w-full max-w-[548px] mb-3.5 sm:mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A9B8D0] hover:text-[#F4F7FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#55D6FF]" />
          Back to CareerPilot AI
        </Link>
      </div>

      {/* Centered Earth Horizon Dark Navy Glass Card (~548px desktop presence) */}
      <main className="relative z-10 w-full max-w-[548px] animate-fade-in">
        <section
          aria-label="Sign in to CareerPilot AI"
          className="earth-glass-panel px-6 py-7 sm:px-12 sm:py-11"
        >
          {/* Distinctive CareerPilot AI Crest + Wordmark + Subtitle */}
          <div className="text-center mb-6 sm:mb-7">
            <Link
              to="/"
              className="inline-flex flex-col items-center group focus:outline-none"
            >
              <div className="relative flex items-center justify-center w-14 h-14 mb-3.5">
                {/* Soft atmospheric cyan-violet orbital glow */}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#55D6FF]/30 via-[#347DFF]/20 to-[#6957E8]/30 blur-md opacity-85 group-hover:opacity-100 transition-opacity"
                />
                {/* Crisp glowing crest frame */}
                <span className="relative w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#10264B]/95 to-[#08142A]/95 border border-[#55D6FF]/45 shadow-[0_0_24px_rgba(57,197,255,0.28),inset_0_1px_0_rgba(186,236,255,0.4)] group-hover:border-[#55D6FF]/75 transition-all">
                  <Rocket
                    className="w-6 h-6 text-[#55D6FF] drop-shadow-[0_0_10px_rgba(85,214,255,0.65)]"
                    strokeWidth={2}
                  />
                </span>
              </div>
              <h1 className="type-page-title text-[#F4F7FF] leading-tight">
                CareerPilot{' '}
                <span className="bg-gradient-to-r from-[#55D6FF] via-[#7CCBFF] to-[#9E94FF] bg-clip-text text-transparent">
                  AI
                </span>
              </h1>
            </Link>
            <p className="mt-2 text-[15px] sm:text-base text-[#A9B8D0] leading-relaxed">
              Your gateway to intelligent career navigation
            </p>
          </div>

          {/* Restrained Supabase Config Info Strip (only when env vars are missing) */}
          {!isConfigured && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-[#08142A]/75 border border-[#4BADFF]/25 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-[#A9B8D0]">
              <Info className="w-4 h-4 text-[#55D6FF] shrink-0 mt-0.5" />
              <span>
                Supabase auth is not configured in environment variables. Use{' '}
                <strong className="font-medium text-[#F4F7FF]">Demo Account Sign In</strong> below
                to preview the platform.
              </span>
            </div>
          )}

          {/* Error Feedback */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-500/14 border border-rose-400/40 px-3.5 py-2.5 text-sm text-rose-100"
            >
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div className="relative">
              <label htmlFor="login-email" className="sr-only">
                Email address
              </label>
              <Mail
                className="w-[18px] h-[18px] text-[#A9B8D0] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.9}
              />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="earth-input w-full h-[50px] sm:h-[54px] rounded-xl pl-12 pr-4 text-base"
              />
            </div>

            {/* Password */}
            <div className="relative">
              <label htmlFor="login-password" className="sr-only">
                Password
              </label>
              <Lock
                className="w-[18px] h-[18px] text-[#A9B8D0] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.9}
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="earth-input w-full h-[50px] sm:h-[54px] rounded-xl pl-12 pr-12 text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#A9B8D0] hover:text-[#F4F7FF] hover:bg-white/5 transition-colors cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="w-[18px] h-[18px]" />
                ) : (
                  <Eye className="w-[18px] h-[18px]" />
                )}
              </button>
            </div>

            {/* Remember me + Forgot password */}
            <div className="flex items-center justify-between pt-1 pb-2 text-sm">
              <button
                type="button"
                role="checkbox"
                aria-checked={rememberMe}
                onClick={() => setRememberMe((prev) => !prev)}
                className="inline-flex items-center gap-2.5 text-[#A9B8D0] hover:text-[#F4F7FF] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#55D6FF] rounded-md"
              >
                <span
                  className={`w-[18px] h-[18px] rounded-[5px] flex items-center justify-center border transition-all ${
                    rememberMe
                      ? 'bg-gradient-to-br from-[#4169FF] to-[#6957E8] border-[#8174FF] shadow-[0_0_12px_rgba(105,87,232,0.5)]'
                      : 'bg-[var(--ui-bg)] border-[var(--border-strong)]'
                  }`}
                >
                  {rememberMe && <Check className="w-3 h-3 text-[#F4F7FF]" strokeWidth={3} />}
                </span>
                <span>Remember me</span>
              </button>

              <Link
                to="/forgot-password"
                className="text-sm font-medium text-[#A9B8D0] hover:text-[#55D6FF] transition-colors"
              >
                Forgot Password?
              </Link>
            </div>

            {/* Primary Gradient Sign In Button */}
            <button
              type="submit"
              disabled={loading}
              className="earth-btn-primary w-full h-[50px] sm:h-[54px] rounded-full text-base font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Subtle Hairline Divider */}
          <div className="my-5 sm:my-6 flex items-center gap-3">
            <div className="earth-divider flex-1" />
            <span className="text-[13px] font-medium text-[#A9B8D0] whitespace-nowrap">
              Or continue with
            </span>
            <div className="earth-divider flex-1" />
          </div>

          {/* Demo Account Access */}
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="earth-btn-secondary w-full h-12 sm:h-[50px] rounded-xl text-[15px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#55D6FF]" />
            Demo Account Sign In
          </button>

          {/* Footer Link */}
          <p className="mt-6 sm:mt-7 text-center text-[15px] text-[#A9B8D0]">
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#55D6FF] hover:text-[#F4F7FF] transition-colors"
            >
              Sign up
            </Link>
          </p>
        </section>
      </main>
    </div>
  )
}
