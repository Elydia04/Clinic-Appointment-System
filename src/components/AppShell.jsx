import {
  CalendarBlank,
  CalendarCheck,
  CaretDown,
  House,
  SignOut,
  SquaresFour,
  Stethoscope,
  UserCircle,
  Users,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'

const iconMap = {
  Home: House,
  Doctors: Stethoscope,
  'My Appointments': CalendarCheck,
  Profile: UserCircle,
  Dashboard: SquaresFour,
  Requests: CalendarBlank,
  'Manage Doctors': Users,
  Schedule: CalendarCheck,
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  const initials = (user?.name || 'User')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  useEffect(() => {
    setOpen(false)
    setShowLogoutConfirm(false)
  }, [location.pathname])

  useEffect(() => {
    if (!open && !showLogoutConfirm) return
    const onPointerDown = (e) => {
      if (open && !menuRef.current?.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setShowLogoutConfirm(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, showLogoutConfirm])

  const profilePath = user?.role === 'patient' ? '/profile' : '/admin'

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            setShowLogoutConfirm(false)
            setOpen((v) => !v)
          }}
          className="flex items-center gap-2.5 rounded-2xl border border-border bg-white px-2.5 py-2 shadow-sm transition hover:border-clinic-200 hover:bg-clinic-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-clinic-500"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-clinic-100 text-xs font-semibold text-clinic-800">
            {initials || 'U'}
          </div>
          <div className="hidden text-left sm:block">
            <p className="max-w-[140px] truncate text-sm font-medium text-text">{user?.name || 'User'}</p>
            <p className="text-xs capitalize text-text-muted">{user?.role}</p>
          </div>
          <CaretDown
            size={14}
            weight="bold"
            className={`text-text-muted transition ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 z-30 mt-2 w-60 origin-top-right rounded-2xl border border-border bg-white p-2 shadow-[0_20px_50px_rgba(15,23,42,0.12)] animate-scale-in"
          >
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold text-text">{user?.name || 'User'}</p>
              <p className="truncate text-xs text-text-muted">{user?.email || 'Signed in'}</p>
            </div>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                navigate(profilePath)
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-text transition hover:bg-slate-100"
            >
              <UserCircle size={18} weight="duotone" className="text-clinic-700" />
              {user?.role === 'patient' ? 'Profile' : 'Dashboard'}
            </button>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                setShowLogoutConfirm(true)
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              <SignOut size={18} weight="bold" />
              Log out
            </button>
          </div>
        )}
      </div>

      {showLogoutConfirm &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm animate-fade-in" onClick={() => setShowLogoutConfirm(false)}>
            <div
              className="w-full max-w-sm rounded-2xl border border-border bg-white p-6 shadow-[0_30px_80px_rgba(15,23,42,0.2)] animate-scale-in"
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-title"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="logout-title" className="text-lg font-semibold text-text">Log out?</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">You’ll need to sign in again to access your account.</p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-medium text-text transition hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLogoutConfirm(false)
                    setOpen(false)
                    onLogout()
                  }}
                  className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
                >
                  Log out
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

export default function AppShell({ navItems, title }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const activeItem =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) || navItems[0]

  const initials = (user?.name || 'User')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(20,184,166,0.08),_transparent_32%),linear-gradient(to_bottom,_#f8fafc,_#f1f5f9)] text-text">
      <div className="flex min-h-screen w-full">
        <aside className="hidden w-72 shrink-0 flex-col border-r border-border/70 bg-white/80 px-5 py-6 backdrop-blur lg:flex">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-clinic-600 text-sm font-bold text-white shadow-sm">
              CA
            </div>
            <div>
              <p className="text-sm font-semibold text-text">Clinic Appointment</p>
              <p className="text-xs text-text-muted">Care management</p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl bg-clinic-50 p-4 ring-1 ring-clinic-100">
            <p className="text-xs font-semibold uppercase tracking-wide text-clinic-700">
              Quick tip
            </p>
            <p className="mt-2 text-sm leading-6 text-clinic-900">
              {user?.role === 'patient'
                ? 'Need care soon? Browse doctors to see available slots and request a visit.'
                : 'Review pending requests first to keep today’s schedule on track.'}
            </p>
          </div>

          <nav className="mt-6 flex flex-1 flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = iconMap[item.label] || SquaresFour
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-clinic-600 text-white shadow-sm shadow-clinic-600/20'
                        : 'text-text-muted hover:bg-slate-100 hover:text-text'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={19}
                        weight={isActive ? 'fill' : 'duotone'}
                        className={isActive ? 'text-white' : 'text-clinic-700'}
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </nav>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Today</p>
            <p className="mt-2 text-sm font-medium text-text">
              {new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </p>
            <p className="mt-1 text-xs leading-5 text-text-muted">
              {user?.role === 'patient'
                ? 'Check your appointments for the latest status updates.'
                : 'Keep doctor availability current for accurate booking.'}
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-border/70 bg-white/75 px-4 py-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clinic-700">
                  {title}
                </p>
                <h1 className="mt-1 truncate text-xl font-semibold tracking-tight text-text sm:text-2xl">
                  {activeItem?.label || title}
                </h1>
              </div>

              <UserMenu user={user} onLogout={handleLogout} />
            </div>

            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {navItems.map((item) => {
                const Icon = iconMap[item.label] || SquaresFour
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                        isActive
                          ? 'bg-clinic-600 text-white'
                          : 'bg-white text-text-muted ring-1 ring-border hover:text-text'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon size={16} weight={isActive ? 'fill' : 'duotone'} />
                        {item.label}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div key={location.pathname} className="w-full animate-page-enter">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
