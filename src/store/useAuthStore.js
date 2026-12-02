import { create } from 'zustand'
import { persist } from 'zustand/middleware'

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
      onRehydrateStorage: () => () => {
        useAuthStore.setState({ hasHydrated: true })
      },
    },
  ),
)

const markHydrated = () => useAuthStore.setState({ hasHydrated: true })
const persistApi = useAuthStore.persist

if (persistApi?.hasHydrated()) {
  markHydrated()
} else {
  persistApi?.onFinishHydration(markHydrated)
  // Safety fallback: don't block the UI forever if hydration callback is missed.
  if (typeof window !== 'undefined') {
    window.setTimeout(markHydrated, 1200)
  } else {
    markHydrated()
  }
}

