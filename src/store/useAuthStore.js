import { create } from 'zustand'
import { supabase, getSession, isSupabaseConfigured } from '../lib/supabase'

// Supabase persists and refreshes the session itself; this store only mirrors
// it for React. Nothing here is written to localStorage.

// The profiles row is the source of truth for name and role. Auth metadata is
// editable by the user, so it is never trusted for the role.
async function buildUser(authUser) {
  if (!authUser) return null
  const base = {
    id: authUser.id,
    email: authUser.email,
    name: authUser.user_metadata?.name || authUser.email?.split('@')[0] || 'User',
    role: 'patient',
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('name, email, role')
      .eq('id', base.id)
      .maybeSingle()
    if (error || !data) return base
    return {
      ...base,
      name: data.name || base.name,
      email: data.email || base.email,
      role: data.role || base.role,
    }
  } catch {
    return base
  }
}

// Only the newest applySession call may write: a slow profile lookup for an
// older session (e.g. sign-in immediately followed by sign-out on Register)
// must not overwrite a newer one.
let sessionSeq = 0

// Sync the store with a Supabase session. Returns the resulting user.
export async function applySession(session) {
  const seq = ++sessionSeq
  const authUser = session?.user ?? null
  const user = await buildUser(authUser)
  // Superseded: don't write, but still return the user for *this* session
  // (Login uses it to pick /admin vs /home right after sign-in).
  if (seq !== sessionSeq) return user
  useAuthStore.setState({
    user,
    token: authUser ? session.access_token ?? null : null,
  })
  return user
}

async function initAuth() {
  // Older versions persisted the token/role here; clear the stale copy.
  try { localStorage.removeItem('auth-storage') } catch { /* storage unavailable */ }

  if (!isSupabaseConfigured()) {
    useAuthStore.setState({ hasHydrated: true })
    return
  }

  try {
    const { session } = await getSession()
    await applySession(session)
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Defer: calling Supabase from inside this callback can deadlock the
      // auth client (documented supabase-js caveat).
      setTimeout(() => { applySession(nextSession) }, 0)
    })
  } catch {
    // Network or storage failure: fall through as signed out.
  } finally {
    useAuthStore.setState({ hasHydrated: true })
  }
}

export const useAuthStore = create((set) => ({
  user: null,
  token: null,
  hasHydrated: false,

  setUser: (user) => set({ user }),
  logout: () => set({ user: null, token: null }),
}))

initAuth()
