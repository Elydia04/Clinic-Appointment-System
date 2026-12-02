import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import Loader from './components/Loader'
import { ToastViewport } from './components/Toast'
import ProtectedRoute from './routes/ProtectedRoute'
import PublicOnlyRoute from './routes/PublicOnlyRoute'
import RoleRoute from './routes/RoleRoute'
import { useAuthStore } from './store/useAuthStore'
import Login from './pages/public/Login'
import Register from './pages/public/Register'
import NotFound from './pages/public/NotFound'
import Home from './pages/patient/Home'
import PlaceholderPage from './pages/patient/PlaceholderPage'
import Dashboard from './pages/admin/Dashboard'

const patientNav = [
  { to: '/home', label: 'Home', end: true },
  { to: '/doctors', label: 'Doctors' },
  { to: '/appointments', label: 'My Appointments' },
  { to: '/profile', label: 'Profile' },
]

const adminNav = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/doctors', label: 'Doctors' },
  { to: '/admin/schedule', label: 'Schedule' },
  { to: '/admin/requests', label: 'Requests' },
]

export default function App() {
  const hasHydrated = useAuthStore((s) => s.hasHydrated)

  if (!hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted">
        <Loader label="Please Wait" />
      </div>
    )
  }

  return (
    <BrowserRouter>
      <ToastViewport />
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<RoleRoute allowedRoles={['patient']} redirectTo="/admin" />}>
            <Route element={<AppShell navItems={patientNav} title="Patient Portal" />}>
              <Route path="/home" element={<Home />} />
              <Route path="/doctors" element={<PlaceholderPage title="Doctors" description="Browse doctors and view their profiles and availability." />} />
              <Route path="/doctors/:id" element={<PlaceholderPage title="Doctor Profile" description="Doctor details and available slots will appear here." />} />
              <Route path="/book/:doctorId" element={<PlaceholderPage title="Book Appointment" description="Select a slot, add a reason, and confirm your booking." />} />
              <Route path="/appointments" element={<PlaceholderPage title="My Appointments" description="Upcoming and past appointments with status and cancellation." />} />
              <Route path="/profile" element={<PlaceholderPage title="My Profile" description="View and update your personal information." />} />
              <Route path="/" element={<Navigate to="/home" replace />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allowedRoles={['admin', 'staff']} redirectTo="/home" />}>
            <Route element={<AppShell navItems={adminNav} title="Admin Portal" />}>
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/admin/doctors" element={<PlaceholderPage title="Manage Doctors" description="Add, edit, or remove doctors." />} />
              <Route path="/admin/schedule" element={<PlaceholderPage title="Manage Availability" description="Set and update doctor schedules and slots." />} />
              <Route path="/admin/requests" element={<PlaceholderPage title="Appointment Requests" description="Review pending appointments and approve or reject them." />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
