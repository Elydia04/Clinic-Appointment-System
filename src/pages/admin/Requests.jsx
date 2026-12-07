import { useCallback, useEffect, useState } from 'react'
import { ArrowsClockwise, CalendarBlank, CaretLeft, CaretRight, Check, NotePencil, X } from '@phosphor-icons/react'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
import { displayStatus } from '../../lib/appointmentStatus'
import { toast } from '../../store/useToastStore'
import { ADMIN_PAGE_SIZE, useAppointmentStore } from '../../store/useAppointmentStore'

function formatDate(dt) {
  if (!dt) return '—'
  return new Date(dt).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
}
function formatTime(dt) {
  if (!dt) return ''
  return new Date(dt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

const TABS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'EXPIRED', label: 'Expired' },
  { key: 'ALL', label: 'All' },
]

// Staff-only note editor shown on each request card.
function StaffNote({ appointmentId }) {
  const note = useAppointmentStore((s) => s.notesById[appointmentId])
  const saveNote = useAppointmentStore((s) => s.saveNote)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)

  const startEdit = () => { setDraft(note?.body ?? ''); setOpen(true) }

  const onSave = async () => {
    setSaving(true)
    try {
      await saveNote(appointmentId, draft.trim())
      toast.success('Note saved.')
      setOpen(false)
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Unable to save note.')
    } finally {
      setSaving(false)
    }
  }

  if (open) {
    return (
      <div className="mt-3 rounded-xl border border-sky-100 bg-sky-50/60 p-3">
        <label htmlFor={`note-${appointmentId}`} className="text-xs font-semibold text-sky-800">Staff note (patients can't see this)</label>
        <textarea
          id={`note-${appointmentId}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          className="mt-2 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
          placeholder="e.g. Called patient to confirm, bring previous lab results"
        />
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={saving} onClick={onSave}>Save note</Button>
        </div>
      </div>
    )
  }

  if (note?.body) {
    return (
      <button type="button" onClick={startEdit} className="mt-3 block w-full rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3 text-left transition hover:border-sky-200">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-800"><NotePencil size={14} weight="duotone" aria-hidden="true" /> Staff note</span>
        <span className="mt-1 block whitespace-pre-wrap text-sm text-text">{note.body}</span>
      </button>
    )
  }

  return (
    <button type="button" onClick={startEdit} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted transition hover:text-clinic-700">
      <NotePencil size={14} weight="duotone" aria-hidden="true" /> Add staff note
    </button>
  )
}

export default function Requests() {
  const {
    adminAppointments, adminTotal, statusCounts, pendingRequests, loading, error,
    fetchAdminPage, fetchStatusCounts, fetchPendingRequests, approveAppointment, rejectAppointment,
  } = useAppointmentStore()
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')
  const [actionId, setActionId] = useState(null)
  const [filter, setFilter] = useState('PENDING')
  const [page, setPage] = useState(0)

  const reload = useCallback(() => {
    fetchAdminPage({ status: filter, page }).catch(() => {})
    fetchStatusCounts().catch(() => {})
  }, [fetchAdminPage, fetchStatusCounts, filter, page])

  useEffect(() => { reload() }, [reload])

  // After approving/rejecting, refresh the page, the tab counts and the badge.
  const afterAction = () => {
    reload()
    fetchPendingRequests().catch(() => {})
  }

  const onApprove = async (appt) => {
    setActionId(appt.id)
    try {
      await approveAppointment(appt.id)
      toast.success(`Approved appointment for ${appt.patientName}.`)
      afterAction()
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
      afterAction()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to reject.')
    } finally {
      setActionId(null)
    }
  }

  const selectTab = (key) => { setFilter(key); setPage(0) }

  const totalAll = Object.values(statusCounts).reduce((sum, n) => sum + n, 0)
  const countFor = (key) => (key === 'ALL' ? totalAll : statusCounts[key] ?? 0)
  const pageCount = Math.max(1, Math.ceil(adminTotal / ADMIN_PAGE_SIZE))
  const activeLabel = TABS.find((t) => t.key === filter)?.label ?? ''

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
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {TABS.map((t) => {
          const active = filter === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition ${
                active ? 'bg-clinic-600 text-white' : 'bg-white text-text-muted ring-1 ring-border hover:text-text'
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-text-muted'}`}>
                {countFor(t.key)}
              </span>
            </button>
          )
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={reload} className="underline">Retry</button>
        </div>
      )}

      {loading && adminAppointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading requests" /></div>
      ) : adminAppointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <CalendarBlank size={24} weight="duotone" />
          </div>
          <p className="text-sm font-medium text-text">No {filter === 'ALL' ? '' : activeLabel.toLowerCase()} requests</p>
          <p className="mt-1 text-sm text-text-muted">Nothing to show for this filter.</p>
          {page > 0 && (
            <Button variant="secondary" className="mt-4" onClick={() => setPage(0)}>Back to first page</Button>
          )}
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {adminAppointments.map((appt, i) => (
            <div
              key={appt.id}
              className={`rounded-2xl border border-border bg-white p-5 shadow-sm animate-fade-up stagger-${(i % 4) + 1}`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-text">{appt.patientName || 'Patient'}</p>
                    <StatusBadge status={displayStatus(appt)} />
                    {appt.rescheduledFrom && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
                        <ArrowsClockwise size={12} weight="bold" aria-hidden="true" /> Rescheduled
                      </span>
                    )}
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

              <StaffNote appointmentId={appt.id} />
            </div>
          ))}
        </div>
      )}

      {adminTotal > ADMIN_PAGE_SIZE && (
        <nav className="flex items-center justify-between gap-3" aria-label="Pagination">
          <p className="text-sm text-text-muted">
            {page * ADMIN_PAGE_SIZE + 1}–{Math.min((page + 1) * ADMIN_PAGE_SIZE, adminTotal)} of {adminTotal}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>
              <CaretLeft size={14} weight="bold" /> Previous
            </Button>
            <Button variant="secondary" disabled={page + 1 >= pageCount || loading} onClick={() => setPage((p) => p + 1)}>
              Next <CaretRight size={14} weight="bold" />
            </Button>
          </div>
        </nav>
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
