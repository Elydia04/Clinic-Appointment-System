import { Bell, CalendarCheck, CalendarX, ClockCountdown } from '@phosphor-icons/react'
import { formatDistanceToNow } from 'date-fns'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useNotificationStore } from '../store/useNotificationStore'

const KIND = {
  APPROVED: { icon: CalendarCheck, color: 'bg-emerald-50 text-emerald-700', title: 'Appointment approved' },
  REJECTED: { icon: CalendarX, color: 'bg-red-50 text-red-700', title: 'Appointment not approved' },
  EXPIRED: { icon: ClockCountdown, color: 'bg-orange-50 text-orange-700', title: 'Request expired' },
}

function describe(n) {
  const when = n.startsAt
    ? new Date(n.startsAt).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'your visit'
  if (n.kind === 'APPROVED') return `Your visit with ${n.doctorName} on ${when} is confirmed.`
  if (n.kind === 'REJECTED') return `Your request with ${n.doctorName} on ${when} was declined${n.rejectionReason ? `: ${n.rejectionReason}` : '.'}`
  return `Your request with ${n.doctorName} on ${when} wasn't reviewed in time. Please book another slot.`
}

export default function NotificationBell({ userId }) {
  const { items, fetch, markAllRead, subscribe, unsubscribe } = useNotificationStore()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  // Refresh on every page change; live updates arrive via Realtime.
  useEffect(() => { fetch().catch(() => {}) }, [fetch, location.pathname])

  useEffect(() => {
    subscribe(userId)
    return () => unsubscribe()
  }, [userId, subscribe, unsubscribe])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const unread = items.filter((n) => !n.readAt).length

  const toggle = () => {
    const next = !open
    setOpen(next)
    // Opening the panel counts as seeing them.
    if (next && unread > 0) markAllRead().catch(() => {})
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-white text-text-muted shadow-sm transition hover:border-clinic-200 hover:bg-clinic-50/40 hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-clinic-500"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      >
        <Bell size={20} weight={unread > 0 ? 'fill' : 'duotone'} className={unread > 0 ? 'text-clinic-700' : ''} aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white ring-2 ring-white tabular-nums" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-border bg-white p-2 shadow-[0_20px_50px_rgba(15,23,42,0.12)] animate-scale-in"
        >
          <p className="px-3 py-2 text-sm font-semibold text-text">Notifications</p>
          <div className="my-1 h-px bg-border" />
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-text-muted">No notifications yet. You'll hear here when staff review your requests.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {items.map((n) => {
                const kind = KIND[n.kind] ?? KIND.APPROVED
                const Icon = kind.icon
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => { setOpen(false); navigate('/appointments') }}
                      className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
                    >
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${kind.color}`}>
                        <Icon size={16} weight="duotone" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-medium text-text">
                          {kind.title}
                          {!n.readAt && <span className="h-2 w-2 rounded-full bg-clinic-500" aria-label="unread" />}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-text-muted">{describe(n)}</span>
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
