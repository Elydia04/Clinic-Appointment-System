import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'

export default function PublicOnlyRoute() {
  const { token, user } = useAuthStore()
  if (!token) return <Outlet />

  const role = user?.role
  const to = role === 'admin' || role === 'staff' ? '/admin' : '/home'
  return <Navigate to={to} replace />
}
