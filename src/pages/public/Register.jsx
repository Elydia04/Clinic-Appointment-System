import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { isMockEnabled } from '../../api/mock'
import { isSupabaseConfigured, signUp, signOut } from '../../lib/supabase'
import AuthLayout from '../../components/AuthLayout'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import { toast } from '../../store/useToastStore'
import { useAuthStore } from '../../store/useAuthStore'

const mockEnabled = isMockEnabled()
const useSupabase = isSupabaseConfigured()

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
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
    if (!form.name.trim()) next.name = 'Name is required.'
    if (!form.email.trim()) next.email = 'Email is required.'
    else if (!/\S+@\S+\.\S+/.test(form.email)) next.email = 'Enter a valid email address.'
    if (!form.password) next.password = 'Password is required.'
    else if (form.password.length < 8)
      next.password = 'Password must be at least 8 characters.'
    return next
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setServerError('')
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)

    setLoading(true)
    try {
      if (useSupabase) {
        useAuthStore.getState().suppressNextAuthChange()
        const { error } = await signUp({
          email: form.email,
          password: form.password,
          name: form.name,
          role: 'patient',
        })
        if (error) throw error
        // Sign out so user must manually log in (not auto-login after signup)
        await signOut()
        toast.success('Account created! Please sign in.')
        navigate('/login', { replace: true, state: { registered: true } })
      } else {
        await api.post('/auth/register', form)
        navigate('/login', { replace: true, state: { registered: true } })
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        err.error_description ||
        'Unable to create account. Please try again.'
      setServerError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      description="Register as a patient to book and manage clinic appointments."
      footer={
        <p className="text-center text-sm text-text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-clinic-700 transition hover:text-clinic-800">
            Sign in
          </Link>
        </p>
      }
    >
      {mockEnabled && (
        <div className="mb-5 rounded-2xl border border-clinic-200 bg-clinic-50/80 px-4 py-3 text-xs text-clinic-800">
          Accounts you create are saved locally in this browser for testing.
        </div>
      )}

      <form className="space-y-5" onSubmit={onSubmit} noValidate>
        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {serverError}
          </div>
        )}

        <FormField label="Full name" id="name" error={errors.name}>
          <input
            id="name"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={onChange}
            className="w-full rounded-xl border border-border bg-white px-4 py-3 text-sm text-text outline-none transition placeholder:text-slate-400 focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
            placeholder="Jane Doe"
          />
        </FormField>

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
              autoComplete="new-password"
              value={form.password}
              onChange={onChange}
              className="w-full rounded-xl border border-border bg-white px-4 py-3 pr-16 text-sm text-text outline-none transition placeholder:text-slate-400 focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
              placeholder="At least 8 characters"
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
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}