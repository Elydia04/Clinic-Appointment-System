import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarCheck, Clock, X } from '@phosphor-icons/react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import Loader from '../../components/Loader'
import { toast } from '../../store/useToastStore'
import { useDoctorStore } from '../../store/useDoctorStore'
import { useAppointmentStore } from '../../store/useAppointmentStore'

// Tags per specialty — patient picks one or more, then adds extra detail
const SPECIALTY_TAGS = {
  'General Medicine': ['Routine checkup', 'Fever', 'Cough / Cold', 'Fatigue', 'Headache', 'Blood pressure', 'Diabetes follow-up', 'Other'],
  'Pediatrics': ['Wellness visit', 'Fever', 'Vaccination', 'Ear pain', 'Stomach ache', 'Rash', 'Growth concern', 'Other'],
  'Dermatology': ['Rash / Skin irritation', 'Acne', 'Eczema', 'Mole check', 'Hair loss', 'Nail problem', 'Wound / Scar', 'Other'],
  'Dentistry': ['Routine cleaning', 'Toothache', 'Cavity filling', 'Sensitivity', 'Broken tooth', 'Gum problem', 'Whitening consult', 'Other'],
  'Cardiology': ['Chest pain', 'Shortness of breath', 'Palpitations', 'High blood pressure', 'Cholesterol check', 'Routine heart check', 'Other'],
  'Orthopedics': ['Joint pain', 'Back pain', 'Sports injury', 'Fracture follow-up', 'Swelling', 'Limited range of motion', 'Post-surgery check', 'Other'],
}
const DEFAULT_TAGS = ['Routine checkup', 'Follow-up visit', 'New concern', 'Referral', 'Other']

function formatSlot(startsAt, endsAt) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const date = start.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const from = start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  const to = end.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  return `${date} · ${from} – ${to}`
}

