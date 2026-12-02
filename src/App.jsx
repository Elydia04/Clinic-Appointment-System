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
import Doctors from './pages/patient/Doctors'
import DoctorProfile from './pages/patient/DoctorProfile'
import Book from './pages/patient/Book'
import MyAppointments from './pages/patient/MyAppointments'
import Profile from './pages/patient/Profile'
import Dashboard from './pages/admin/Dashboard'
import ManageDoctors from './pages/admin/ManageDoctors'
import ManageSchedule from './pages/admin/ManageSchedule'
import Requests from './pages/admin/Requests'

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
              <Route path="/doctors" element={<Doctors />} />
              <Route path="/doctors/:id" element={<DoctorProfile />} />
              <Route path="/book/:doctorId" element={<Book />} />
              <Route path="/appointments" element={<MyAppointments />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/" element={<Navigate to="/home" replace />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allowedRoles={['admin', 'staff']} redirectTo="/home" />}>
            <Route element={<AppShell navItems={adminNav} title="Admin Portal" />}>
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/admin/doctors" element={<ManageDoctors />} />
              <Route path="/admin/schedule" element={<ManageSchedule />} />
              <Route path="/admin/requests" element={<Requests />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
