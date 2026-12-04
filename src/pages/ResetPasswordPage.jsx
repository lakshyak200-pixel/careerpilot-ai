import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import BrandLogo from '../components/common/BrandLogo'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const { updatePassword } = useAuth()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!success) return undefined
    const timer = setTimeout(() => {
      navigate('/login', { replace: true })
    }, 3000)
    return () => clearTimeout(timer)
  }, [success, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('New password must be at least 8 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const { error: updateError } = await updatePassword(password)
      if (updateError) {
        setError(
          updateError.message || 'Could not update password. Your reset link may have expired.'
        )
        return
      }
      setSuccess(true)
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
          aria-label="Set new password for CareerPilot AI"
          className="bg-white border border-[#E8E8E3] rounded-2xl shadow-sm overflow-hidden"
        >
          <div className="bg-[#FFF9E8] border-b border-[#F3E2AE] px-6 py-6 sm:px-8 text-center">
            <Link to="/" className="inline-flex justify-center mb-3">
              <BrandLogo />
            </Link>
            <h1 className="text-2xl font-bold text-[#172033]">Set New Password</h1>
            <p className="text-sm text-[#687386] mt-1">
              Choose a strong password for your account
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {success ? (
              <div className="text-center space-y-5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E8F5EC] border border-[#CBEAD5] text-[#16794C]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-[#172033]">Password Updated</h2>
                  <p className="text-sm text-[#687386]">
                    Your password has been updated. Redirecting you to Sign In...
                  </p>
                </div>
                <Link to="/login" className="cp-btn-primary w-full justify-center">
                  Continue to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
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
                  <label htmlFor="new-password" className="text-sm font-medium text-[#172033] block">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#687386] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="cp-input !pl-10 !pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#687386] hover:text-[#172033]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="confirm-new-password" className="text-sm font-medium text-[#172033] block">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#687386] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="confirm-new-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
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
                      <span>Updating...</span>
                    </>
                  ) : (
                    <>
                      <span>Update Password</span>
                      <ArrowRight className="w-4 h-4" />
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
