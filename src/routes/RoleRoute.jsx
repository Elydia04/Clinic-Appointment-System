import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'

export default function RoleRoute({ allowedRoles, redirectTo = '/home' }) {
  const user = useAuthStore((state) => state.user)
  const role = user?.role

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to={redirectTo} replace />
  }

  return <Outlet />
}
