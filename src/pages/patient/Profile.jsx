import { useEffect, useState } from 'react'
import { UserCircle } from '@phosphor-icons/react'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import api from '../../api/client'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import { toast } from '../../store/useToastStore'
import { useAuthStore } from '../../store/useAuthStore'

const useSupabase = isSupabaseConfigured()

export default function Profile() {
  const { user, login, token } = useAuthStore()
  const [form, setForm] = useState({ name: '', email: '', phone: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        if (useSupabase) {
          const { data, error } = await supabase
            .from('profiles')
            .select('name, email, phone')
            .eq('id', user.id)
            .single()
          if (error) throw error
          setForm({ name: data.name || '', email: data.email || '', phone: data.phone || '' })
        } else {
          const { data } = await api.get('/users/me')
          setForm({ name: data.name || '', email: data.email || '', phone: data.phone || '' })
        }
      } catch {
        setForm({ name: user?.name || '', email: user?.email || '', phone: '' })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user])

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))
    setErrors((p) => ({ ...p, [e.target.name]: '' }))
  }

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Name is required.'
    if (!form.email.trim()) next.email = 'Email is required.'
    else if (!/\S+@\S+\.\S+/.test(form.email)) next.email = 'Enter a valid email address.'
    return next
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)
    setSaving(true)
    try {
      if (useSupabase) {
        const { error } = await supabase
          .from('profiles')
          .update({ name: form.name, email: form.email, phone: form.phone })
          .eq('id', user.id)
        if (error) throw error
        // Keep Supabase Auth metadata in sync so the name survives a reload
        // (the signed-in user is rebuilt from metadata on session restore).
        const { error: authError } = await supabase.auth.updateUser({
          data: { name: form.name },
        })
        if (authError) throw authError
      } else {
        await api.put('/users/me', form)
      }
      login({ user: { ...user, name: form.name, email: form.email }, token })
      toast.success('Profile updated.')
    } catch (err) {
      toast.error(err.message || err.response?.data?.message || 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  const initials = form.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'U'

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <p className="text-sm font-semibold text-clinic-700">Patient portal</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">My profile</h2>
        <p className="mt-1 text-sm text-text-muted">Keep your contact details accurate for clinic updates.</p>
      </div>

      <div className="rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
        {/* Avatar row */}
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-clinic-100 text-xl font-semibold text-clinic-800 ring-2 ring-clinic-200">
            {initials}
          </div>
          <div>
            <p className="text-base font-semibold text-text">{form.name || 'Your name'}</p>
            <p className="text-sm capitalize text-text-muted">{user?.role || 'patient'}</p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <form className="space-y-5" onSubmit={onSubmit} noValidate>
            <FormField label="Full name" id="name" error={errors.name}>
              <input
                id="name"
                name="name"
                value={form.name}
                onChange={onChange}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
                placeholder="Jane Doe"
              />
            </FormField>

            <FormField label="Email" id="email" error={errors.email}>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={onChange}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
                placeholder="you@example.com"
              />
            </FormField>

            <FormField label="Phone (optional)" id="phone">
              <input
                id="phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={onChange}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
                placeholder="+1 555 000 0000"
              />
            </FormField>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>Save changes</Button>
            </div>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <UserCircle size={20} weight="duotone" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text">Account role</p>
            <p className="text-xs capitalize text-text-muted">{user?.role}</p>
          </div>
        </div>
        <p className="mt-3 text-sm leading-6 text-text-muted">
          Your role is assigned by the clinic and cannot be changed here.
        </p>
      </div>
    </div>
  )
}
