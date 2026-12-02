import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase, getSession, isSupabaseConfigured } from '../lib/supabase'

function mapUser(u) {
  if (!u) return null
  return {
    id: u.id,
    email: u.email,
    name: u.user_metadata?.name || u.email?.split('@')[0] || 'User',
    role: u.user_metadata?.role || 'patient',
  }
}

// The profiles row is the source of truth for name and role; auth metadata is
// only a fallback. This keeps the signed-in user from reverting on reload.
async function buildUser(authUser) {
  const base = mapUser(authUser)
  if (!base) return null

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

async function applySession(session) {
  const authUser = session?.user
  const user = await buildUser(authUser)
  useAuthStore.setState({
    user,
    token: authUser ? session.access_token ?? null : null,
  })
}

async function initAuth() {
  if (!isSupabaseConfigured()) {
    useAuthStore.setState({ hasHydrated: true })
    return
  }

  try {
    const { session } = await getSession()
    await applySession(session)
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      applySession(nextSession)
    })
  } catch {
    // Keep any persisted session if the network is unavailable.
  } finally {
    useAuthStore.setState({ hasHydrated: true })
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
