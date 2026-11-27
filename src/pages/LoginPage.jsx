import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn, isConfigured } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const redirectTo = location.state?.from?.pathname || '/dashboard'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.')
      return
    }

    setLoading(true)
    try {
      const { error: signInError } = await signIn({
        email: email.trim(),
        password,
      })

      if (signInError) {
        setError(signInError.message || 'Invalid login credentials. Please try again.')
        return
      }

      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err?.message || 'An unexpected error occurred during sign in.')
    } finally {
      setLoading(false)
    }
  }

  const handleDemoLogin = async () => {
    setError('')
    setLoading(true)
    try {
      const { error: demoError } = await signIn({
        email: 'demo@careerpilot.ai',
        password: 'demo1234',
      })

      if (demoError) {
        setError(demoError.message || 'Demo login failed.')
        return
      }

      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err?.message || 'Could not start demo session.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden border-r border-border bg-surface-muted/40 p-12 flex-col justify-between saas-gradient-hero">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-brand-500/15 blur-3xl" />
          <div className="absolute bottom-12 right-0 h-80 w-80 rounded-full bg-navy-600/20 blur-3xl" />
        </div>

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white shadow-lg shadow-brand-500/25">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-ink-primary">
                CareerPilot <span className="text-brand-400">AI</span>
              </span>
              <p className="text-[11px] text-ink-muted">AI Career Intelligence Workspace</p>
            </div>
          </Link>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="saas-badge-brand">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Resume • Skill Gap • Roadmap • Mock Interview</span>
          </div>

          <h1 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-ink-primary">
            Pick up right where your{' '}
            <span className="text-brand-400">career preparation</span> left off.
          </h1>

          <p className="text-sm text-ink-secondary leading-relaxed">
            Access your saved resumes, weighted role analyses, skill gap matrix, milestone
            learning roadmaps, and past AI mock interview transcripts.
          </p>

          <div className="space-y-3 pt-2">
            {[
              'Role-scoped career profiles with isolated roadmap progress',
              'spaCy NER V2 skill extraction + custom Job Description matching',
              'Qwen2.5-1.5B LoRA V4.1 technical & behavioral interview rounds',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-xs text-ink-secondary">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-ink-muted">
          <ShieldCheck className="h-4 w-4 text-brand-400" />
          <span>Protected by Supabase Auth & User-Scoped Storage Policies</span>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex-1 flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <Compass className="h-5 w-5" />
              </div>
              <span className="text-base font-bold text-ink-primary">
                CareerPilot <span className="text-brand-400">AI</span>
              </span>
            </Link>
            <Link
              to="/explore-careers"
              className="text-xs font-medium text-ink-secondary hover:text-ink-primary"
            >
              Explore Roles
            </Link>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Sign in to your account
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-brand-400 hover:text-brand-300 transition-colors"
              >
                Create one free
              </Link>
            </p>
          </div>

          {!isConfigured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-300">Supabase Auth Not Configured</p>
                <p className="mt-0.5 text-amber-200/80">
                  Live database sign-in is unavailable without VITE_SUPABASE_URL and anon key. Use
                  Quick Demo Login below to preview the workspace.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="saas-card p-6 sm:p-7 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-border bg-surface-inset pl-10 pr-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500/60"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-border bg-surface-inset pl-10 pr-11 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:text-ink-primary transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-border-strong bg-surface-inset text-brand-500 focus:ring-brand-500/40"
                />
                <span>Keep me signed in on this browser</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-60 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/20 transition-all"
              >
                <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                <span className="bg-surface px-3 text-ink-muted">Or try locally</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-elevated hover:bg-surface-muted disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-ink-primary transition-colors"
            >
              <Sparkles className="h-4 w-4 text-brand-400" />
              <span>Quick Demo Sign In (No Account Needed)</span>
            </button>
          </div>

          <p className="text-center text-xs text-ink-muted">
            <Link to="/" className="hover:text-ink-primary transition-colors">
              ← Back to CareerPilot AI home
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
