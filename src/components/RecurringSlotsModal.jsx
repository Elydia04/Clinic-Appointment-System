import { useMemo, useState } from 'react'
import { format, addDays } from 'date-fns'
import { generateSlots, MAX_RECURRING_SLOTS } from '../lib/recurringSlots'
import { useDoctorStore } from '../store/useDoctorStore'
import { toast } from '../store/useToastStore'
import Button from './Button'
import FormField from './FormField'
import Modal from './Modal'

const WEEKDAYS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
]
const LENGTHS = [15, 20, 30, 45, 60]
const input = 'w-full rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100'

function initialForm() {
  const today = new Date()
  return {
    fromDate: format(addDays(today, 1), 'yyyy-MM-dd'),
    toDate: format(addDays(today, 14), 'yyyy-MM-dd'),
    weekdays: [1, 2, 3, 4, 5],
    dayStart: '09:00',
    dayEnd: '17:00',
    minutes: 30,
  }
}

function overlaps(slot, existing) {
  const s = new Date(slot.startsAt).getTime()
  const e = new Date(slot.endsAt).getTime()
  return existing.some((x) => s < new Date(x.endsAt).getTime() && e > new Date(x.startsAt).getTime())
}

export default function RecurringSlotsModal({ open, onClose, doctorId, doctorName }) {
  const { availability, createSlots } = useDoctorStore()
  const [form, setForm] = useState(initialForm)
  const [saving, setSaving] = useState(false)

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const toggleDay = (day) => set('weekdays', form.weekdays.includes(day) ? form.weekdays.filter((d) => d !== day) : [...form.weekdays, day])

  const slots = useMemo(() => generateSlots(form), [form])
  const existing = useMemo(() => availability.filter((s) => Number(s.doctorId) === Number(doctorId)), [availability, doctorId])
  const clashCount = useMemo(() => slots.filter((s) => overlaps(s, existing)).length, [slots, existing])

  const problem =
    form.toDate < form.fromDate ? 'End date must be on or after the start date.'
      : form.dayEnd <= form.dayStart ? 'Day end must be after day start.'
        : form.weekdays.length === 0 ? 'Pick at least one weekday.'
          : slots.length > MAX_RECURRING_SLOTS ? `That's more than ${MAX_RECURRING_SLOTS} slots. Use a shorter date range.`
            : slots.length === 0 ? 'No future slots fit these settings.'
              : ''
  const newCount = slots.length - clashCount

  const close = () => { setForm(initialForm()); onClose() }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (problem || newCount === 0) return
    setSaving(true)
    try {
      const { created, skipped } = await createSlots(doctorId, slots)
      toast.success(`Added ${created} slot${created === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped: already taken by existing slots)` : ''}.`)
      close()
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Unable to add slots.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add recurring slots"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form="recurring-form" loading={saving} disabled={!!problem || newCount === 0}>
            {newCount > 0 && !problem ? `Add ${newCount} slot${newCount === 1 ? '' : 's'}` : 'Add slots'}
          </Button>
        </>
      }
    >
      <form id="recurring-form" className="space-y-5" onSubmit={onSubmit} noValidate>
        <p className="text-sm text-text-muted">
          Create back-to-back slots for <span className="font-medium text-text">{doctorName}</span> on the days and hours you pick.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="From" id="rec-from">
            <input id="rec-from" type="date" value={form.fromDate} onChange={(e) => set('fromDate', e.target.value)} className={input} />
          </FormField>
          <FormField label="To" id="rec-to">
            <input id="rec-to" type="date" value={form.toDate} min={form.fromDate} onChange={(e) => set('toDate', e.target.value)} className={input} />
          </FormField>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-text">Days</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEEKDAYS.map(({ day, label }) => {
              const active = form.weekdays.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day)}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition ${active ? 'bg-clinic-600 text-white' : 'bg-white text-text-muted ring-1 ring-border hover:text-text'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Day starts" id="rec-start">
            <input id="rec-start" type="time" value={form.dayStart} onChange={(e) => set('dayStart', e.target.value)} className={input} />
          </FormField>
          <FormField label="Day ends" id="rec-end">
            <input id="rec-end" type="time" value={form.dayEnd} onChange={(e) => set('dayEnd', e.target.value)} className={input} />
          </FormField>
          <FormField label="Slot length" id="rec-length">
            <select id="rec-length" value={form.minutes} onChange={(e) => set('minutes', Number(e.target.value))} className={input}>
              {LENGTHS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </FormField>
        </div>

        <div className={`rounded-xl px-4 py-3 text-sm ring-1 ${problem ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-clinic-50 text-clinic-900 ring-clinic-100'}`} aria-live="polite">
          {problem || (
            <>
              <span className="font-semibold">{newCount} new slot{newCount === 1 ? '' : 's'}</span> will be created
              {clashCount > 0 && <>; {clashCount} skipped because they overlap existing slots</>}.
            </>
          )}
        </div>
      </form>
    </Modal>
  )
}
