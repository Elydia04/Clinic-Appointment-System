import { memo, useEffect, useMemo, useState } from 'react'
import { ArrowsClockwise, CalendarBlank, Stethoscope, Calendar } from '@phosphor-icons/react'
import { format, parseISO } from 'date-fns'
import Button from '../../components/Button'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
import CalendarView from '../../components/CalendarView'
import RescheduleModal from '../../components/RescheduleModal'
import { displayStatus } from '../../lib/appointmentStatus'
import { toast } from '../../store/useToastStore'
import { useAppointmentStore } from '../../store/useAppointmentStore'

function formatDate(dt) {
  if (!dt) return '—'
  return new Date(dt).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
}
function formatTime(dt) {
  if (!dt) return ''
  return new Date(dt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

const CANCELLABLE = ['PENDING', 'APPROVED']

function isCancellable(appt) {
  if (!CANCELLABLE.includes(appt.status)) return false
  if (appt.startsAt && new Date(appt.startsAt) < new Date()) return false
  return true
}

function AppointmentCardBase({ appt, index, onCancel, onReschedule }) {
  return (
    <div
      className={`rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-${(index % 4) + 1}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-clinic-50 text-clinic-700">
            <Stethoscope size={20} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-text">{appt.doctorName || 'Doctor'}</h3>
            {appt.doctorSpecialty && (
              <p className="text-xs text-text-muted">{appt.doctorSpecialty}</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <StatusBadge status={displayStatus(appt)} />
              {appt.rescheduledFrom && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
                  <ArrowsClockwise size={12} weight="bold" aria-hidden="true" /> Rescheduled
                </span>
              )}
              {appt.startsAt && (
                <span className="text-xs text-text-muted">
                  {formatDate(appt.startsAt)} · {formatTime(appt.startsAt)}
                  {appt.endsAt ? ` – ${formatTime(appt.endsAt)}` : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {isCancellable(appt) && (
          <div className="flex shrink-0 gap-2">
            {appt.doctorId && (
              <Button variant="secondary" onClick={() => onReschedule(appt)}>
                <ArrowsClockwise size={15} weight="bold" aria-hidden="true" /> Reschedule
              </Button>
            )}
            <Button variant="secondary" onClick={() => onCancel(appt)}>
              Cancel
            </Button>
          </div>
        )}
      </div>

      {appt.reason && (
        <div className="mt-4 rounded-xl bg-surface-muted px-4 py-3">
          <p className="text-xs font-semibold text-text-muted">Reason</p>
          <p className="mt-1 text-sm text-text">{appt.reason}</p>
        </div>
      )}

      {appt.status === 'REJECTED' && appt.rejectionReason && (
        <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3">
          <p className="text-xs font-semibold text-red-700">Rejection reason</p>
          <p className="mt-1 text-sm text-red-800">{appt.rejectionReason}</p>
        </div>
      )}

      {appt.status === 'CANCELLED' && !isCancellable(appt) && appt.startsAt && new Date(appt.startsAt) < new Date() && (
        <p className="mt-3 text-xs text-text-muted">This appointment is in the past and cannot be changed.</p>
      )}
    </div>
  )
}

const AppointmentCard = memo(AppointmentCardBase)

function EmptyState({ message, description }) {
  return (
    <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-clinic-50 text-clinic-700">
        <CalendarBlank size={24} weight="duotone" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-text">{message}</p>
      <p className="mt-1 text-sm text-text-muted">{description}</p>
    </div>
  )
}

export default function MyAppointments() {
  const { myAppointments, loading, error, fetchMyAppointments, cancelAppointment } = useAppointmentStore()
  const [cancelTarget, setCancelTarget] = useState(null)
  const [rescheduleTarget, setRescheduleTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [viewMode, setViewMode] = useState('list')
  const [selectedDate, setSelectedDate] = useState(null)

  useEffect(() => { fetchMyAppointments().catch(() => {}) }, [fetchMyAppointments])

  const onCancel = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      await cancelAppointment(cancelTarget.id)
      toast.success('Appointment cancelled.')
      setCancelTarget(null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to cancel appointment.')
    } finally {
      setCancelling(false)
    }
  }

  const visibleAppointments = useMemo(() => {
    if (!selectedDate) return myAppointments
    const target = format(selectedDate, 'yyyy-MM-dd')
    return myAppointments.filter(
      (appt) => appt.startsAt && format(parseISO(appt.startsAt), 'yyyy-MM-dd') === target,
    )
  }, [myAppointments, selectedDate])

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-clinic-700">Patient portal</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">My appointments</h2>
          <p className="mt-1 text-sm text-text-muted">Track all your upcoming and past clinic visits.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${viewMode === 'list' ? 'bg-clinic-600 text-white' : 'text-text-muted hover:bg-slate-100'}`}
            aria-pressed={viewMode === 'list'}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${viewMode === 'calendar' ? 'bg-clinic-600 text-white' : 'text-text-muted hover:bg-slate-100'}`}
            aria-pressed={viewMode === 'calendar'}
          >
            <Calendar size={16} weight="bold" aria-hidden="true" /> Calendar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}{' '}
          <button type="button" onClick={() => fetchMyAppointments()} className="underline">Retry</button>
        </div>
      )}

      {loading && myAppointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 shadow-sm" aria-live="polite">
          <Loader label="Loading appointments" />
        </div>
      ) : viewMode === 'calendar' ? (
        <CalendarView
          appointments={myAppointments}
          onDateSelect={(date) => {
            setSelectedDate(date)
            setViewMode('list')
          }}
          selectedDate={selectedDate}
        />
      ) : myAppointments.length === 0 ? (
        <EmptyState message="No appointments yet" description="Browse doctors and book your first appointment." />
      ) : selectedDate ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-clinic-50 px-4 py-3 ring-1 ring-clinic-100">
            <Calendar size={18} weight="duotone" className="text-clinic-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-clinic-900">
                Showing appointments for {format(selectedDate, 'EEEE, MMMM d, yyyy')}
              </p>
              <p className="text-xs text-clinic-700">{visibleAppointments.length} appointment{visibleAppointments.length !== 1 ? 's' : ''}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="ml-auto text-sm font-medium text-clinic-700 hover:text-clinic-800"
            >
              Clear filter
            </button>
          </div>
          {visibleAppointments.length === 0 ? (
            <EmptyState message="No appointments on this date" description="Select another date or book a new appointment." />
          ) : (
            <div className="space-y-4" role="list" aria-label="Appointments">
              {visibleAppointments.map((appt, i) => (
                <AppointmentCard key={appt.id} appt={appt} index={i} onCancel={setCancelTarget} onReschedule={setRescheduleTarget} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4" role="list" aria-label="Appointments">
          {myAppointments.map((appt, i) => (
            <AppointmentCard key={appt.id} appt={appt} index={i} onCancel={setCancelTarget} onReschedule={setRescheduleTarget} />
          ))}
        </div>
      )}

      <RescheduleModal appointment={rescheduleTarget} onClose={() => setRescheduleTarget(null)} />

      <Modal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel appointment"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>Keep it</Button>
            <Button variant="danger" loading={cancelling} onClick={onCancel}>Cancel appointment</Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-text-muted">
          Are you sure you want to cancel your appointment with{' '}
          <span className="font-medium text-text">{cancelTarget?.doctorName}</span>?
          This will release the slot.
        </p>
      </Modal>
    </div>
  )
}