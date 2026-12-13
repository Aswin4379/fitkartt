import { useRef, useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ShieldCheck, Eye, EyeOff, Lock, CheckCircle2 } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import { authApi } from '../services/api.js'
import { useUser } from '../context/UserContext.jsx'

export default function OtpVerify() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signup } = useUser()

  const rawEmail = location.state?.email || ''
  const email = rawEmail.trim().toLowerCase()
  const name = location.state?.name || ''
  const phone = location.state?.phone || ''
  const password = location.state?.password || ''
  const next = location.state?.next || '/home'
  const intent = location.state?.intent || 'signup'

  const [digits, setDigits] = useState(['', '', '', ''])
  const [timer, setTimer] = useState(30)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [resetToken, setResetToken] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const refs = useRef([])

  useEffect(() => {
    if (email && !resetToken) {
      refs.current[0]?.focus()
    }
  }, [email, resetToken])

  useEffect(() => {
    if (timer <= 0) return
    const t = setInterval(() => setTimer((s) => s - 1), 1000)
    return () => clearInterval(t)
  }, [timer])

  const handleChange = (i, val) => {
    const clean = val.replace(/\D/g, '')
    if (clean.length > 1) {
      const split = clean.slice(0, 4).split('')
      const nextDigits = ['', '', '', '']
      split.forEach((ch, idx) => { nextDigits[idx] = ch })
      setDigits(nextDigits)
      setError('')
      refs.current[Math.min(3, split.length - 1)]?.focus()
      return
    }
    const copy = [...digits]
    copy[i] = clean
    setDigits(copy)
    setError('')
    if (clean && i < 3) refs.current[i + 1]?.focus()
  }

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      refs.current[i - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && i > 0) {
      refs.current[i - 1]?.focus()
    } else if (e.key === 'ArrowRight' && i < 3) {
      refs.current[i + 1]?.focus()
    }
  }

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4)
    if (!pasted) return
    e.preventDefault()
    const nextDigits = ['', '', '', '']
    pasted.split('').forEach((ch, idx) => { nextDigits[idx] = ch })
    setDigits(nextDigits)
    setError('')
    refs.current[Math.min(3, pasted.length - 1)]?.focus()
  }

  const verify = async (e) => {
    e.preventDefault()
    if (loading || !email) return
    const otpCode = digits.join('')
    if (otpCode.length !== 4) {
      setError('Please enter all 4 digits.')
      return
    }

    setError('')
    setInfoMsg('')
    setLoading(true)

    try {
      const verifyRes = await authApi.verifyOtp({ email, otp: otpCode })
      if (!verifyRes.success) {
        setError(verifyRes.message || 'Invalid OTP.')
        setLoading(false)
        return
      }

      if (intent === 'reset') {
        setResetToken(verifyRes.resetToken)
        setLoading(false)
        return
      }

      const signupRes = await signup({ name, email, password, phone })
      if (signupRes.success) {
        navigate(next, { replace: true })
      } else {
        setError(signupRes.message || 'Failed to complete registration.')
        setLoading(false)
      }
    } catch (err) {
      setError(err.message || 'An error occurred during verification.')
      setLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (loading) return
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await authApi.resetPassword({ email, password: newPassword, resetToken })
      if (res.success || res.token) {
        navigate('/login', {
          replace: true,
          state: {
            email,
            successMessage: 'Password reset successful! Please sign in with your new password.'
          }
        })
      } else {
        setError(res.message || 'Failed to reset password.')
      }
    } catch (err) {
      setError(err.message || 'Failed to reset password.')
    } finally {
      setLoading(false)
    }
  }

  const resendCode = async () => {
    if (resending || !email) return
    setError('')
    setInfoMsg('')
    setResending(true)
    try {
      const res = await authApi.sendOtp({ email, intent })
      if (res.success) {
        setDigits(['', '', '', ''])
        setTimer(30)
        setInfoMsg(`A new 4-digit code has been sent to ${email}.`)
        refs.current[0]?.focus()
      } else {
        setError(res.message || 'Failed to resend code.')
      }
    } catch (err) {
      setError(err.message || 'Failed to resend code.')
    } finally {
      setResending(false)
    }
  }

  if (!email) {
    return (
      <div className="min-h-screen bg-fit-bg">
        <PageHeader title="Verify your identity" />
        <div className="page-pad py-12 max-w-md mx-auto text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-fit-primary/15 border border-fit-primary/40 flex items-center justify-center mx-auto">
            <ShieldCheck size={24} className="text-fit-primary" />
          </div>
          <h1 className="text-xl font-bold text-fit-text">Verification session expired</h1>
          <p className="text-fit-muted text-xs">
            Please start again from Forgot Password or Sign Up to receive a fresh OTP code.
          </p>
          <div className="flex gap-3 justify-center pt-2">
            <Link to="/forgot-password" className="btn-primary text-xs px-5 py-2.5">
              Forgot Password
            </Link>
            <Link to="/login" className="btn-secondary text-xs px-5 py-2.5">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-fit-bg">
      <PageHeader title="Verify your identity" />
      <div className="page-pad py-8 max-w-md mx-auto">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="w-14 h-14 rounded-2xl bg-fit-primary/15 border border-fit-primary/40 flex items-center justify-center mb-6">
            <ShieldCheck size={24} className="text-fit-primary" />
          </div>
          <h1 className="text-xl font-bold text-fit-text mb-1">
            {resetToken ? 'Set a new password' : 'Enter verification code'}
          </h1>
          <p className="text-fit-muted text-sm mb-2">
            {resetToken ? `Create a strong password for ${email}` : `We sent a 4-digit code to ${email}`}
          </p>
          {!resetToken && (
            <p className="text-fit-muted text-[11px] mb-6">
              Can&apos;t find it? Check your Spam / Promotions folder as well.
            </p>
          )}

          {!resetToken ? (
            <form onSubmit={verify}>
              <div className="flex gap-3 mb-4" onPaste={handlePaste}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => (refs.current[i] = el)}
                    value={d}
                    onChange={(e) => handleChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    maxLength={1}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="w-14 h-14 text-center text-xl font-bold input-field"
                  />
                ))}
              </div>

              {infoMsg && (
                <p className="text-emerald-500 dark:text-emerald-400 text-xs font-semibold text-center mb-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl py-2 px-3">
                  {infoMsg}
                </p>
              )}

              {error && (
                <p className="text-red-400 text-xs font-semibold text-center mb-4 bg-red-500/10 border border-red-500/20 rounded-xl py-2 px-3">
                  {error}
                </p>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full mb-4">
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>

              <p className="text-center text-sm text-fit-muted">
                {timer > 0 ? (
                  <>Resend code in {timer}s</>
                ) : (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={resendCode}
                    className="text-fit-primary font-medium hover:underline disabled:opacity-50"
                  >
                    {resending ? 'Sending...' : 'Resend code'}
                  </button>
                )}
              </p>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4 mt-4">
              <div className="flex items-center gap-2 text-emerald-500 dark:text-emerald-400 text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
                <CheckCircle2 size={15} className="shrink-0" />
                <span>OTP verified! Enter your new password below.</span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-fit-muted uppercase block mb-1">New Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fit-muted pointer-events-none" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Minimum 6 characters"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value)
                      if (error) setError('')
                    }}
                    className="input-field w-full text-xs pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-fit-muted hover:text-fit-primary"
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-fit-muted uppercase block mb-1">Confirm New Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fit-muted pointer-events-none" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value)
                      if (error) setError('')
                    }}
                    className="input-field w-full text-xs pl-10"
                    required
                  />
                </div>
              </div>

              {error && (
                <p className="text-red-400 text-xs font-semibold text-center bg-red-500/10 border border-red-500/20 rounded-xl py-2 px-3">
                  {error}
                </p>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  )
}
