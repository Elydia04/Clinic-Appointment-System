import { useEffect, useState } from 'react'
import { CalendarBlank, Check, X } from '@phosphor-icons/react'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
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

export default function Requests() {
  const { adminAppointments, pendingRequests, loading, error, fetchPendingRequests, approveAppointment, rejectAppointment } = useAppointmentStore()
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')
  const [actionId, setActionId] = useState(null)
  const [filter, setFilter] = useState('PENDING')

  useEffect(() => { fetchPendingRequests().catch(() => {}) }, [fetchPendingRequests])

  const onApprove = async (appt) => {
    setActionId(appt.id)
    try {
      await approveAppointment(appt.id)
      toast.success(`Approved appointment for ${appt.patientName}.`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to approve.')
    } finally {
      setActionId(null)
    }
  }

  const onRejectOpen = (appt) => {
    setRejectTarget(appt)
    setRejectReason('')
    setRejectError('')
  }

  const onRejectConfirm = async () => {
    if (!rejectReason.trim()) return setRejectError('Rejection reason is required.')
    setActionId(rejectTarget.id)
    try {
      await rejectAppointment(rejectTarget.id, rejectReason)
      toast.success(`Rejected appointment for ${rejectTarget.patientName}.`)
      setRejectTarget(null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to reject.')
    } finally {
      setActionId(null)
    }
  }

  const allAppts = adminAppointments.length > 0 ? adminAppointments : pendingRequests
  const displayed = filter === 'ALL' ? allAppts : allAppts.filter((a) => displayStatus(a) === filter)

  const tabs = ['PENDING', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'ALL']

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-clinic-700">Admin</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">Appointment requests</h2>
          <p className="mt-1 text-sm text-text-muted">Review pending bookings and approve or reject with a reason.</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
          {pendingRequests.length} pending
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              filter === t
                ? 'bg-clinic-600 text-white'
                : 'bg-white text-text-muted ring-1 ring-border hover:text-text'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={() => fetchPendingRequests()} className="underline">Retry</button>
        </div>
      )}

      {loading && allAppts.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading requests" /></div>
      ) : displayed.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <CalendarBlank size={24} weight="duotone" />
          </div>
          <p className="text-sm font-medium text-text">No {filter === 'ALL' ? '' : filter.toLowerCase()} requests</p>
          <p className="mt-1 text-sm text-text-muted">Nothing to show for this filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((appt, i) => (
            <div
              key={appt.id}
              className={`rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-${(i % 4) + 1}`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-text">{appt.patientName || 'Patient'}</p>
                    <StatusBadge status={displayStatus(appt)} />
                  </div>
                  <p className="break-words text-sm text-text-muted">{appt.patientEmail}</p>
                  <p className="text-sm text-text-muted">
                    <span className="font-medium text-text">{appt.doctorName}</span>
                    {appt.doctorSpecialty ? ` · ${appt.doctorSpecialty}` : ''}
                  </p>
                  {appt.startsAt && (
                    <p className="text-sm text-text-muted">
                      {formatDate(appt.startsAt)} · {formatTime(appt.startsAt)}
                      {appt.endsAt ? ` – ${formatTime(appt.endsAt)}` : ''}
                    </p>
                  )}
                </div>

                {displayStatus(appt) === 'PENDING' && (
                  <div className="flex shrink-0 gap-2">
                    <Button
                      variant="secondary"
                      className="text-red-600 hover:border-red-200 hover:bg-red-50"
                      loading={actionId === appt.id}
                      onClick={() => onRejectOpen(appt)}
                    >
                      <X size={15} weight="bold" /> Reject
                    </Button>
                    <Button
                      loading={actionId === appt.id}
                      onClick={() => onApprove(appt)}
                    >
                      <Check size={15} weight="bold" /> Approve
                    </Button>
                  </div>
                )}
              </div>

              {appt.reason && (
                <div className="mt-4 rounded-xl bg-surface-muted px-4 py-3">
                  <p className="text-xs font-semibold text-text-muted">Reason for visit</p>
                  <p className="mt-1 text-sm text-text">{appt.reason}</p>
                </div>
              )}

              {appt.status === 'REJECTED' && appt.rejectionReason && (
                <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3">
                  <p className="text-xs font-semibold text-red-700">Rejection reason</p>
                  <p className="mt-1 text-sm text-red-800">{appt.rejectionReason}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reject modal */}
      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject appointment"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={actionId === rejectTarget?.id} onClick={onRejectConfirm}>Reject</Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-text-muted">
            Rejecting appointment for{' '}
            <span className="font-medium text-text">{rejectTarget?.patientName}</span>.
            A reason is required.
          </p>
          <FormField label="Rejection reason" id="reject-reason" error={rejectError}>
            <textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => { setRejectReason(e.target.value); setRejectError('') }}
              rows={3}
              className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
              placeholder="e.g. Doctor unavailable on this date"
            />
          </FormField>
        </div>
      </Modal>
    </div>
  )
}
