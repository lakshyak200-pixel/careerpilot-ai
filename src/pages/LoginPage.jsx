import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import BrandLogo from '../components/common/BrandLogo'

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
    <div className="relative min-h-screen bg-[#F8FAFC] overflow-hidden flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-10">
      {/* Subtle Soft Light-Green Corner Shapes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#ECFDF5]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-[#F0FDF4]"
      />

      <div className="relative z-10 w-full max-w-6xl mx-auto">
        {/* Top Bar: Back link */}
        <div className="flex items-center justify-between mb-6 lg:hidden">
          <Link to="/" className="inline-flex items-center">
            <BrandLogo size="lg" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="hidden lg:flex items-center justify-end mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>

        {/* Main 2-Column Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: Prominent Logo + Headline + Large Student Illustration */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6">
            <Link to="/" className="inline-flex items-center self-start">
              <BrandLogo size="lg" showSubtitle />
            </Link>

            <div className="space-y-4">
              <h1 className="text-4xl xl:text-5xl font-bold text-[#0F172A] leading-[1.12] tracking-tight">
                Your Career Journey Starts{' '}
                <span className="text-[#0D9488]">Here.</span>
              </h1>
              <p className="text-lg text-[#475569] leading-relaxed max-w-lg">
                Analyze your skills, build a structured learning roadmap, and practice role-tailored
                mock interviews.
              </p>
            </div>

            {/* Clean Student + Resume + Laptop Vector Illustration */}
            <div className="pt-2">
              <svg
                viewBox="0 0 420 270"
                className="w-full max-w-[500px] h-auto"
                fill="none"
                aria-hidden="true"
              >
                {/* Soft Backdrop Blob */}
                <ellipse cx="205" cy="165" rx="165" ry="92" fill="#ECFDF5" />

                {/* Resume Card */}
                <rect
                  x="36"
                  y="54"
                  width="96"
                  height="122"
                  rx="12"
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="2"
                />
                <text x="50" y="76" fill="#0F172A" fontSize="12" fontWeight="700">
                  Resume
                </text>
                <circle cx="54" cy="96" r="6" fill="#DCFCE7" />
                <path d="M51 96L53 98L57 94" stroke="#16A34A" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="66" y="93" width="50" height="6" rx="3" fill="#CBD5E1" />
                <circle cx="54" cy="116" r="6" fill="#DCFCE7" />
                <path d="M51 116L53 118L57 114" stroke="#16A34A" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="66" y="113" width="44" height="6" rx="3" fill="#CBD5E1" />
                <circle cx="54" cy="136" r="6" fill="#DBEAFE" />
                <rect x="66" y="133" width="48" height="6" rx="3" fill="#CBD5E1" />

                {/* Floating Bar Chart Card */}
                <rect
                  x="278"
                  y="92"
                  width="94"
                  height="64"
                  rx="12"
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="2"
                />
                <rect x="296" y="128" width="10" height="16" rx="3" fill="#93C5FD" />
                <rect x="312" y="118" width="10" height="26" rx="3" fill="#60A5FA" />
                <rect x="328" y="110" width="10" height="34" rx="3" fill="#2563EB" />
                <rect x="344" y="102" width="10" height="42" rx="3" fill="#F59E0B" />

                {/* Graduation Cap */}
                <path d="M266 56L294 44L322 56L294 68L266 56Z" fill="#1E293B" />
                <path d="M278 62V74C278 74 285 79 294 79C303 79 310 74 310 74V62" fill="#334155" />
                <path d="M320 57V72" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />

                {/* Student Figure */}
                <circle cx="195" cy="108" r="22" fill="#FDBA74" />
                <path
                  d="M174 102C176 86 196 80 212 89C217 92 218 102 216 106C209 98 189 96 174 102Z"
                  fill="#0F172A"
                />
                <path
                  d="M158 192C158 158 174 140 195 140C216 140 232 158 232 192H158Z"
                  fill="#0D9488"
                />

                {/* Books */}
                <rect x="106" y="206" width="54" height="12" rx="4" fill="#F59E0B" />
                <rect x="112" y="194" width="50" height="12" rx="4" fill="#1E293B" />

                {/* Laptop */}
                <path d="M196 172H268L258 216H186L196 172Z" fill="#1E293B" />
                <rect x="174" y="214" width="94" height="6" rx="3" fill="#0F172A" />
                <path d="M236 188L228 201L224 196L218 194L236 188Z" fill="#FFFFFF" />
              </svg>
            </div>
          </div>

          {/* Right Column: Floating Pure-White Sign-In Card */}
          <main className="lg:col-span-6 w-full max-w-[480px] mx-auto lg:ml-auto">
            <section
              aria-label="Sign in to CareerPilot AI"
              className="bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.08)] p-8 sm:p-10"
            >
              {/* Circular Top Icon */}
              <div className="text-center mb-6">
                <div className="mx-auto w-14 h-14 rounded-full bg-[#0D9488] text-white flex items-center justify-center mb-4 shadow-sm">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M21 3L14.2 21L10.8 13.2L3 9.8L21 3Z"
                      fill="#FFFFFF"
                      stroke="#FFFFFF"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <h2 className="text-3xl font-bold text-[#0F172A]">Sign In</h2>
                <p className="text-sm text-[#64748B] mt-1.5">
                  Welcome back to CareerPilot AI
                </p>
              </div>

              <div className="space-y-4">
                {!isConfigured && (
                  <div className="p-3.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl flex items-start gap-2.5 text-sm text-[#166534]">
                    <Info className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                    <span>
                      Supabase is not configured in <code className="font-mono">.env</code>. Use <strong>Try Demo Workspace</strong> below to explore.
                    </span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex items-start gap-2.5 text-sm text-[#DC2626]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="text-sm font-semibold text-[#0F172A] block">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        autoComplete="email"
                        className="cp-input !pl-10 !py-3 text-base"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="login-password" className="text-sm font-semibold text-[#0F172A] block">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="cp-input !pl-10 !pr-10 !py-3 text-base"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm pt-0.5">
                    <label className="flex items-center gap-2 text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-[#CBD5E1] text-[#0D9488] focus:ring-[#0D9488]"
                      />
                      <span>Remember me</span>
                    </label>
                    <Link
                      to="/forgot-password"
                      className="font-semibold text-[#0D9488] hover:text-[#0F766E]"
                    >
                      Forgot Password?
                    </Link>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="cp-btn-primary w-full justify-center !py-3 text-base"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <span>Sign In</span>
                    )}
                  </button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E2E8F0]" />
                  <span className="shrink mx-3 text-xs font-semibold text-[#94A3B8]">OR</span>
                  <div className="flex-grow border-t border-[#E2E8F0]" />
                </div>

                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={loading}
                  className="cp-btn-secondary w-full justify-center text-base !py-3"
                >
                  Try Demo Workspace
                </button>

                <p className="text-center text-sm text-[#64748B] pt-1">
                  Don&apos;t have an account?{' '}
                  <Link to="/register" className="font-semibold text-[#0D9488] hover:text-[#0F766E]">
                    Create Account
                  </Link>
                </p>
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  )
}
