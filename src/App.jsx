import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import Loader from './components/Loader'
import { ToastViewport } from './components/Toast'
import ProtectedRoute from './routes/ProtectedRoute'
import PublicOnlyRoute from './routes/PublicOnlyRoute'
import RoleRoute from './routes/RoleRoute'
import { useAuthStore } from './store/useAuthStore'

// Pages are split per route so the first load stays small.
const Login = lazy(() => import('./pages/public/Login'))
const Register = lazy(() => import('./pages/public/Register'))
const NotFound = lazy(() => import('./pages/public/NotFound'))
const Home = lazy(() => import('./pages/patient/Home'))
const Doctors = lazy(() => import('./pages/patient/Doctors'))
const DoctorProfile = lazy(() => import('./pages/patient/DoctorProfile'))
const Book = lazy(() => import('./pages/patient/Book'))
const MyAppointments = lazy(() => import('./pages/patient/MyAppointments'))
const Profile = lazy(() => import('./pages/patient/Profile'))
const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
const ManageDoctors = lazy(() => import('./pages/admin/ManageDoctors'))
const ManageSchedule = lazy(() => import('./pages/admin/ManageSchedule'))
const Requests = lazy(() => import('./pages/admin/Requests'))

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

function PageFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-muted">
      <Loader label="Loading" />
    </div>
  )
}

export default function App() {
  const hasHydrated = useAuthStore((s) => s.hasHydrated)

  if (!hasHydrated) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-muted">
        <Loader label="Please Wait" />
      </div>
    )
  }

  return (
    <BrowserRouter>
      <ToastViewport />
      <Suspense fallback={<PageFallback />}>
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
      </Suspense>
    </BrowserRouter>
  )
}
