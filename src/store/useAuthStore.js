import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase, getSession } from '../lib/supabase'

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

// Restore session on load
useAuthStore.subscribe(() => {})
initAuth().then(() => {
  useAuthStore.setState({ hasHydrated: true })
})
