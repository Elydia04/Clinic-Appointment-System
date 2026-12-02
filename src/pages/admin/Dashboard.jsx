import {
  ArrowRight,
  CalendarCheck,
  ClipboardText,
  ClockCountdown,
  Stethoscope,
  WarningCircle,
} from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAppointmentStore } from '../../store/useAppointmentStore'

const actions = [
  {
    to: '/admin/requests',
    title: 'Appointment requests',
    description: 'Review pending bookings, approve visits, or reject with a reason.',
    icon: ClipboardText,
    stat: 'Review queue',
    color: 'bg-amber-100 text-amber-700',
  },
  {
    to: '/admin/doctors',
    title: 'Manage doctors',
    description: 'Keep the clinic roster accurate with up-to-date doctor profiles.',
    icon: Stethoscope,
    stat: 'Clinic roster',
    color: 'bg-clinic-100 text-clinic-700',
  },
  {
    to: '/admin/schedule',
    title: 'Manage availability',
    description: 'Control time slots so patients can book only when doctors are free.',
    icon: CalendarCheck,
    stat: 'Time slots',
    color: 'bg-sky-100 text-sky-700',
  },
]

export default function Dashboard() {
  const { pendingRequests, fetchPendingRequests } = useAppointmentStore()

  useEffect(() => { fetchPendingRequests().catch(() => {}) }, [fetchPendingRequests])

  const pendingCount = pendingRequests.length

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8 animate-fade-up">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(20,184,166,0.12),_transparent_35%),radial-gradient(circle_at_bottom_left,_rgba(14,165,233,0.08),_transparent_30%)]" />
        <div className="relative grid gap-6 lg:grid-cols-[1.4fr_0.9fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold text-clinic-700">Admin portal</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-text sm:text-4xl">
              Clinic operations, at a glance
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-text-muted sm:text-base">
              Manage doctors, availability, and appointment requests from a single workspace designed for quick daily decisions.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Pending</p>
              <p className="mt-2 text-3xl font-bold text-amber-700">{pendingCount}</p>
              <p className="mt-1 text-xs text-amber-600">appointment {pendingCount === 1 ? 'request' : 'requests'} waiting</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">System</p>
              <p className="mt-2 text-sm font-medium text-text">Supabase connected</p>
              <p className="mt-1 text-xs text-text-muted">Live data mode</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {actions.map(({ to, title, description, icon: Icon, stat, color }, i) => (
          <Link
            key={to}
            to={to}
            className={`group rounded-2xl border border-border bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-clinic-200 hover:shadow-lg animate-fade-up stagger-${i + 1}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
                <Icon size={22} weight="duotone" />
              </div>
              {to === '/admin/requests' && pendingCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                  {pendingCount} pending
                </span>
              )}
              {to !== '/admin/requests' && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  {stat}
                </span>
              )}
            </div>
            <h3 className="mt-4 text-base font-semibold text-text group-hover:text-clinic-800">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-text-muted">{description}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-clinic-700">
              Open <ArrowRight size={14} weight="bold" />
            </span>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <ClockCountdown size={20} weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text">Pending approvals</p>
              <p className="text-xs text-text-muted">{pendingCount} request{pendingCount !== 1 ? 's' : ''} waiting</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-text-muted">
            Review new bookings quickly to keep the schedule moving and patients informed.
          </p>
          <Link to="/admin/requests" className="mt-4 inline-flex text-sm font-semibold text-clinic-700 hover:text-clinic-800">
            Go to requests
          </Link>
        </div>

        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-clinic-100 text-clinic-700">
              <Stethoscope size={20} weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text">Doctor roster</p>
              <p className="text-xs text-text-muted">Profiles and specialties</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-text-muted">
            Keep doctor information current so patients can choose the right provider.
          </p>
          <Link to="/admin/doctors" className="mt-4 inline-flex text-sm font-semibold text-clinic-700 hover:text-clinic-800">
            Manage doctors
          </Link>
        </div>

        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <WarningCircle size={20} weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text">Scheduling rules</p>
              <p className="text-xs text-text-muted">Availability and conflicts</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-text-muted">
            Set clear availability and avoid double-booking by keeping slots up to date.
          </p>
          <Link to="/admin/schedule" className="mt-4 inline-flex text-sm font-semibold text-clinic-700 hover:text-clinic-800">
            Manage schedule
          </Link>
        </div>
      </section>
    </div>
  )
}