export default function Book() {
  const { doctorId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { selectedDoctor, availability, loading, fetchDoctor, fetchAvailability } = useDoctorStore()
  const { bookAppointment } = useAppointmentStore()

  const [selectedSlotId, setSelectedSlotId] = useState(location.state?.slotId || null)
  const [selectedTags, setSelectedTags] = useState([])
  const [details, setDetails] = useState('')
  const [errors, setErrors] = useState({})
  const [step, setStep] = useState('select') // select | confirm
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchDoctor(doctorId).catch(() => {})
    fetchAvailability(doctorId).catch(() => {})
  }, [doctorId, fetchDoctor, fetchAvailability])

  const freeSlots = availability.filter((s) => !s.isBooked)
  const selectedSlot = availability.find((s) => s.id === selectedSlotId || Number(s.id) === Number(selectedSlotId))
  const tags = SPECIALTY_TAGS[selectedDoctor?.specialty] || DEFAULT_TAGS

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
    setErrors((p) => ({ ...p, reason: '' }))
  }

  // Combine tags + details into a single reason string
  const buildReason = () => {
    const tagPart = selectedTags.join(', ')
    const detailPart = details.trim()
    if (tagPart && detailPart) return `${tagPart} — ${detailPart}`
    return tagPart || detailPart
  }

  const validate = () => {
    const next = {}
    if (!selectedSlotId) next.slot = 'Please select a time slot.'
    if (selectedTags.length === 0 && !details.trim()) next.reason = 'Please select at least one reason or add details.'
    return next
  }

  const onContinue = () => {
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)
    setStep('confirm')
  }

  const onConfirm = async () => {
    setSubmitting(true)
    try {
      await bookAppointment({ doctorId: Number(doctorId), slotId: Number(selectedSlotId), reason: buildReason() })
      toast.success('Appointment requested! Awaiting staff approval.')
      navigate('/appointments', { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to book appointment.'
      if (err.response?.status === 409 || msg.includes('no longer available')) {
        toast.error('That slot was just taken. Please choose another.')
        await fetchAvailability(doctorId).catch(() => {})
        setSelectedSlotId(null)
        setStep('select')
      } else {
        toast.error(msg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !selectedDoctor) {
    return <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading" /></div>
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <Link to={`/doctors/${doctorId}`} className="inline-flex items-center gap-2 text-sm font-medium text-text-muted transition hover:text-text">
        <ArrowLeft size={15} weight="bold" /> Back to profile
      </Link>

      <div>
        <p className="text-sm font-semibold text-clinic-700">Book appointment</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">
          {selectedDoctor?.name || 'Doctor'}
        </h2>
        {selectedDoctor?.specialty && (
          <span className="mt-2 inline-flex rounded-full bg-clinic-50 px-2.5 py-1 text-xs font-medium text-clinic-700 ring-1 ring-clinic-100">
            {selectedDoctor.specialty}
          </span>
        )}
      </div>

      {step === 'select' && (
        <div className="space-y-5">
          {/* Slot picker */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-text">Choose a time slot</h3>
            {loading ? (
              <Loader label="Loading slots" />
            ) : freeSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center">
                <p className="text-sm text-text-muted">No available slots right now.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {freeSlots.map((slot) => {
                  const selected = Number(slot.id) === Number(selectedSlotId)
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => { setSelectedSlotId(slot.id); setErrors((p) => ({ ...p, slot: '' })) }}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                        selected
                          ? 'border-clinic-400 bg-clinic-50 ring-2 ring-clinic-200'
                          : 'border-border bg-surface-muted hover:border-clinic-300 hover:bg-clinic-50'
                      }`}
                    >
                      <Clock size={18} weight="duotone" className={`mt-0.5 shrink-0 ${selected ? 'text-clinic-600' : 'text-text-muted'}`} />
                      <div>
                        <p className="text-sm font-medium text-text">
                          {new Date(slot.startsAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {new Date(slot.startsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                          {' – '}
                          {new Date(slot.endsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
            {errors.slot && <p className="mt-2 text-sm text-danger">{errors.slot}</p>}
          </div>

          {/* Reason */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-semibold text-text">Reason for visit</h3>
              <p className="mt-1 text-sm text-text-muted">Pick what applies, then add more detail if needed.</p>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => {
                const active = selectedTags.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                      active
                        ? 'bg-clinic-600 text-white'
                        : 'bg-slate-100 text-text-muted hover:bg-clinic-50 hover:text-clinic-700'
                    }`}
                  >
                    {tag}
                    {active && <X size={12} weight="bold" />}
                  </button>
                )
              })}
            </div>

            {/* Additional details */}
            <FormField label="Additional details (optional)" id="details" error={errors.reason}>
              <textarea
                id="details"
                value={details}
                onChange={(e) => { setDetails(e.target.value); setErrors((p) => ({ ...p, reason: '' })) }}
                rows={3}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
                placeholder={selectedTags.length > 0 ? 'e.g. I\'ve had this for a week and it won\'t go away…' : 'Describe your concern in more detail…'}
              />
            </FormField>

            {/* Preview */}
            {(selectedTags.length > 0 || details.trim()) && (
              <div className="rounded-xl bg-clinic-50 px-4 py-3 ring-1 ring-clinic-100">
                <p className="text-xs font-semibold text-clinic-700">Your reason</p>
                <p className="mt-1 text-sm text-text">{buildReason()}</p>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button onClick={onContinue}>Review booking</Button>
          </div>
        </div>
      )}

      {step === 'confirm' && selectedSlot && (
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm space-y-5">
          <h3 className="text-base font-semibold text-text">Confirm your booking</h3>

          <div className="rounded-xl bg-clinic-50 p-5 ring-1 ring-clinic-100 space-y-3">
            <div className="flex items-center gap-3">
              <CalendarCheck size={20} weight="duotone" className="text-clinic-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-clinic-700">Appointment time</p>
                <p className="text-sm font-medium text-text">{formatSlot(selectedSlot.startsAt, selectedSlot.endsAt)}</p>
              </div>
            </div>
            <div className="border-t border-clinic-100 pt-3">
              <p className="text-xs font-semibold text-clinic-700">Reason for visit</p>
              <p className="mt-1 text-sm text-text">{buildReason()}</p>
            </div>
            <div className="border-t border-clinic-100 pt-3">
              <p className="text-xs font-semibold text-clinic-700">Status after booking</p>
              <span className="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                PENDING — awaiting staff approval
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep('select')} className="text-sm font-medium text-text-muted transition hover:text-text">
              ← Edit booking
            </button>
            <Button loading={submitting} onClick={onConfirm}>Confirm booking</Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Book() {
  const { doctorId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { selectedDoctor, availability, loading, fetchDoctor, fetchAvailability } = useDoctorStore()
  const { bookAppointment } = useAppointmentStore()

  const [selectedSlotId, setSelectedSlotId] = useState(location.state?.slotId || null)
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const [step, setStep] = useState('select') // select | confirm
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchDoctor(doctorId).catch(() => {})
    fetchAvailability(doctorId).catch(() => {})
  }, [doctorId, fetchDoctor, fetchAvailability])

  const freeSlots = availability.filter((s) => !s.isBooked)
  const selectedSlot = availability.find((s) => s.id === selectedSlotId || Number(s.id) === Number(selectedSlotId))

  const validate = () => {
    const next = {}
    if (!selectedSlotId) next.slot = 'Please select a time slot.'
    if (!reason.trim()) next.reason = 'Reason for visit is required.'
    return next
  }

  const onContinue = () => {
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)
    setStep('confirm')
  }

  const onConfirm = async () => {
    setSubmitting(true)
    try {
      await bookAppointment({ doctorId: Number(doctorId), slotId: Number(selectedSlotId), reason })
      toast.success('Appointment requested! Awaiting staff approval.')
      navigate('/appointments', { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to book appointment.'
      if (err.response?.status === 409) {
        toast.error('That slot was just taken. Please choose another.')
        await fetchAvailability(doctorId).catch(() => {})
        setSelectedSlotId(null)
        setStep('select')
      } else {
        toast.error(msg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !selectedDoctor) {
    return <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading" /></div>
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <Link to={`/doctors/${doctorId}`} className="inline-flex items-center gap-2 text-sm font-medium text-text-muted transition hover:text-text">
        <ArrowLeft size={15} weight="bold" /> Back to profile
      </Link>

      <div>
        <p className="text-sm font-semibold text-clinic-700">Book appointment</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">
          {selectedDoctor?.name || 'Doctor'}
        </h2>
        {selectedDoctor?.specialty && (
          <span className="mt-2 inline-flex rounded-full bg-clinic-50 px-2.5 py-1 text-xs font-medium text-clinic-700 ring-1 ring-clinic-100">
            {selectedDoctor.specialty}
          </span>
        )}
      </div>

      {step === 'select' && (
        <div className="space-y-5">
          {/* Slot picker */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-text">Choose a time slot</h3>
            {loading ? (
              <Loader label="Loading slots" />
            ) : freeSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center">
                <p className="text-sm text-text-muted">No available slots right now.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {freeSlots.map((slot) => {
                  const selected = Number(slot.id) === Number(selectedSlotId)
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => { setSelectedSlotId(slot.id); setErrors((p) => ({ ...p, slot: '' })) }}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                        selected
                          ? 'border-clinic-400 bg-clinic-50 ring-2 ring-clinic-200'
                          : 'border-border bg-surface-muted hover:border-clinic-300 hover:bg-clinic-50'
                      }`}
                    >
                      <Clock size={18} weight="duotone" className={`mt-0.5 shrink-0 ${selected ? 'text-clinic-600' : 'text-text-muted'}`} />
                      <div>
                        <p className="text-sm font-medium text-text">
                          {new Date(slot.startsAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {new Date(slot.startsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                          {' – '}
                          {new Date(slot.endsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
            {errors.slot && <p className="mt-2 text-sm text-danger">{errors.slot}</p>}
          </div>

          {/* Reason */}
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-text">Reason for visit</h3>
            <FormField id="reason" error={errors.reason}>
              <textarea
                id="reason"
                value={reason}
                onChange={(e) => { setReason(e.target.value); setErrors((p) => ({ ...p, reason: '' })) }}
                rows={4}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
                placeholder="Briefly describe why you are booking this appointment…"
              />
            </FormField>
          </div>

          <div className="flex justify-end">
            <Button onClick={onContinue}>Review booking</Button>
          </div>
        </div>
      )}

      {step === 'confirm' && selectedSlot && (
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm space-y-5">
          <h3 className="text-base font-semibold text-text">Confirm your booking</h3>

          <div className="rounded-xl bg-clinic-50 p-5 ring-1 ring-clinic-100 space-y-3">
            <div className="flex items-center gap-3">
              <CalendarCheck size={20} weight="duotone" className="text-clinic-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-clinic-700">Appointment time</p>
                <p className="text-sm font-medium text-text">{formatSlot(selectedSlot.startsAt, selectedSlot.endsAt)}</p>
              </div>
            </div>
            <div className="border-t border-clinic-100 pt-3">
              <p className="text-xs font-semibold text-clinic-700">Reason for visit</p>
              <p className="mt-1 text-sm text-text">{reason}</p>
            </div>
            <div className="border-t border-clinic-100 pt-3">
              <p className="text-xs font-semibold text-clinic-700">Status after booking</p>
              <span className="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                PENDING — awaiting staff approval
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep('select')} className="text-sm font-medium text-text-muted transition hover:text-text">
              ← Edit booking
            </button>
            <Button loading={submitting} onClick={onConfirm}>Confirm booking</Button>
          </div>
        </div>
      )}
    </div>
  )
}
