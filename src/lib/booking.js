// Patients must book at least this far ahead. The database enforces the same
// rule in validate_appointment_insert() (supabase/schema.sql); keep in sync.
export const MIN_BOOKING_NOTICE_MS = 2 * 60 * 60 * 1000

// A slot a patient can pick: not held by an active booking and far enough ahead.
export function isBookable(slot, now = Date.now()) {
  if (!slot || slot.isBooked || !slot.startsAt) return false
  return new Date(slot.startsAt).getTime() >= now + MIN_BOOKING_NOTICE_MS
}
