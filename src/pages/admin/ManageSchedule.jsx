import { useEffect, useMemo, useState } from 'react'
import { CalendarPlus, Clock, PencilSimple, Repeat, Trash } from '@phosphor-icons/react'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import RecurringSlotsModal from '../../components/RecurringSlotsModal'
import { toast } from '../../store/useToastStore'
import { useDoctorStore } from '../../store/useDoctorStore'

function toInputValue(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fmt(iso) {
  const d = new Date(iso)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function ManageSchedule() {
  const { doctors, availability, loading, fetchDoctors, fetchAvailability, createSlot, updateSlot, deleteSlot } = useDoctorStore()
  const [doctorId, setDoctorId] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ startsAt: '', endsAt: '' })
  const [errors, setErrors] = useState({})
  const [recurringOpen, setRecurringOpen] = useState(false)
  const [showPast, setShowPast] = useState(false)

  useEffect(() => { fetchDoctors().catch(() => {}) }, [fetchDoctors])

  const activeDoctorId = doctorId || (doctors[0] ? String(doctors[0].id) : '')

  useEffect(() => {
    if (activeDoctorId) fetchAvailability(activeDoctorId).catch(() => {})
  }, [activeDoctorId, fetchAvailability])

  // Upcoming by default; past slots only on request (they pile up quickly).
  const [nowMs] = useState(() => Date.now())
  const pastCount = availability.filter((s) => new Date(s.endsAt).getTime() < nowMs).length
  const visibleSlots = showPast ? availability : availability.filter((s) => new Date(s.endsAt).getTime() >= nowMs)

  const selectedDoctor = useMemo(() => doctors.find((d) => String(d.id) === String(activeDoctorId)), [doctors, activeDoctorId])

  const openAdd = () => { setEditing(null); setForm({ startsAt: '', endsAt: '' }); setErrors({}); setModalOpen(true) }
  const openEdit = (slot) => { setEditing(slot); setForm({ startsAt: toInputValue(slot.startsAt), endsAt: toInputValue(slot.endsAt) }); setErrors({}); setModalOpen(true) }

  const validate = () => {
    const next = {}
    if (!form.startsAt) next.startsAt = 'Start time is required.'
    if (!form.endsAt) next.endsAt = 'End time is required.'
    if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) next.endsAt = 'End time must be after start time.'
    return next
  }

  const onChange = (e) => { setForm((f) => ({ ...f, [e.target.name]: e.target.value })); setErrors((p) => ({ ...p, [e.target.name]: '' })) }

  const onSubmit = async (e) => {
    e.preventDefault()
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)
    setSaving(true)
    try {
      const payload = { startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() }
      if (editing) { await updateSlot(activeDoctorId, editing.id, payload); toast.success('Slot updated.') }
      else { await createSlot(activeDoctorId, payload); toast.success('Slot added.') }
      setModalOpen(false)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to save slot.')
    } finally { setSaving(false) }
  }

  const onDelete = async () => {
    if (!deleteTarget) return
    setSaving(true)
    try { await deleteSlot(activeDoctorId, deleteTarget.id); toast.success('Slot deleted.'); setDeleteTarget(null) }
    catch (err) { toast.error(err.response?.data?.message || 'Unable to delete slot.') }
    finally { setSaving(false) }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-clinic-700">Admin</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">Manage availability</h2>
          <p className="mt-1 text-sm text-text-muted">Create and update doctor time slots for bookings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setRecurringOpen(true)} disabled={!activeDoctorId}><Repeat size={16} weight="bold" /> Add recurring</Button>
          <Button onClick={openAdd} disabled={!activeDoctorId}><CalendarPlus size={16} weight="bold" /> Add slot</Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5">
        <label className="block text-sm font-medium text-text" htmlFor="doctor-select">Doctor</label>
        <select id="doctor-select" value={activeDoctorId} onChange={(e) => setDoctorId(e.target.value)} className="mt-2 w-full max-w-md rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100">
          {doctors.length === 0 && <option value="">No doctors available</option>}
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.name} — {d.specialty}</option>)}
        </select>
      </div>

      <div className="rounded-2xl border border-border bg-white shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h3 className="text-base font-semibold text-text">{selectedDoctor ? `${selectedDoctor.name} schedule` : 'Schedule'}</h3>
          <p className="text-sm text-text-muted">Booked slots are held by pending/approved appointments and cannot be edited or deleted.</p>
          {pastCount > 0 && (
            <button type="button" onClick={() => setShowPast((v) => !v)} className="mt-2 text-sm font-medium text-clinic-700 hover:text-clinic-800">
              {showPast ? 'Hide past slots' : `Show ${pastCount} past slot${pastCount === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
        {loading && availability.length === 0 ? <div className="p-10"><Loader label="Loading slots" /></div> : visibleSlots.length === 0 ? (
          <div className="p-10 text-center text-sm text-text-muted"><Clock size={28} className="mx-auto mb-3 text-clinic-600" weight="duotone" />No upcoming slots. Add availability for this doctor.</div>
        ) : (
          <div className="divide-y divide-border">
            {visibleSlots.map((slot) => (
              <div key={slot.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-text">{fmt(slot.startsAt)} – {fmt(slot.endsAt)}</p>
                  <p className="mt-1 text-xs text-text-muted">{slot.isBooked ? 'Booked / held' : 'Available'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${slot.isBooked ? 'bg-amber-50 text-amber-700 ring-amber-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{slot.isBooked ? 'Held' : 'Open'}</span>
                  <button type="button" disabled={slot.isBooked} onClick={() => openEdit(slot)} className="rounded-lg p-2 text-text-muted transition hover:bg-clinic-50 hover:text-clinic-700 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Edit slot"><PencilSimple size={18} weight="duotone" /></button>
                  <button type="button" disabled={slot.isBooked} onClick={() => setDeleteTarget(slot)} className="rounded-lg p-2 text-text-muted transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Delete slot"><Trash size={18} weight="duotone" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit slot' : 'Add slot'}
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" form="slot-form" loading={saving}>{editing ? 'Save changes' : 'Add slot'}</Button></>}>
        <form id="slot-form" className="space-y-4" onSubmit={onSubmit} noValidate>
          <FormField label="Start time" id="slot-start" error={errors.startsAt}><input id="slot-start" name="startsAt" type="datetime-local" value={form.startsAt} onChange={onChange} className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100" /></FormField>
          <FormField label="End time" id="slot-end" error={errors.endsAt}><input id="slot-end" name="endsAt" type="datetime-local" value={form.endsAt} onChange={onChange} className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100" /></FormField>
        </form>
      </Modal>

      <RecurringSlotsModal open={recurringOpen} onClose={() => setRecurringOpen(false)} doctorId={activeDoctorId ? Number(activeDoctorId) : null} doctorName={selectedDoctor?.name} />

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete slot" size="sm"
        footer={<><Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" loading={saving} onClick={onDelete}>Delete</Button></>}>
        <p className="text-sm leading-6 text-text-muted">Delete this slot? This cannot be undone.</p>
      </Modal>
    </div>
  )
}
