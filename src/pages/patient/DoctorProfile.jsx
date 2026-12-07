import { useEffect } from 'react'
import { ArrowLeft, CalendarBlank, Clock, Stethoscope } from '@phosphor-icons/react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Loader from '../../components/Loader'
import Button from '../../components/Button'
import { useDoctorStore } from '../../store/useDoctorStore'
import { isBookable } from '../../lib/booking'

function DoctorAvatar({ name, avatarUrl }) {
  const initials = name?.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('') || 'DR'
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name} className="h-24 w-24 rounded-3xl object-cover ring-2 ring-border" />
  }
  return (
    <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-clinic-100 text-2xl font-semibold text-clinic-800 ring-2 ring-clinic-200">
      {initials}
    </div>
  )
}

function formatSlot(startsAt, endsAt) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const date = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const from = start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  const to = end.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  return { date, time: `${from} – ${to}` }
}

export default function DoctorProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { selectedDoctor, availability, loading, error, availabilityError, fetchDoctor, fetchAvailability } = useDoctorStore()

  useEffect(() => {
    fetchDoctor(id).catch(() => {})
    fetchAvailability(id).catch(() => {})
  }, [id, fetchDoctor, fetchAvailability])

  const freeSlots = availability.filter((s) => isBookable(s))

  if (loading && !selectedDoctor) {
    return (
      <div className="rounded-2xl border border-border bg-white p-10 shadow-sm">
        <Loader label="Loading doctor profile" />
      </div>
    )
  }

  if (error || !selectedDoctor) {
    return (
      <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
        <p className="text-sm text-text-muted">{error || 'Doctor not found.'}</p>
        <Link to="/doctors" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-clinic-700">
          <ArrowLeft size={14} weight="bold" /> Back to doctors
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <Link to="/doctors" className="inline-flex items-center gap-2 text-sm font-medium text-text-muted transition hover:text-text">
        <ArrowLeft size={15} weight="bold" /> All doctors
      </Link>

      {/* Profile card */}
      <div className="rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <DoctorAvatar name={selectedDoctor.name} avatarUrl={selectedDoctor.avatarUrl} />
          <div className="flex-1">
            <h2 className="text-2xl font-semibold tracking-tight text-text">{selectedDoctor.name}</h2>
            <span className="mt-2 inline-flex rounded-full bg-clinic-50 px-3 py-1 text-sm font-medium text-clinic-700 ring-1 ring-clinic-100">
              {selectedDoctor.specialty}
            </span>
            {selectedDoctor.bio && (
              <p className="mt-4 text-sm leading-7 text-text-muted">{selectedDoctor.bio}</p>
            )}
          </div>
          <Button className="w-full sm:w-auto" onClick={() => navigate(`/book/${selectedDoctor.id}`)}>
            Book appointment
          </Button>
        </div>
      </div>

      {/* Availability */}
      <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-clinic-50 text-clinic-700">
            <CalendarBlank size={20} weight="duotone" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-text">Available slots</h3>
            <p className="text-xs text-text-muted">{freeSlots.length} open {freeSlots.length === 1 ? 'slot' : 'slots'}</p>
          </div>
        </div>

        {availabilityError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm text-red-700">{availabilityError}</p>
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => fetchAvailability(id).catch(() => {})}
            >
              Try again
            </Button>
          </div>
        ) : loading ? (
          <Loader label="Loading availability" />
        ) : freeSlots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center">
            <Stethoscope size={24} weight="duotone" className="mx-auto mb-2 text-text-muted" />
            <p className="text-sm text-text-muted">No available slots right now. Check back later.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {freeSlots.map((slot) => {
              const { date, time } = formatSlot(slot.startsAt, slot.endsAt)
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => navigate(`/book/${selectedDoctor.id}`, { state: { slotId: slot.id } })}
                  className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-4 text-left transition hover:border-clinic-300 hover:bg-clinic-50"
                >
                  <Clock size={18} weight="duotone" className="mt-0.5 shrink-0 text-clinic-600" />
                  <div>
                    <p className="text-sm font-medium text-text">{date}</p>
                    <p className="mt-0.5 text-xs text-text-muted">{time}</p>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
