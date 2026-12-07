// Turns Supabase/Postgres errors into the { response: { status, data } }
// shape the UI already expects, so friendly messages can be shown instead of
// raw database text.

const SLOT_TAKEN = 'This slot was just taken. Please choose another time.'
const SLOT_OVERLAP = 'This slot overlaps an existing slot for this doctor.'
const REJECTION_REASON_REQUIRED = 'A rejection reason is required.'

export function slotTakenError() {
  const err = new Error(SLOT_TAKEN)
  err.response = { status: 409, data: { message: SLOT_TAKEN } }
  return err
}

export function normalizeDbError(error) {
  if (!error || error.response) return error

  const code = error.code
  const message = error.message || ''
  let status = 422
  let friendly = ''

  if (code === '23505' || /duplicate key/i.test(message)) {
    status = 409
    friendly = /slot/i.test(message)
      ? SLOT_TAKEN
      : 'That value is already in use.'
  } else if (code === '23P01' || /overlaps? an existing/i.test(message)) {
    friendly = SLOT_OVERLAP
  } else if (code === '23514' && /rejection_reason/i.test(message)) {
    friendly = REJECTION_REASON_REQUIRED
  } else if (code === '23503' && /availability_slots/i.test(message)) {
    // A slot referenced by past appointments (on delete restrict).
    status = 409
    friendly = 'This slot has appointment history and cannot be deleted.'
  } else if (code === '22023') {
    // Booking rule from validate_appointment_insert(): message is user-facing.
    friendly = message || 'That time slot cannot be booked.'
  } else if (code === '42501') {
    status = 403
    friendly = message || 'You do not have permission to do that.'
  } else if (code === 'P0001') {
    status = 409
    friendly = message || 'This action is not allowed.'
  }

  if (!friendly) return error

  const wrapped = new Error(friendly)
  wrapped.response = { status, data: { message: friendly } }
  wrapped.code = code
  return wrapped
}
