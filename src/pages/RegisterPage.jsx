import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  Mail,
  Rocket,
  User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import CosmicBackground from '../components/cosmic/CosmicBackground'

function evaluatePasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'bg-[#4BADFF]/20' }
  let score = 0
  if (password.length >= 6) score += 1
  if (password.length >= 10) score += 1
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  const map = {
    1: { label: 'Weak', color: 'bg-rose-500' },
    2: { label: 'Fair', color: 'bg-amber-400' },
    3: { label: 'Good', color: 'bg-[#55D6FF]' },
    4: { label: 'Strong', color: 'bg-emerald-400' },
  }

  return { score, ...(map[score] || { label: 'Weak', color: 'bg-rose-500' }) }
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const { signUp, isConfigured } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [college, setCollege] = useState('')
  const [degree, setDegree] = useState('')
  const [branch, setBranch] = useState('')
  const [graduationYear, setGraduationYear] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  const strength = useMemo(() => evaluatePasswordStrength(password), [password])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (!termsAccepted) {
      setError('Please confirm the platform terms to continue.')
      return
    }

    setLoading(true)
    try {
      const { error: signUpError, needsEmailConfirmation } = await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        college: college.trim(),
        degree: degree.trim(),
        branch: branch.trim(),
        graduationYear: graduationYear ? Number(graduationYear) : null,
      })

      if (signUpError) {
        setError(signUpError.message || 'Unable to create account. Please try again.')
        return
      }

      if (needsEmailConfirmation) {
        setEmailSent(true)
        return
      }

      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err?.message || 'An unexpected error occurred during registration.')
    } finally {
      setLoading(false)
    }
  }

  if (emailSent) {
    return (
      <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-x-hidden">
        <CosmicBackground variant="hero" />
        <div className="relative z-10 earth-glass-panel max-w-[480px] w-full px-7 py-9 sm:px-10 text-center space-y-5 animate-fade-in">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#55D6FF]/35 bg-[rgba(101,201,232,0.12)] text-[var(--accent-primary)]">
            <Mail className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-bold text-[#F4F7FF]">Confirm your email</h1>
            <p className="text-[15px] text-[#A9B8D0] leading-relaxed">
              We sent a verification link to <strong className="text-[#F4F7FF]">{email}</strong>.
              Open the link to activate your CareerPilot AI workspace.
            </p>
          </div>
          <Link to="/login" className="earth-btn-primary w-full h-[50px] text-base">
            <span>Continue to Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10 overflow-x-hidden">
      <CosmicBackground variant="hero" />

      {/* Top Navigation */}
      <div className="relative z-10 w-full max-w-[600px] mb-3.5 sm:mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A9B8D0] hover:text-[#F4F7FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--accent-primary)]" />
          Back to CareerPilot AI
        </Link>
        <Link
          to="/login"
          className="text-sm font-medium text-[var(--accent-primary)] hover:text-[#F4F7FF] transition-colors"
        >
          Sign In
        </Link>
      </div>

      {/* Centered Earth Horizon Registration Panel */}
      <main className="relative z-10 w-full max-w-[600px] animate-fade-in">
        <section
          aria-label="Create CareerPilot AI account"
          className="earth-glass-panel px-6 py-7 sm:px-11 sm:py-10"
        >
          <div className="text-center mb-6">
            <Link to="/" className="inline-flex flex-col items-center group focus:outline-none">
              <div className="relative flex items-center justify-center w-13 h-13 mb-3">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#55D6FF]/30 via-[#347DFF]/20 to-[#6957E8]/30 blur-md opacity-85 group-hover:opacity-100 transition-opacity"
                />
                <span className="relative w-13 h-13 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#10264B]/95 to-[#08142A]/95 border border-[var(--accent-primary)] shadow-[0_0_24px_rgba(57,197,255,0.28),inset_0_1px_0_rgba(186,236,255,0.4)]">
                  <Rocket
                    className="w-6 h-6 text-[var(--accent-primary)] drop-shadow-[0_0_10px_rgba(85,214,255,0.65)]"
                    strokeWidth={2}
                  />
                </span>
              </div>
              <h1 className="type-page-title text-[#F4F7FF] leading-tight">
                Create your{' '}
                <span className="bg-gradient-to-r from-[#55D6FF] via-[#7CCBFF] to-[#9E94FF] bg-clip-text text-transparent">
                  CareerPilot AI
                </span>{' '}
                account
              </h1>
            </Link>
            <p className="mt-1.5 text-[15px] text-[#A9B8D0]">
              Set up your student career workspace once to personalize analysis &amp; roadmaps.
            </p>
          </div>

          {!isConfigured && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-[#08142A]/75 border border-[#4BADFF]/25 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-[#A9B8D0]">
              <Info className="h-4 w-4 shrink-0 text-[var(--accent-primary)] mt-0.5" />
              <span>
                Supabase is not configured in this environment. Registration requires{' '}
                <code className="text-[#F4F7FF]">VITE_SUPABASE_URL</code> and{' '}
                <code className="text-[#F4F7FF]">VITE_SUPABASE_ANON_KEY</code>.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-500/14 border border-rose-400/40 px-3.5 py-2.5 text-sm text-rose-100"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              {/* Full Name */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-fullname"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#A9B8D0]" />
                  <input
                    id="reg-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Amit Singh"
                    className="earth-input w-full h-12 rounded-xl pl-11 pr-4 text-base"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#A9B8D0]" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    className="earth-input w-full h-12 rounded-xl pl-11 pr-4 text-base"
                  />
                </div>
              </div>

              {/* College */}
              <div>
                <label
                  htmlFor="reg-college"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  College / University
                </label>
                <div className="relative">
                  <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A9B8D0]" />
                  <input
                    id="reg-college"
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="Institute name"
                    className="earth-input w-full h-11 rounded-xl pl-10 pr-3.5 text-base"
                  />
                </div>
              </div>

              {/* Graduation Year */}
              <div>
                <label
                  htmlFor="reg-year"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Graduation Year
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A9B8D0]" />
                  <input
                    id="reg-year"
                    type="number"
                    min="2000"
                    max="2035"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    placeholder="2026"
                    className="earth-input w-full h-11 rounded-xl pl-10 pr-3.5 text-base"
                  />
                </div>
              </div>

              {/* Degree */}
              <div>
                <label
                  htmlFor="reg-degree"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Degree
                </label>
                <div className="relative">
                  <BookOpen className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A9B8D0]" />
                  <input
                    id="reg-degree"
                    type="text"
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="B.Tech / MCA / B.Sc"
                    className="earth-input w-full h-11 rounded-xl pl-10 pr-3.5 text-base"
                  />
                </div>
              </div>

              {/* Branch */}
              <div>
                <label
                  htmlFor="reg-branch"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Branch / Major
                </label>
                <input
                  id="reg-branch"
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="Computer Science"
                  className="earth-input w-full h-11 rounded-xl px-3.5 text-base"
                />
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A9B8D0]" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="earth-input w-full h-12 rounded-xl pl-10 pr-11 text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#A9B8D0] hover:text-[#F4F7FF] hover:bg-white/5 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-sm font-medium text-[#A9B8D0] mb-1.5"
                >
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A9B8D0]" />
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="earth-input w-full h-12 rounded-xl pl-10 pr-3.5 text-base"
                  />
                </div>
              </div>
            </div>

            {password && (
              <div className="space-y-1.5 pt-0.5">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        strength.score >= step ? strength.color : 'bg-[#4BADFF]/15'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[15px] text-[#A9B8D0]">
                  Strength: <span className="font-semibold text-[#F4F7FF]">{strength.label}</span>
                </p>
              </div>
            )}

            {/* Terms Checkbox */}
            <div className="pt-1">
              <button
                type="button"
                role="checkbox"
                aria-checked={termsAccepted}
                onClick={() => setTermsAccepted((prev) => !prev)}
                className="flex items-start gap-2.5 text-left text-sm text-[#A9B8D0] hover:text-[#F4F7FF] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#55D6FF] rounded-md"
              >
                <span
                  className={`mt-0.5 w-[18px] h-[18px] shrink-0 rounded-[5px] flex items-center justify-center border transition-all ${
                    termsAccepted
                      ? 'bg-gradient-to-br from-[#4169FF] to-[#6957E8] border-[#8174FF] shadow-[0_0_12px_rgba(105,87,232,0.5)]'
                      : 'bg-[var(--ui-bg)] border-[var(--border-strong)]'
                  }`}
                >
                  {termsAccepted && <Check className="w-3 h-3 text-[#F4F7FF]" strokeWidth={3} />}
                </span>
                <span>
                  I understand CareerPilot AI is a career preparation workspace and agree to the
                  platform terms of use.
                </span>
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="earth-btn-primary w-full h-[52px] text-base disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create Free Account</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-[15px] text-[#A9B8D0]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[var(--accent-primary)] hover:text-[#F4F7FF] transition-colors"
            >
              Sign in
            </Link>
          </p>
        </section>
      </main>
    </div>
  )
}
