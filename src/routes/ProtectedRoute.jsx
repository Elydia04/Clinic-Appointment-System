import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import Loader from '../components/Loader'

export default function ProtectedRoute() {
  const { token, hasHydrated } = useAuthStore((state) => state)

  // Wait for auth to fully restore before making a redirect decision.
  // Without this, Supabase's async session restore causes a redirect loop.
  if (!hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted">
        <Loader label="Please Wait" />
      </div>
    )
  }

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
