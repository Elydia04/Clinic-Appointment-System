import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api, { useMock } from '../../api/client'
import { isMockEnabled, mockRequest } from '../../api/mock'
import { isSupabaseConfigured, signIn } from '../../lib/supabase'
import AuthLayout from '../../components/AuthLayout'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import { useAuthStore } from '../../store/useAuthStore'

const mockEnabled = isMockEnabled()
const useSupabase = isSupabaseConfigured()
// In local dev you may have Supabase configured AND want mock test accounts.
// Show the hint whenever mock accounts are available (mock-only mode, or Supabase + mock fallback).
const showMockHint = mockEnabled || (useSupabase && import.meta.env.DEV)

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((s) => s.login)
  const registered = location.state?.registered
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
  }

  const validate = () => {
    const next = {}
    if (!form.email.trim()) next.email = 'Email is required.'
    if (!form.password) next.password = 'Password is required.'
    return next
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setServerError('')
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)

    setLoading(true)
    try {
      let user, token, role

      if (useSupabase) {
        const { data, error } = await signIn({ email: form.email, password: form.password })

        // If Supabase says the credentials are wrong AND mock is available in dev,
        // try the mock accounts as a fallback (lets you use both simultaneously).
        const isAuthError = error && (
          error.message?.toLowerCase().includes('invalid login') ||
          error.message?.toLowerCase().includes('invalid credentials') ||
          error.message?.toLowerCase().includes('email not confirmed') ||
          error.status === 400
        )

        if (isAuthError && import.meta.env.DEV) {
          try {
            const { data: mockData } = await mockRequest({ method: 'post', url: '/auth/login', data: form })
            user = mockData.user
            token = mockData.token
            role = mockData.user?.role
          } catch {
            // Mock also failed — surface the original Supabase error
            throw error
          }
        } else if (error) {
          throw error
        } else {
          const rawUser = data.user
          token = rawUser.id
          role = rawUser.user_metadata?.role || 'patient'
          user = {
            id: rawUser.id,
            email: rawUser.email,
            name: rawUser.user_metadata?.name || rawUser.email?.split('@')[0] || 'User',
            role,
          }
        }
      } else {
        const { data } = await api.post('/auth/login', form)
        user = data.user
        token = data.token
        role = data.user?.role
      }

      login({ user, token })
      navigate(role === 'admin' || role === 'staff' ? '/admin' : '/home', { replace: true })
    } catch (err) {
      let msg =
        err.response?.data?.message ||
        err.message ||
        err.error_description ||
        'Unable to sign in. Please check your credentials.'
      if (msg.includes('Email not confirmed') || msg.includes('email_not_confirmed')) {
        msg = 'Please confirm your email first. Check your inbox for the confirmation link.'
      }
      setServerError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your account"
      description="Access your appointments, schedule, and clinic workspace."
      footer={
        <p className="text-center text-sm text-text-muted">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-clinic-700 transition hover:text-clinic-800">
            Create one
          </Link>
        </p>
      }
    >
      {showMockHint && (
        <div className="mb-5 rounded-2xl border border-clinic-200 bg-clinic-50/80 px-4 py-3 text-xs text-clinic-900">
          <p className="font-semibold text-clinic-800">Test accounts (local dev)</p>
          <div className="mt-2 space-y-1 font-mono text-[11px] text-clinic-800">
            <p>patient@clinic.test / ClinicTest!2026</p>
            <p>admin@clinic.test / ClinicTest!2026</p>
            <p>staff@clinic.test / ClinicTest!2026</p>
          </div>
        </div>
      )}

      <form className="space-y-5" onSubmit={onSubmit} noValidate>
        {registered && !serverError && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            Account created. You can sign in now.
          </div>
        )}
        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {serverError}
          </div>
        )}

        <FormField label="Email" id="email" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={onChange}
            className="w-full rounded-xl border border-border bg-white px-4 py-3 text-sm text-text outline-none transition placeholder:text-slate-400 focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
            placeholder="you@example.com"
          />
        </FormField>

        <FormField label="Password" id="password" error={errors.password}>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={onChange}
              className="w-full rounded-xl border border-border bg-white px-4 py-3 pr-16 text-sm text-text outline-none transition placeholder:text-slate-400 focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-3 text-xs font-semibold text-text-muted transition hover:bg-slate-100 hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-clinic-500"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </FormField>

        <Button type="submit" className="w-full rounded-xl py-3" loading={loading}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}