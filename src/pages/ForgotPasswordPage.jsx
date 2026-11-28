import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  Rocket,
  Send,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import CosmicBackground from '../components/cosmic/CosmicBackground'

export default function ForgotPasswordPage() {
  const { resetPassword, isConfigured } = useAuth()

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }

    setLoading(true)
    try {
      const { error: resetError } = await resetPassword(email.trim())
      if (resetError) {
        setError(resetError.message || 'Could not send reset email. Please try again.')
        return
      }
      setSubmitted(true)
    } catch (err) {
      setError(err?.message || 'An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10 overflow-x-hidden">
      <CosmicBackground variant="hero" />

      <div className="relative z-10 w-full max-w-[520px] mb-3.5 sm:mb-4 flex items-center justify-between">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A9B8D0] hover:text-[#F4F7FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#55D6FF]" />
          Back to Sign In
        </Link>
      </div>

      <main className="relative z-10 w-full max-w-[520px] animate-fade-in">
        <section
          aria-label="Reset password for CareerPilot AI"
          className="earth-glass-panel px-6 py-8 sm:px-11 sm:py-10"
        >
          {/* Centered CareerPilot AI Crest */}
          <div className="text-center mb-6 sm:mb-7">
            <Link to="/" className="inline-flex flex-col items-center group focus:outline-none">
              <div className="relative flex items-center justify-center w-14 h-14 mb-3.5">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#55D6FF]/30 via-[#347DFF]/20 to-[#6957E8]/30 blur-md opacity-85 group-hover:opacity-100 transition-opacity"
                />
                <span className="relative w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#10264B]/95 to-[#08142A]/95 border border-[#55D6FF]/45 shadow-[0_0_24px_rgba(57,197,255,0.28),inset_0_1px_0_rgba(186,236,255,0.4)] group-hover:border-[#55D6FF]/75 transition-all">
                  <Rocket
                    className="w-6 h-6 text-[#55D6FF] drop-shadow-[0_0_10px_rgba(85,214,255,0.65)]"
                    strokeWidth={2}
                  />
                </span>
              </div>
              <span className="font-heading text-xl font-bold tracking-[-0.02em] text-[#F4F7FF]">
                CareerPilot{' '}
                <span className="bg-gradient-to-r from-[#55D6FF] via-[#7CCBFF] to-[#9E94FF] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
            </Link>
          </div>

          {submitted ? (
            <div className="text-center space-y-5">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#55D6FF]/35 bg-[#39C5FF]/12 text-[#55D6FF]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#F4F7FF]">
                  Check your inbox
                </h1>
                <p className="text-[15px] text-[#A9B8D0] leading-relaxed">
                  If an account matches <strong className="text-[#F4F7FF]">{email}</strong>, we
                  sent a password reset link. Open it to set a new password.
                </p>
              </div>
              <Link to="/login" className="earth-btn-primary w-full h-[50px] text-base">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center space-y-1.5 mb-6">
                <h1 className="type-page-title text-[#F4F7FF]">
                  Reset password
                </h1>
                <p className="text-[15px] text-[#A9B8D0] leading-relaxed">
                  Enter your registered email address and we&apos;ll send a recovery link.
                </p>
              </div>

              {!isConfigured && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-[#08142A]/75 border border-[#4BADFF]/25 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-[#A9B8D0]">
                  <Info className="h-4 w-4 shrink-0 text-[var(--accent-warm)] mt-0.5" />
                  <span>
                    Supabase Auth is not configured in this environment, so recovery emails cannot
                    be sent.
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
                <div className="relative">
                  <label htmlFor="forgot-email" className="sr-only">
                    Email address
                  </label>
                  <Mail
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#A9B8D0]"
                    strokeWidth={1.9}
                  />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    className="earth-input w-full h-[50px] sm:h-[54px] rounded-xl pl-12 pr-4 text-base"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="earth-btn-primary w-full h-[50px] sm:h-[54px] text-base disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Sending Reset Link...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Send Reset Link</span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] text-center text-[15px] text-[#A9B8D0]">
                Remembered your password?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[#55D6FF] hover:text-[#F4F7FF] transition-colors"
                >
                  Sign in
                </Link>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  )
}
