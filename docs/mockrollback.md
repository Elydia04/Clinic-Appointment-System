# Mock Rollback Guide

Instructions for re-adding the mock API as an offline fallback after Supabase is the primary backend.

The goal is: **Supabase when online, mock when offline or no credentials**.

---

## What was removed

- `src/api/mock.js` — the entire mock API
- `VITE_USE_MOCK_API` env var from `.env.local`, `.env.example`, and Vercel
- All mock imports and fallback logic from `client.js`, `useAuthStore.js`, `Login.jsx`, `Register.jsx`
- The `isMockEnabled()` and `isSupabaseConfigured()` checks throughout stores and pages

---

## Step 1 — Restore `src/api/mock.js`

Copy the full mock file back from git history:

```bash
git show HEAD~5:src/api/mock.js > src/api/mock.js
```

Or find the exact commit hash where it was deleted:

```bash
git log --oneline --diff-filter=D -- src/api/mock.js
```

Then restore it:

```bash
git show <commit-hash>^:src/api/mock.js > src/api/mock.js
```

---

## Step 2 — Fix `isMockEnabled()` in `mock.js`

The old version had a bug where `VITE_USE_MOCK_API=false` didn't work because Vite compiles env vars to booleans at build time. Replace the function at the bottom of `mock.js` with this fixed version:

```js
export function isMockEnabled() {
  const v = import.meta.env.VITE_USE_MOCK_API
  // Vite may replace with boolean false or string 'false' — handle both
  if (v === false || v === 'false') return false
  if (v === true || v === 'true') return true
  // No explicit setting — use mock only if Supabase is not configured
  return !import.meta.env.VITE_SUPABASE_URL
}
```

---

## Step 3 — Restore `src/api/client.js`

```js
import axios from 'axios'
import { useAuthStore } from '../store/useAuthStore'
import { isMockEnabled, mockRequest } from './mock'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const useMock = isMockEnabled()
const useSupabase = isSupabaseConfigured()

const api = axios.create({
  baseURL: useSupabase ? undefined : (import.meta.env.VITE_API_URL || '/api'),
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  if (useMock) return config
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

if (useMock) {
  api.interceptors.request.use((config) => {
    config.adapter = () =>
      mockRequest(config).then((res) => ({
        ...res, status: 200, statusText: 'OK', headers: {}, config,
      }))
    return config
  })
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      if (window.location.pathname !== '/login') window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)

export { supabase, useSupabase, useMock }
export default api
```

---

## Step 4 — Update each Zustand store

In `useDoctorStore.js` and `useAppointmentStore.js`, the stores already have both Supabase and mock/API paths. They use `isSupabaseConfigured()` to decide which one to call — this already works correctly. No changes needed here as long as `isMockEnabled()` and `isSupabaseConfigured()` are importable again.

---

## Step 5 — Restore `src/store/useAuthStore.js`

Add back the mock hydration fallback for when Supabase is not configured:

```js
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isSupabaseConfigured, supabase, getSession } from '../lib/supabase'

function mapUser(u) {
  if (!u) return null
  return {
    id: u.id,
    email: u.email,
    name: u.user_metadata?.name || u.email?.split('@')[0] || 'User',
    role: u.user_metadata?.role || 'patient',
  }
}

async function initAuth() {
  if (isSupabaseConfigured()) {
    const { user } = await getSession()
    if (user) {
      useAuthStore.setState({ user: mapUser(user), token: user.id, hasHydrated: true })
    } else {
      useAuthStore.setState({ hasHydrated: true })
    }
    supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user
      useAuthStore.setState({ user: u ? mapUser(u) : null, token: u?.id ?? null })
    })
    return
  }
  // Mock mode — restore from persisted localStorage
  const persistApi = useAuthStore.persist
  if (persistApi?.hasHydrated()) {
    useAuthStore.setState({ hasHydrated: true })
  } else {
    persistApi?.onFinishHydration(() => useAuthStore.setState({ hasHydrated: true }))
    setTimeout(() => useAuthStore.setState({ hasHydrated: true }), 1200)
  }
}

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      hasHydrated: false,
      login: ({ user, token }) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token }),
    },
  ),
)

initAuth()
```

---

## Step 6 — Restore `Login.jsx` mock fallback

Inside `onSubmit`, after the Supabase sign-in fails with an auth error, add the mock fallback (dev only):

```js
const isAuthError = error && (
  error.message?.toLowerCase().includes('invalid login') ||
  error.message?.toLowerCase().includes('invalid credentials') ||
  error.status === 400
)

if (isAuthError && import.meta.env.DEV) {
  try {
    const { data: mockData } = await mockRequest({ method: 'post', url: '/auth/login', data: form })
    user = mockData.user
    token = mockData.token
    role = mockData.user?.role
  } catch {
    throw error
  }
}
```

Also show the test accounts hint on the login page when in dev mode:

```jsx
{import.meta.env.DEV && (
  <div className="mb-5 rounded-2xl border border-clinic-200 bg-clinic-50/80 px-4 py-3 text-xs text-clinic-900">
    <p className="font-semibold text-clinic-800">Test accounts (local dev)</p>
    <div className="mt-2 space-y-1 font-mono text-[11px] text-clinic-800">
      <p>patient@clinic.test / ClinicTest!2026</p>
      <p>admin@clinic.test / ClinicTest!2026</p>
      <p>staff@clinic.test / ClinicTest!2026</p>
    </div>
  </div>
)}
```

---

## Step 7 — Update `.env.example`

```env
# Supabase credentials
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here

# Set to true to use local mock instead of Supabase (offline dev)
VITE_USE_MOCK_API=false
```

For local offline dev, copy `.env.example` to `.env.local` and set `VITE_USE_MOCK_API=true`.

---

## Step 8 — Verify Vercel env vars

Make sure Vercel has `VITE_USE_MOCK_API=false` set so production never uses mock.

---

## Test checklist after rollback

- [ ] `npm run dev` with no `.env.local` → mock mode active, test accounts work
- [ ] `npm run dev` with Supabase env vars → Supabase mode, real accounts work
- [ ] Mock test accounts: `patient@clinic.test`, `admin@clinic.test`, `staff@clinic.test` / `ClinicTest!2026`
- [ ] Supabase account login works
- [ ] Doctors load in both modes
- [ ] Booking works in both modes
- [ ] Vercel production uses Supabase only
