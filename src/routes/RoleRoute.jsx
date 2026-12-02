import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import Loader from '../components/Loader'

export default function RoleRoute({ allowedRoles, redirectTo = '/home' }) {
  const { user, hasHydrated } = useAuthStore((state) => state)
  const role = user?.role

  // Wait for auth to fully restore before making a redirect decision.
  // Without this, role is undefined during Supabase session restore
  // and patients get bounced to /admin incorrectly.
  if (!hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted">
        <Loader label="Please Wait" />
      </div>
    )
  }

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to={redirectTo} replace />
  }

  return <Outlet />
}
