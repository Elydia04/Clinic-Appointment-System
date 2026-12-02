import { Link } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import Button from '../../components/Button'

export default function NotFound() {
  const { token, user } = useAuthStore()
  const home = token ? (user?.role === 'admin' || user?.role === 'staff' ? '/admin' : '/home') : '/login'

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-muted px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-clinic-700">404</p>
        <h1 className="mt-2 text-3xl font-semibold text-text">Page not found</h1>
        <p className="mt-3 text-sm text-text-muted">
          The page you requested does not exist or may have been moved.
        </p>
        <Link to={home} className="mt-6 inline-block">
          <Button>Go to {token ? 'dashboard' : 'sign in'}</Button>
        </Link>
      </div>
    </div>
  )
}
