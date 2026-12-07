import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { useAppointmentStore } from './useAppointmentStore'

// Patient notifications, created by the database when staff approve or reject
// a booking or an unanswered request expires (notify_appointment_status in
// supabase/schema.sql).

function mapNotification(n) {
  return {
    id: n.id,
    kind: n.kind,
    readAt: n.read_at,
    createdAt: n.created_at,
    appointmentId: n.appointment_id,
    doctorName: n.appointments?.doctors?.name ?? 'your doctor',
    startsAt: n.appointments?.availability_slots?.starts_at ?? null,
    rejectionReason: n.appointments?.rejection_reason ?? '',
  }
}

let channel = null

export const useNotificationStore = create((set, get) => ({
  items: [],
  loaded: false,

  fetch: async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*, appointments(rejection_reason, doctors(name), availability_slots(starts_at))')
      .order('created_at', { ascending: false })
      .limit(20)
    if (error) throw error
    set({ items: data.map(mapNotification), loaded: true })
  },

  markAllRead: async () => {
    if (!get().items.some((n) => !n.readAt)) return
    const now = new Date().toISOString()
    set((s) => ({ items: s.items.map((n) => (n.readAt ? n : { ...n, readAt: now })) }))
    const { error } = await supabase.rpc('mark_notifications_read')
    if (error) get().fetch().catch(() => {})
  },

  // Live updates via Supabase Realtime (RLS limits events to the user's own
  // rows). If Realtime is not enabled the bell still refreshes on navigation.
  subscribe: (userId) => {
    if (channel || !userId) return
    channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          get().fetch().catch(() => {})
          // The notification means an appointment's status changed: refresh
          // the list too, or My Appointments would still show the old status.
          useAppointmentStore.getState().fetchMyAppointments().catch(() => {})
        },
      )
      .subscribe()
  },

  unsubscribe: () => {
    if (channel) supabase.removeChannel(channel)
    channel = null
    set({ items: [], loaded: false })
  },
}))
