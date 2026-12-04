import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  Send,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import BrandLogo from '../components/common/BrandLogo'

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
    <div className="min-h-screen bg-[#FAFAF7] flex flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-[460px] mb-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#687386] hover:text-[#172033] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>
      </div>

      <main className="w-full max-w-[460px]">
        <section
          aria-label="Reset password for CareerPilot AI"
          className="bg-white border border-[#E8E8E3] rounded-2xl shadow-sm overflow-hidden"
        >
          <div className="bg-[#FFF9E8] border-b border-[#F3E2AE] px-6 py-6 sm:px-8 text-center">
            <Link to="/" className="inline-flex justify-center mb-3">
              <BrandLogo />
            </Link>
            <h1 className="text-2xl font-bold text-[#172033]">Forgot Password</h1>
            <p className="text-sm text-[#687386] mt-1">
              Enter your email to receive a password reset link
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {submitted ? (
              <div className="text-center space-y-5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E8F5EC] border border-[#CBEAD5] text-[#16794C]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-[#172033]">Check your inbox</h2>
                  <p className="text-sm text-[#687386] leading-relaxed">
                    We sent a password reset link to{' '}
                    <span className="font-semibold text-[#172033]">{email}</span>. Follow the link to set a new password.
                  </p>
                </div>
                <Link to="/login" className="cp-btn-primary w-full justify-center">
                  Return to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {!isConfigured && (
                  <div className="p-3.5 bg-[#EAF2FF] border border-[#D6E4FF] rounded-xl flex items-start gap-2.5 text-xs text-[#172033]">
                    <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <span>
                      Password reset emails require Supabase configuration in <code className="font-mono">.env</code>.
                    </span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="p-3.5 bg-[#FCECEC] border border-[#F5C6C6] rounded-xl flex items-start gap-2.5 text-sm text-[#C83A3A]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="text-sm font-medium text-[#172033] block">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#687386] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="cp-input !pl-10"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="cp-btn-primary w-full justify-center"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Link...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send Reset Link</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
