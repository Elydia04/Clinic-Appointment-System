// Builds a batch of back-to-back slots, e.g. "Mon–Fri, 09:00–17:00, 30 min,
// for the next 2 weeks". Times are the admin's local time (the browser's
// timezone), the same as the single "Add slot" form.

export const MAX_RECURRING_SLOTS = 500

function parseDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

// weekdays: array of JS day numbers (0 = Sunday ... 6 = Saturday)
export function generateSlots({ fromDate, toDate, weekdays, dayStart, dayEnd, minutes }, now = new Date()) {
  const slots = []
  if (!fromDate || !toDate || !dayStart || !dayEnd || !minutes || !weekdays?.length) return slots

  const startMin = toMinutes(dayStart)
  const endMin = toMinutes(dayEnd)
  const length = Number(minutes)
  if (!(length > 0) || endMin <= startMin) return slots

  const last = parseDate(toDate)
  for (let day = parseDate(fromDate); day <= last; day.setDate(day.getDate() + 1)) {
    if (!weekdays.includes(day.getDay())) continue
    for (let t = startMin; t + length <= endMin; t += length) {
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, t)
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, t + length)
      if (start <= now) continue
      slots.push({ startsAt: start.toISOString(), endsAt: end.toISOString() })
      // Stop one past the cap so callers can tell the range was too large.
      if (slots.length > MAX_RECURRING_SLOTS) return slots
    }
  }
  return slots
}
