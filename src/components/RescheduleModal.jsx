import { Clock } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { isBookable } from '../lib/booking'
import { useAppointmentStore } from '../store/useAppointmentStore'
import { useDoctorStore } from '../store/useDoctorStore'
import { toast } from '../store/useToastStore'
import Button from './Button'
import Loader from './Loader'
import Modal from './Modal'

function slotLabel(slot) {
  const start = new Date(slot.startsAt)
  const end = new Date(slot.endsAt)
  return {
    day: start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    time: `${start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} – ${end.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`,
  }
}

// Pick a new slot with the same doctor. The old booking is released and the
// new one goes back to PENDING for staff approval.
export default function RescheduleModal({ appointment, onClose }) {
  const { availability, loading, fetchAvailability } = useDoctorStore()
  const rescheduleAppointment = useAppointmentStore((s) => s.rescheduleAppointment)
  const [slotId, setSlotId] = useState(null)
  const [saving, setSaving] = useState(false)
  const doctorId = appointment?.doctorId

  useEffect(() => {
    if (doctorId) fetchAvailability(doctorId).catch(() => {})
  }, [doctorId, fetchAvailability])

  const options = availability.filter(
    (s) => Number(s.doctorId) === Number(doctorId) && Number(s.id) !== Number(appointment?.slotId) && isBookable(s),
  )

  const close = () => { setSlotId(null); onClose() }

  const onConfirm = async () => {
    if (!slotId) return
    setSaving(true)
    try {
      await rescheduleAppointment(appointment.id, slotId)
      toast.success('Rescheduled. Your new time is awaiting staff approval.')
      close()
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to reschedule.'
      toast.error(msg)
      if (err.response?.status === 409) {
        setSlotId(null)
        fetchAvailability(doctorId).catch(() => {})
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={!!appointment}
      onClose={close}
      title="Reschedule appointment"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Keep current time</Button>
          <Button loading={saving} disabled={!slotId} onClick={onConfirm}>Move to this time</Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-6 text-text-muted">
          Choose a new time with <span className="font-medium text-text">{appointment?.doctorName}</span>.
          Your current slot will be released and the new time needs staff approval again.
        </p>
        {loading && options.length === 0 ? (
          <Loader label="Loading times" />
        ) : options.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface-muted p-5 text-center text-sm text-text-muted">
            No other open times with this doctor right now.
          </p>
        ) : (
          <div className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2" role="radiogroup" aria-label="Available times">
            {options.map((slot) => {
              const selected = Number(slot.id) === Number(slotId)
              const { day, time } = slotLabel(slot)
              return (
                <button
                  key={slot.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSlotId(slot.id)}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                    selected ? 'border-clinic-400 bg-clinic-50 ring-2 ring-clinic-200' : 'border-border bg-surface-muted hover:border-clinic-300 hover:bg-clinic-50'
                  }`}
                >
                  <Clock size={18} weight="duotone" className={`mt-0.5 shrink-0 ${selected ? 'text-clinic-600' : 'text-text-muted'}`} aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-medium text-text">{day}</span>
                    <span className="mt-0.5 block text-xs text-text-muted">{time}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </Modal>
  )
}
