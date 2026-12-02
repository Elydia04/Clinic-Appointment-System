import {
  ArrowRight,
  CalendarCheck,
  ClockCountdown,
  Heartbeat,
  ShieldCheck,
  Stethoscope,
  UserCircle,
} from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'

const quickActions = [
  {
    to: '/doctors',
    title: 'Find a doctor',
    description: 'Browse specialists and check available appointment slots.',
    icon: Stethoscope,
    accent: 'bg-clinic-100 text-clinic-700',
  },
  {
    to: '/appointments',
    title: 'Track appointments',
    description: 'See pending, approved, and past visits in one place.',
    icon: CalendarCheck,
    accent: 'bg-sky-100 text-sky-700',
  },
  {
    to: '/profile',
    title: 'Update profile',
    description: 'Keep your contact details accurate for clinic updates.',
    icon: UserCircle,
    accent: 'bg-emerald-100 text-emerald-700',
  },
]

const steps = [
  { title: 'Choose a doctor', detail: 'Pick a specialist that fits your needs.' },
  { title: 'Select a slot', detail: 'Book an available time that works for you.' },
  { title: 'Track status', detail: 'Get updates as staff review your request.' },
]

export default function Home() {
  const user = useAuthStore((s) => s.user)
  const firstName = user?.name?.split(' ')[0] || 'there'

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] border border-clinic-100 bg-[linear-gradient(135deg,#0f766e_0%,#0d9488_55%,#14b8a6_100%)] p-6 text-white shadow-sm sm:p-8 animate-fade-up">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-cyan-200/20 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.3fr_0.9fr] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-clinic-50 ring-1 ring-white/15">
              <Heartbeat size={14} weight="fill" />
              Patient portal
            </p>
            <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Welcome back, {firstName}. Let&apos;s keep your care on track.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-clinic-50 sm:text-base">
              Book appointments, review visit status, and manage your profile from one clean dashboard.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/doctors"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-clinic-800 transition hover:bg-clinic-50"
              >
                Book appointment
                <ArrowRight size={16} weight="bold" />
              </Link>
              <Link
                to="/appointments"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                View appointments
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-clinic-50">
                <ClockCountdown size={18} weight="duotone" />
                <p className="text-sm font-medium">Fast booking</p>
              </div>
              <p className="mt-2 text-sm text-clinic-100">Choose a slot and send a request in minutes.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-clinic-50">
                <ShieldCheck size={18} weight="duotone" />
                <p className="text-sm font-medium">Clear status</p>
              </div>
              <p className="mt-2 text-sm text-clinic-100">Track pending, approved, and completed visits.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm sm:col-span-1">
              <div className="flex items-center gap-2 text-clinic-50">
                <Heartbeat size={18} weight="duotone" />
                <p className="text-sm font-medium">Care focused</p>
              </div>
              <p className="mt-2 text-sm text-clinic-100">A simple, calm space for your clinic needs.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quickActions.map(({ to, title, description, icon: Icon, accent }, i) => (
          <Link
            key={to}
            to={to}
            className={`group rounded-2xl border border-border bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-clinic-200 hover:shadow-lg animate-fade-up stagger-${i + 1}`}
          >
            <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}>
              <Icon size={22} weight="duotone" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-text group-hover:text-clinic-800">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-text-muted">{description}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-clinic-700">
              Open <ArrowRight size={14} weight="bold" />
            </span>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm animate-fade-up stagger-2">
          <p className="text-sm font-semibold text-clinic-700">How it works</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-text">Simple appointment flow</h3>
          <div className="mt-5 space-y-4">
            {steps.map((step, index) => (
              <div key={step.title} className="flex gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-clinic-600 text-sm font-semibold text-white">
                  {index + 1}
                </div>
                <div>
                  <p className="text-sm font-semibold text-text">{step.title}</p>
                  <p className="mt-1 text-sm text-text-muted">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm animate-fade-up stagger-3">
          <p className="text-sm font-semibold text-clinic-700">At a glance</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-text">Your care workspace</h3>
          <div className="mt-5 space-y-3">
            <div className="rounded-xl bg-clinic-50 p-4 ring-1 ring-clinic-100">
              <p className="text-sm font-medium text-clinic-900">Next step</p>
              <p className="mt-1 text-sm text-clinic-800">Browse doctors to request your next appointment.</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-sm font-medium text-text">Need to update details?</p>
              <p className="mt-1 text-sm text-text-muted">Keep your profile current so the clinic can reach you.</p>
              <Link to="/profile" className="mt-3 inline-flex text-sm font-semibold text-clinic-700 hover:text-clinic-800">
                Go to profile
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
