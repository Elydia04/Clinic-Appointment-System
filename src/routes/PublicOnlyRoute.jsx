import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import Loader from '../components/Loader'

export default function PublicOnlyRoute() {
  const { token, user, hasHydrated } = useAuthStore()

  if (!hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted">
        <Loader label="Please Wait" />
      </div>
    )
  }

  if (!token) return <Outlet />

  const role = user?.role
  const to = role === 'admin' || role === 'staff' ? '/admin' : '/home'
  return <Navigate to={to} replace />
}
