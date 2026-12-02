/**
 * Local mock API for personal project/testing (no backend required).
 * Persists mock users in localStorage so created accounts can log in later.
 */
import { useAuthStore } from '../store/useAuthStore'

const STORAGE_KEY = 'cas-mock-users'

const DEFAULT_TEST_PASSWORD = 'ClinicTest!2026'

const SEED_ACCOUNTS = [
  { id: 1, name: 'Patient Test', email: 'patient@clinic.test', password: DEFAULT_TEST_PASSWORD, role: 'patient', phone: '555-0101' },
  { id: 2, name: 'Admin Test', email: 'admin@clinic.test', password: DEFAULT_TEST_PASSWORD, role: 'admin', phone: '555-0102' },
  { id: 3, name: 'Staff Test', email: 'staff@clinic.test', password: DEFAULT_TEST_PASSWORD, role: 'staff', phone: '555-0103' },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))
const sanitize = ({ password: _p, ...u }) => u

function loadUsers() {
  if (typeof window === 'undefined') return [...SEED_ACCOUNTS]
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ACCOUNTS))
      return [...SEED_ACCOUNTS]
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) throw new Error('invalid')
    // Ensure seed accounts exist and keep their test password current.
    const merged = [...parsed]
    for (const seed of SEED_ACCOUNTS) {
      const idx = merged.findIndex((u) => u.email.toLowerCase() === seed.email.toLowerCase())
      if (idx === -1) {
        merged.push(seed)
      } else {
        merged[idx] = { ...seed, ...merged[idx], password: seed.password, role: seed.role }
      }
    }
    saveUsers(merged)
    return merged
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ACCOUNTS))
    return [...SEED_ACCOUNTS]
  }
}

function saveUsers(users) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
  }
}

export async function mockRequest(config) {
  await delay()
  const { url = '', method = 'get', data } = config
  const body = typeof data === 'string' ? JSON.parse(data) : data || {}
  const users = loadUsers()

  if (url.includes('/auth/login') && method === 'post') {
    const email = String(body.email || '').toLowerCase().trim()
    const acct = users.find((a) => a.email.toLowerCase() === email && a.password === body.password)
    if (!acct) {
      const err = new Error('Invalid credentials')
      err.response = { status: 401, data: { message: 'Invalid email or password.' } }
      throw err
    }
    return { data: { user: sanitize(acct), token: `mock-token-${acct.role}-${acct.id}` } }
  }

  if (url.includes('/auth/register') && method === 'post') {
    const email = String(body.email || '').toLowerCase().trim()
    if (users.some((a) => a.email.toLowerCase() === email)) {
      const err = new Error('Email taken')
      err.response = { status: 422, data: { message: 'Email already used.' } }
      throw err
    }
    const next = {
      id: Math.max(0, ...users.map((u) => Number(u.id) || 0)) + 1,
      name: String(body.name || '').trim(),
      email,
      password: String(body.password || ''),
      role: 'patient',
      phone: '',
    }
    users.push(next)
    saveUsers(users)
    return { data: { user: sanitize(next), message: 'Account created' } }
  }

  if (url.includes('/users/me')) {
    const user = useAuthStore.getState().user
    return { data: user }
  }

  return { data: { message: 'Mock endpoint not implemented', url, method } }
}

export function isMockEnabled() {
  const v = import.meta.env.VITE_USE_MOCK_API
  if (v === 'false') return false
  // Default to true for this personal project when no backend is configured.
  return v === 'true' || !import.meta.env.VITE_API_URL
}
