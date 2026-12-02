import { useEffect, useState } from 'react'
import { CalendarBlank, Stethoscope } from '@phosphor-icons/react'
import Button from '../../components/Button'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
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

export default function MyAppointments() {
  const { myAppointments, loading, error, fetchMyAppointments, cancelAppointment } = useAppointmentStore()
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)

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

  const isCancellable = (appt) => {
    if (!CANCELLABLE.includes(appt.status)) return false
    if (appt.startsAt && new Date(appt.startsAt) < new Date()) return false
    return true
  }

  // Treat approved past appointments as COMPLETED for display purposes
  const displayStatus = (appt) => {
    if (appt.status === 'APPROVED' && appt.startsAt && new Date(appt.startsAt) < new Date()) return 'COMPLETED'
    return appt.status
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <p className="text-sm font-semibold text-clinic-700">Patient portal</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">My appointments</h2>
        <p className="mt-1 text-sm text-text-muted">Track all your upcoming and past clinic visits.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={() => fetchMyAppointments()} className="underline">Retry</button>
        </div>
      )}

      {loading && myAppointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading appointments" /></div>
      ) : myAppointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-clinic-50 text-clinic-700">
            <CalendarBlank size={24} weight="duotone" />
          </div>
          <p className="text-sm font-medium text-text">No appointments yet</p>
          <p className="mt-1 text-sm text-text-muted">Browse doctors and book your first appointment.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {myAppointments.map((appt, i) => (
            <div
              key={appt.id}
              className={`rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-${(i % 4) + 1}`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-clinic-50 text-clinic-700">
                    <Stethoscope size={20} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-text">{appt.doctorName || 'Doctor'}</h3>
                    {appt.doctorSpecialty && (
                      <p className="text-xs text-text-muted">{appt.doctorSpecialty}</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <StatusBadge status={displayStatus(appt)} />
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
                  <Button variant="secondary" className="shrink-0" onClick={() => setCancelTarget(appt)}>
                    Cancel
                  </Button>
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
          ))}
        </div>
      )}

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
