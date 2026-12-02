// APPROVED appointments whose start time has passed are COMPLETED.
// The database persists this via mark_completed_appointments(); this helper
// keeps the UI in sync even before the next refresh.
export function displayStatus(appointment, now = new Date()) {
  const status = appointment?.status
  const startsAt = appointment?.startsAt
  if (status === 'APPROVED' && startsAt && new Date(startsAt) < now) {
    return 'COMPLETED'
  }
  return status
}
