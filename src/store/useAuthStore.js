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

let suppressNextAuthChange = false

async function initAuth() {
  if (isSupabaseConfigured()) {
    const { user } = await getSession()
    if (user) {
      useAuthStore.setState({ user: mapUser(user), token: user.id, hasHydrated: true })
    } else {
      useAuthStore.setState({ hasHydrated: true })
    }
    supabase.auth.onAuthStateChange((_event, session) => {
      if (suppressNextAuthChange) {
        suppressNextAuthChange = false
        return
      }
      const u = session?.user
      useAuthStore.setState({ user: u ? mapUser(u) : null, token: u?.id ?? null })
    })
    return
  }
  // Mock mode: restore hydration fallback with safety timeout
  const persistApi = useAuthStore.persist
  if (persistApi?.hasHydrated()) {
    useAuthStore.setState({ hasHydrated: true })
  } else {
    persistApi?.onFinishHydration(() => useAuthStore.setState({ hasHydrated: true }))
    if (typeof window !== 'undefined') {
      window.setTimeout(() => useAuthStore.setState({ hasHydrated: true }), 1200)
    } else {
      useAuthStore.setState({ hasHydrated: true })
    }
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

      suppressNextAuthChange: () => {
        suppressNextAuthChange = true
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token }),
      onRehydrateStorage: () => () => {
        // Don't auto-set hasHydrated here - initAuth handles it
      },
    },
  ),
)

initAuth()