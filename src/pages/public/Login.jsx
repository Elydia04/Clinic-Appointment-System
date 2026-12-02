import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { signIn } from '../../lib/supabase'
import AuthLayout from '../../components/AuthLayout'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import { useAuthStore } from '../../store/useAuthStore'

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
      const { data, error } = await signIn({ email: form.email, password: form.password })
      if (error) throw error

      const rawUser = data.user
      const role = rawUser.user_metadata?.role || 'patient'
      const user = {
        id: rawUser.id,
        email: rawUser.email,
        name: rawUser.user_metadata?.name || rawUser.email?.split('@')[0] || 'User',
        role,
      }

      login({ user, token: data.session?.access_token ?? null })
      navigate(role === 'admin' || role === 'staff' ? '/admin' : '/home', { replace: true })
    } catch (err) {
      let msg = err.message || err.error_description || 'Unable to sign in. Please check your credentials.'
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
