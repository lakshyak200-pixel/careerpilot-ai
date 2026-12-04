import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import BrandLogo from '../components/common/BrandLogo'

function evaluatePasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'bg-[#E2E8F0]' }
  let score = 0
  if (password.length >= 6) score += 1
  if (password.length >= 10) score += 1
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  const map = {
    1: { label: 'Weak', color: 'bg-[#DC2626]' },
    2: { label: 'Fair', color: 'bg-[#F59E0B]' },
    3: { label: 'Good', color: 'bg-[#2563EB]' },
    4: { label: 'Strong', color: 'bg-[#16A34A]' },
  }

  return { score, ...(map[score] || { label: 'Weak', color: 'bg-[#DC2626]' }) }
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
      setError(err?.message || 'An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-[#F8FAFC] overflow-hidden flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-10">
      {/* Subtle Corner Shapes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#ECFDF5]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-[#F0FDF4]"
      />

      <div className="relative z-10 w-full max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6 lg:hidden">
          <Link to="/" className="inline-flex items-center">
            <BrandLogo size="lg" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
        </div>

        <div className="hidden lg:flex items-center justify-end mb-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: Prominent Logo + Headline + Large Laptop & Target Vector Illustration */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-center space-y-6">
            <Link to="/" className="inline-flex items-center self-start">
              <BrandLogo size="lg" showSubtitle />
            </Link>

            <div className="space-y-4">
              <h1 className="text-4xl xl:text-5xl font-bold text-[#0F172A] leading-[1.12] tracking-tight">
                Create Your{' '}
                <span className="text-[#0D9488]">Account</span>
              </h1>
              <p className="text-lg text-[#475569] leading-relaxed max-w-md">
                Join CareerPilot AI and take the next step toward your dream engineering career.
              </p>
            </div>

            <div className="pt-2">
              <svg
                viewBox="0 0 380 250"
                className="w-full max-w-[460px] h-auto"
                fill="none"
                aria-hidden="true"
              >
                <ellipse cx="185" cy="155" rx="150" ry="82" fill="#ECFDF5" />

                {/* Laptop Screen */}
                <rect
                  x="72"
                  y="72"
                  width="154"
                  height="104"
                  rx="10"
                  fill="#1E293B"
                />
                <rect x="82" y="82" width="134" height="84" rx="6" fill="#FFFFFF" />
                <rect x="94" y="132" width="14" height="24" rx="3" fill="#93C5FD" />
                <rect x="114" y="120" width="14" height="36" rx="3" fill="#60A5FA" />
                <rect x="134" y="108" width="14" height="48" rx="3" fill="#2563EB" />
                <rect x="154" y="96" width="14" height="60" rx="3" fill="#F59E0B" />
                <path d="M54 176H246L236 188H64L54 176Z" fill="#0F172A" />

                {/* Target Bullseye */}
                <circle cx="268" cy="108" r="42" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
                <circle cx="268" cy="108" r="28" fill="#DBEAFE" />
                <circle cx="268" cy="108" r="14" fill="#2563EB" />
                <circle cx="268" cy="108" r="5" fill="#FFFFFF" />
                <path d="M298 78L272 104" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
                <path d="M292 74L304 72L302 84" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />

                {/* Books */}
                <rect x="220" y="182" width="84" height="12" rx="4" fill="#2563EB" />
                <rect x="228" y="170" width="76" height="12" rx="4" fill="#F59E0B" />
              </svg>
            </div>
          </div>

          {/* Right Column: Floating White Sign-Up Card */}
          <main className="lg:col-span-7 w-full max-w-[560px] mx-auto lg:ml-auto">
            <section
              aria-label="Create a CareerPilot AI account"
              className="bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.08)] p-8 sm:p-10"
            >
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
                <h2 className="text-3xl font-bold text-[#0F172A]">Sign Up</h2>
                <p className="text-sm text-[#64748B] mt-1.5">
                  Create your CareerPilot AI account
                </p>
              </div>

              {emailSent ? (
                <div className="text-center space-y-5">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#16A34A]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-[#0F172A]">Confirm your email</h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      We sent a confirmation link to{' '}
                      <span className="font-semibold text-[#0F172A]">{email}</span>. Click the link to activate your account.
                    </p>
                  </div>
                  <Link to="/login" className="cp-btn-primary w-full justify-center">
                    Go to Sign In
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {!isConfigured && (
                    <div className="p-3.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl flex items-start gap-2.5 text-sm text-[#166534]">
                      <Info className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                      <span>
                        Supabase is not configured in <code className="font-mono">.env</code>. Add your project credentials to create an account.
                      </span>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex items-start gap-2.5 text-sm text-[#DC2626]"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="reg-name" className="text-xs font-semibold text-[#0F172A] block">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reg-name"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="cp-input !pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="reg-email" className="text-xs font-semibold text-[#0F172A] block">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reg-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email"
                          className="cp-input !pl-10"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="reg-college" className="text-xs font-semibold text-[#0F172A] block">
                        College <span className="text-[#64748B] font-normal">(optional)</span>
                      </label>
                      <input
                        id="reg-college"
                        type="text"
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        placeholder="College name"
                        className="cp-input"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="reg-degree" className="text-xs font-semibold text-[#0F172A] block">
                        Degree &amp; Year <span className="text-[#64748B] font-normal">(optional)</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          id="reg-degree"
                          type="text"
                          value={degree}
                          onChange={(e) => setDegree(e.target.value)}
                          placeholder="B.Tech"
                          className="cp-input"
                        />
                        <input
                          id="reg-year"
                          type="number"
                          value={graduationYear}
                          onChange={(e) => setGraduationYear(e.target.value)}
                          placeholder="2027"
                          min="2020"
                          max="2035"
                          className="cp-input"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="reg-branch" className="text-xs font-semibold text-[#0F172A] block">
                      Branch / Major <span className="text-[#64748B] font-normal">(optional)</span>
                    </label>
                    <input
                      id="reg-branch"
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="Computer Science"
                      className="cp-input"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="reg-password" className="text-xs font-semibold text-[#0F172A] block">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Create a password"
                          className="cp-input !pl-10 !pr-9"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="reg-confirm-password" className="text-xs font-semibold text-[#0F172A] block">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reg-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="cp-input !pl-10"
                        />
                      </div>
                    </div>
                  </div>

                  {password && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden flex gap-1">
                        {[1, 2, 3, 4].map((level) => (
                          <div
                            key={level}
                            className={`flex-1 rounded-full ${
                              strength.score >= level ? strength.color : 'bg-transparent'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-medium text-[#64748B]">{strength.label}</span>
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs text-[#475569] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="h-4 w-4 mt-0.5 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <span>
                      I agree to use CareerPilot AI for educational career preparation.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="cp-btn-primary w-full justify-center !py-3 text-base"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      <span>Create Account</span>
                    )}
                  </button>

                  <p className="text-center text-sm text-[#64748B] pt-1">
                    Already have an account?{' '}
                    <Link to="/login" className="font-semibold text-[#0D9488] hover:text-[#0F766E]">
                      Sign In
                    </Link>
                  </p>
                </form>
              )}
            </section>
          </main>
        </div>
      </div>
    </div>
  )
}
