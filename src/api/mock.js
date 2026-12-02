/**
 * Local mock API for personal project/testing (no backend required).
 * Persists mock data in localStorage so it survives refreshes.
 */
import { useAuthStore } from '../store/useAuthStore'

const USERS_KEY = 'cas-mock-users'
const DOCTORS_KEY = 'cas-mock-doctors'
const SLOTS_KEY = 'cas-mock-slots'
const APPTS_KEY = 'cas-mock-appointments'

const DEFAULT_TEST_PASSWORD = 'ClinicTest!2026'

const SEED_USERS = [
  { id: 1, name: 'Patient Test', email: 'patient@clinic.test', password: DEFAULT_TEST_PASSWORD, role: 'patient', phone: '555-0101' },
  { id: 2, name: 'Admin Test', email: 'admin@clinic.test', password: DEFAULT_TEST_PASSWORD, role: 'admin', phone: '555-0102' },
  { id: 3, name: 'Staff Test', email: 'staff@clinic.test', password: DEFAULT_TEST_PASSWORD, role: 'staff', phone: '555-0103' },
]

const SEED_DOCTORS = [
  { id: 1, name: 'Dr. Maya Santos', specialty: 'General Medicine', bio: 'Primary care, preventive checkups, and chronic condition management.', avatarUrl: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=256&h=256&q=80' },
  { id: 2, name: 'Dr. Liam Chen', specialty: 'Pediatrics', bio: 'Child wellness, immunizations, and developmental care.', avatarUrl: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=256&h=256&q=80' },
  { id: 3, name: 'Dr. Aisha Patel', specialty: 'Dermatology', bio: 'Skin health, acne treatment, and minor dermatologic procedures.', avatarUrl: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=256&h=256&q=80' },
  { id: 4, name: 'Dr. Noah Kim', specialty: 'Dentistry', bio: 'Dental exams, cleanings, fillings, and preventive oral care.', avatarUrl: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=256&h=256&q=80' },
  { id: 5, name: 'Dr. Sofia Reyes', specialty: 'Cardiology', bio: 'Heart health, blood pressure management, and cardiovascular screenings.', avatarUrl: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=256&h=256&q=80' },
  { id: 6, name: 'Dr. James Okafor', specialty: 'Orthopedics', bio: 'Bone, joint, and sports injury care with recovery-focused treatment plans.', avatarUrl: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=256&h=256&q=80' },
]

const today = new Date()
const day = (offset, hour, minute = 0) => {
  const d = new Date(today)
  d.setDate(d.getDate() + offset)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const SEED_SLOTS = [
  { id: 1, doctorId: 1, startsAt: day(1, 9), endsAt: day(1, 9, 30) },
  { id: 2, doctorId: 1, startsAt: day(1, 10), endsAt: day(1, 10, 30) },
  { id: 3, doctorId: 1, startsAt: day(2, 14), endsAt: day(2, 14, 30) },
  { id: 4, doctorId: 2, startsAt: day(1, 11), endsAt: day(1, 11, 30) },
  { id: 5, doctorId: 2, startsAt: day(3, 9), endsAt: day(3, 9, 30) },
  { id: 6, doctorId: 3, startsAt: day(2, 13), endsAt: day(2, 13, 30) },
  { id: 7, doctorId: 3, startsAt: day(4, 15), endsAt: day(4, 15, 30) },
  { id: 8, doctorId: 4, startsAt: day(1, 13), endsAt: day(1, 13, 30) },
  { id: 9, doctorId: 4, startsAt: day(3, 10), endsAt: day(3, 10, 30) },
  { id: 10, doctorId: 5, startsAt: day(2, 9), endsAt: day(2, 9, 30) },
  { id: 11, doctorId: 5, startsAt: day(4, 11), endsAt: day(4, 11, 30) },
  { id: 12, doctorId: 6, startsAt: day(1, 15), endsAt: day(1, 15, 30) },
  { id: 13, doctorId: 6, startsAt: day(5, 9), endsAt: day(5, 9, 30) },
]

const SEED_APPTS = []

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms))
const sanitizeUser = (user) => {
  const safe = { ...user }
  delete safe.password
  return safe
}
const clone = (v) => JSON.parse(JSON.stringify(v))

function read(key, seed) {
  if (typeof window === 'undefined') return clone(seed)
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(seed))
      return clone(seed)
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) throw new Error('invalid')
    return parsed
  } catch {
    window.localStorage.setItem(key, JSON.stringify(seed))
    return clone(seed)
  }
}

function write(key, value) {
  if (typeof window !== 'undefined') window.localStorage.setItem(key, JSON.stringify(value))
}

function loadUsers() {
  const users = read(USERS_KEY, SEED_USERS)
  let changed = false
  for (const seed of SEED_USERS) {
    const idx = users.findIndex((u) => String(u.email).toLowerCase() === seed.email.toLowerCase())
    if (idx === -1) {
      users.push(clone(seed))
      changed = true
    } else {
      users[idx] = { ...seed, ...users[idx], password: seed.password, role: seed.role, id: seed.id }
      changed = true
    }
  }
  if (changed) write(USERS_KEY, users)
  return users
}
function saveUsers(users) { write(USERS_KEY, users) }
function loadDoctors() {
  const doctors = read(DOCTORS_KEY, SEED_DOCTORS)
  let changed = false
  for (const seed of SEED_DOCTORS) {
    const idx = doctors.findIndex((d) => Number(d.id) === Number(seed.id))
    if (idx !== -1 && !doctors[idx].avatarUrl && seed.avatarUrl) {
      doctors[idx] = { ...doctors[idx], avatarUrl: seed.avatarUrl }
      changed = true
    }
  }
  if (changed) write(DOCTORS_KEY, doctors)
  return doctors
}
function saveDoctors(v) { write(DOCTORS_KEY, v) }
function loadSlots() { return read(SLOTS_KEY, SEED_SLOTS) }
function saveSlots(v) { write(SLOTS_KEY, v) }
function loadAppts() { return read(APPTS_KEY, SEED_APPTS) }
function saveAppts(v) { write(APPTS_KEY, v) }

function nextId(items) {
  return Math.max(0, ...items.map((i) => Number(i.id) || 0)) + 1
}

function err(status, message, extra = {}) {
  const e = new Error(message)
  e.response = { status, data: { message, ...extra } }
  return e
}

function authUser() {
  return useAuthStore.getState().user
}

function requireAuth() {
  const user = authUser()
  if (!user) throw err(401, 'Unauthorized.')
  return user
}

function requireRole(roles) {
  const user = requireAuth()
  if (!roles.includes(user.role)) throw err(403, 'Forbidden.')
  return user
}

function slotIsHeld(slotId, appts) {
  return appts.some((a) => Number(a.slotId) === Number(slotId) && ['PENDING', 'APPROVED'].includes(a.status))
}

function enrichAppt(a, { users, doctors, slots }) {
  const doctor = doctors.find((d) => Number(d.id) === Number(a.doctorId))
  const patient = users.find((u) => Number(u.id) === Number(a.userId))
  const slot = slots.find((s) => Number(s.id) === Number(a.slotId))
  return {
    ...a,
    doctorName: doctor?.name || 'Doctor',
    doctorSpecialty: doctor?.specialty || '',
    patientName: patient?.name || 'Patient',
    patientEmail: patient?.email || '',
    startsAt: slot?.startsAt || a.startsAt,
    endsAt: slot?.endsAt || a.endsAt,
  }
}

function parsePath(url = '') {
  const clean = String(url).split('?')[0]
  return clean.replace(/^\/api/, '') || '/'
}

export async function mockRequest(config) {
  await delay()
  const method = String(config.method || 'get').toLowerCase()
  const path = parsePath(config.url || '')
  const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : (config.data || {})
  const params = config.params || {}

  const users = loadUsers()
  const doctors = loadDoctors()
  const slots = loadSlots()
  const appts = loadAppts()

  // AUTH
  if (path === '/auth/login' && method === 'post') {
    const email = String(body.email || '').toLowerCase().trim()
    const acct = users.find((u) => u.email.toLowerCase() === email && u.password === body.password)
    if (!acct) throw err(401, 'Invalid email or password.')
    return { data: { user: sanitizeUser(acct), token: `mock-token-${acct.role}-${acct.id}` } }
  }

  if (path === '/auth/register' && method === 'post') {
    const email = String(body.email || '').toLowerCase().trim()
    const name = String(body.name || '').trim()
    const password = String(body.password || '')
    if (!name) throw err(422, 'Name is required.')
    if (!email) throw err(422, 'Email is required.')
    if (password.length < 8) throw err(422, 'Password must be at least 8 characters.')
    if (users.some((u) => u.email.toLowerCase() === email)) throw err(422, 'Email already used.')
    const next = { id: nextId(users), name, email, password, role: 'patient', phone: String(body.phone || '') }
    users.push(next)
    saveUsers(users)
    return { data: { user: sanitizeUser(next), message: 'Account created' } }
  }

  // PROFILE
  if (path === '/users/me' && method === 'get') {
    const user = requireAuth()
    const fresh = users.find((u) => Number(u.id) === Number(user.id))
    return { data: fresh ? sanitizeUser(fresh) : user }
  }

  if (path === '/users/me' && method === 'put') {
    const user = requireAuth()
    const idx = users.findIndex((u) => Number(u.id) === Number(user.id))
    if (idx === -1) throw err(404, 'User not found.')
    const name = String(body.name ?? users[idx].name).trim()
    const email = String(body.email ?? users[idx].email).toLowerCase().trim()
    const phone = String(body.phone ?? users[idx].phone ?? '').trim()
    if (!name) throw err(422, 'Name is required.')
    if (!email) throw err(422, 'Email is required.')
    if (users.some((u) => u.email.toLowerCase() === email && Number(u.id) !== Number(user.id))) {
      throw err(422, 'Email already used.')
    }
    users[idx] = { ...users[idx], name, email, phone }
    saveUsers(users)
    const updated = sanitizeUser(users[idx])
    const auth = useAuthStore.getState()
    if (auth.user?.id === updated.id) useAuthStore.setState({ user: { ...auth.user, ...updated } })
    return { data: updated }
  }

  // DOCTORS
  if (path === '/doctors' && method === 'get') {
    return { data: doctors }
  }

  const doctorMatch = path.match(/^\/doctors\/(\d+)$/)
  if (doctorMatch && method === 'get') {
    const doctor = doctors.find((d) => Number(d.id) === Number(doctorMatch[1]))
    if (!doctor) throw err(404, 'Doctor not found.')
    return { data: doctor }
  }

  if (path === '/doctors' && method === 'post') {
    requireRole(['admin', 'staff'])
    const name = String(body.name || '').trim()
    const specialty = String(body.specialty || '').trim()
    if (!name) throw err(422, 'Name is required.')
    if (!specialty) throw err(422, 'Specialty is required.')
    const doc = { id: nextId(doctors), name, specialty, bio: String(body.bio || '').trim(), avatarUrl: String(body.avatarUrl || '').trim() }
    doctors.push(doc)
    saveDoctors(doctors)
    return { data: doc }
  }

  if (doctorMatch && method === 'put') {
    requireRole(['admin', 'staff'])
    const idx = doctors.findIndex((d) => Number(d.id) === Number(doctorMatch[1]))
    if (idx === -1) throw err(404, 'Doctor not found.')
    const name = String(body.name ?? doctors[idx].name).trim()
    const specialty = String(body.specialty ?? doctors[idx].specialty).trim()
    if (!name) throw err(422, 'Name is required.')
    if (!specialty) throw err(422, 'Specialty is required.')
    doctors[idx] = { ...doctors[idx], name, specialty, bio: String(body.bio ?? doctors[idx].bio).trim(), avatarUrl: String(body.avatarUrl ?? doctors[idx].avatarUrl ?? '').trim() }
    saveDoctors(doctors)
    return { data: doctors[idx] }
  }

  if (doctorMatch && method === 'delete') {
    requireRole(['admin', 'staff'])
    const id = Number(doctorMatch[1])
    const hasUpcoming = appts.some((a) => Number(a.doctorId) === id && ['PENDING', 'APPROVED'].includes(a.status))
    if (hasUpcoming) throw err(409, 'Cannot delete a doctor with upcoming pending or approved appointments.')
    const idx = doctors.findIndex((d) => Number(d.id) === id)
    if (idx === -1) throw err(404, 'Doctor not found.')
    doctors.splice(idx, 1)
    saveDoctors(doctors)
    saveSlots(slots.filter((s) => Number(s.doctorId) !== id))
    return { data: { message: 'Doctor deleted' } }
  }

  // AVAILABILITY
  const availMatch = path.match(/^\/doctors\/(\d+)\/availability$/)
  if (availMatch && method === 'get') {
    const doctorId = Number(availMatch[1])
    const doctorSlots = slots
      .filter((s) => Number(s.doctorId) === doctorId)
      .map((s) => ({ ...s, isBooked: slotIsHeld(s.id, appts) }))
      .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
    return { data: doctorSlots }
  }

  if (availMatch && method === 'post') {
    requireRole(['admin', 'staff'])
    const doctorId = Number(availMatch[1])
    if (!doctors.some((d) => Number(d.id) === doctorId)) throw err(404, 'Doctor not found.')
    const startsAt = new Date(body.startsAt)
    const endsAt = new Date(body.endsAt)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw err(422, 'Valid start and end times are required.')
    if (endsAt <= startsAt) throw err(422, 'End time must be after start time.')
    const overlap = slots.some((s) => Number(s.doctorId) === doctorId && startsAt < new Date(s.endsAt) && endsAt > new Date(s.startsAt))
    if (overlap) throw err(409, 'This slot overlaps an existing slot.')
    const slot = { id: nextId(slots), doctorId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }
    slots.push(slot)
    saveSlots(slots)
    return { data: { ...slot, isBooked: false } }
  }

  const slotMatch = path.match(/^\/doctors\/(\d+)\/availability\/(\d+)$/)
  if (slotMatch && method === 'put') {
    requireRole(['admin', 'staff'])
    const doctorId = Number(slotMatch[1])
    const slotId = Number(slotMatch[2])
    const idx = slots.findIndex((s) => Number(s.id) === slotId && Number(s.doctorId) === doctorId)
    if (idx === -1) throw err(404, 'Slot not found.')
    if (slotIsHeld(slotId, appts)) throw err(409, 'Cannot edit a slot that is held by a pending or approved appointment.')
    const startsAt = new Date(body.startsAt ?? slots[idx].startsAt)
    const endsAt = new Date(body.endsAt ?? slots[idx].endsAt)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw err(422, 'Valid start and end times are required.')
    if (endsAt <= startsAt) throw err(422, 'End time must be after start time.')
    const overlap = slots.some((s) => Number(s.doctorId) === doctorId && Number(s.id) !== slotId && startsAt < new Date(s.endsAt) && endsAt > new Date(s.startsAt))
    if (overlap) throw err(409, 'This slot overlaps an existing slot.')
    slots[idx] = { ...slots[idx], startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }
    saveSlots(slots)
    return { data: { ...slots[idx], isBooked: false } }
  }

  if (slotMatch && method === 'delete') {
    requireRole(['admin', 'staff'])
    const doctorId = Number(slotMatch[1])
    const slotId = Number(slotMatch[2])
    if (slotIsHeld(slotId, appts)) throw err(409, 'Cannot delete a slot that is held by a pending or approved appointment.')
    const idx = slots.findIndex((s) => Number(s.id) === slotId && Number(s.doctorId) === doctorId)
    if (idx === -1) throw err(404, 'Slot not found.')
    slots.splice(idx, 1)
    saveSlots(slots)
    return { data: { message: 'Slot deleted' } }
  }

  // APPOINTMENTS
  if (path === '/appointments' && method === 'post') {
    const user = requireRole(['patient'])
    const doctorId = Number(body.doctorId)
    const slotId = Number(body.slotId)
    const reason = String(body.reason || '').trim()
    if (!doctorId || !slotId) throw err(422, 'Doctor and slot are required.')
    if (!reason) throw err(422, 'Reason for visit is required.')
    const doctor = doctors.find((d) => Number(d.id) === doctorId)
    const slot = slots.find((s) => Number(s.id) === slotId && Number(s.doctorId) === doctorId)
    if (!doctor || !slot) throw err(404, 'Doctor or slot not found.')
    if (slotIsHeld(slotId, appts)) throw err(409, 'This slot is no longer available.')
    const appt = {
      id: nextId(appts),
      userId: user.id,
      doctorId,
      slotId,
      reason,
      status: 'PENDING',
      rejectionReason: '',
      createdAt: new Date().toISOString(),
    }
    appts.push(appt)
    saveAppts(appts)
    return { data: enrichAppt(appt, { users, doctors, slots }) }
  }

  if (path === '/appointments/mine' && method === 'get') {
    const user = requireRole(['patient'])
    const mine = appts
      .filter((a) => Number(a.userId) === Number(user.id))
      .map((a) => enrichAppt(a, { users, doctors, slots }))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    return { data: mine }
  }

  const cancelMatch = path.match(/^\/appointments\/(\d+)\/cancel$/)
  if (cancelMatch && method === 'patch') {
    const user = requireAuth()
    const id = Number(cancelMatch[1])
    const idx = appts.findIndex((a) => Number(a.id) === id)
    if (idx === -1) throw err(404, 'Appointment not found.')
    const appt = appts[idx]
    const isOwner = Number(appt.userId) === Number(user.id)
    const isStaff = ['admin', 'staff'].includes(user.role)
    if (!isOwner && !isStaff) throw err(403, 'Forbidden.')
    if (!['PENDING', 'APPROVED'].includes(appt.status)) throw err(409, 'Only pending or approved appointments can be cancelled.')
    const slot = slots.find((s) => Number(s.id) === Number(appt.slotId))
    if (slot && new Date(slot.startsAt) < new Date()) throw err(409, 'Past appointments cannot be cancelled.')
    appts[idx] = { ...appt, status: 'CANCELLED' }
    saveAppts(appts)
    return { data: enrichAppt(appts[idx], { users, doctors, slots }) }
  }

  // ADMIN APPOINTMENTS
  if (path === '/admin/appointments' && method === 'get') {
    requireRole(['admin', 'staff'])
    const status = params.status || body.status
    let list = appts.map((a) => enrichAppt(a, { users, doctors, slots }))
    if (status) list = list.filter((a) => a.status === status)
    list.sort((a, b) => new Date(a.startsAt || a.createdAt) - new Date(b.startsAt || b.createdAt))
    return { data: list }
  }

  const approveMatch = path.match(/^\/admin\/appointments\/(\d+)\/approve$/)
  if (approveMatch && method === 'patch') {
    requireRole(['admin', 'staff'])
    const id = Number(approveMatch[1])
    const idx = appts.findIndex((a) => Number(a.id) === id)
    if (idx === -1) throw err(404, 'Appointment not found.')
    if (appts[idx].status !== 'PENDING') throw err(409, 'Only pending appointments can be approved.')
    appts[idx] = { ...appts[idx], status: 'APPROVED' }
    saveAppts(appts)
    return { data: enrichAppt(appts[idx], { users, doctors, slots }) }
  }

  const rejectMatch = path.match(/^\/admin\/appointments\/(\d+)\/reject$/)
  if (rejectMatch && method === 'patch') {
    requireRole(['admin', 'staff'])
    const id = Number(rejectMatch[1])
    const reason = String(body.reason || '').trim()
    if (!reason) throw err(422, 'Rejection reason is required.')
    const idx = appts.findIndex((a) => Number(a.id) === id)
    if (idx === -1) throw err(404, 'Appointment not found.')
    if (appts[idx].status !== 'PENDING') throw err(409, 'Only pending appointments can be rejected.')
    appts[idx] = { ...appts[idx], status: 'REJECTED', rejectionReason: reason }
    saveAppts(appts)
    return { data: enrichAppt(appts[idx], { users, doctors, slots }) }
  }

  return { data: { message: 'Mock endpoint not implemented', path, method } }
}

export function isMockEnabled() {
  const v = import.meta.env.VITE_USE_MOCK_API
  // Vite may replace the env var with a boolean (false) or keep it as a string ('false').
  // Handle both to avoid mock mode activating when Supabase is configured.
  if (v === false || v === 'false') return false
  if (v === true || v === 'true') return true
  // No explicit setting — only use mock if there's also no Supabase configured.
  return !import.meta.env.VITE_SUPABASE_URL
}
