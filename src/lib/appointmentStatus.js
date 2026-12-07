// The database moves statuses on a 15-minute schedule
// (mark_completed_appointments in supabase/schema.sql):
//   APPROVED -> COMPLETED once the visit has ended
//   PENDING  -> EXPIRED   once the visit start passed without a decision
// This helper applies the same rules so the UI is never stale in between.
export function displayStatus(appointment, now = new Date()) {
  const status = appointment?.status
  const startsAt = appointment?.startsAt
  const endsAt = appointment?.endsAt ?? startsAt

  if (status === 'APPROVED' && endsAt && new Date(endsAt) < now) {
    return 'COMPLETED'
  }
  if (status === 'PENDING' && startsAt && new Date(startsAt) < now) {
    return 'EXPIRED'
  }
  return status
}
