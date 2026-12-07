import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { normalizeDbError } from '../lib/dbErrors'
import { displayStatus } from '../lib/appointmentStatus'
import { useAuthStore } from './useAuthStore'

const PATIENT_SELECT = `*, doctors(name, specialty), availability_slots(starts_at, ends_at)`
const STAFF_SELECT = `*, doctors(name, specialty), profiles(name, email), availability_slots(starts_at, ends_at)`

function mapAppt(a) {
  return {
    id: a.id,
    userId: a.user_id,
    doctorId: a.doctor_id,
    slotId: a.slot_id,
    reason: a.reason || '',
    status: a.status,
    rejectionReason: a.rejection_reason ?? '',
    createdAt: a.created_at,
    rescheduledFrom: a.rescheduled_from ?? null,
    // enriched fields joined from related tables
    doctorName: a.doctors?.name ?? 'Doctor',
    doctorSpecialty: a.doctors?.specialty ?? '',
    patientName: a.profiles?.name ?? 'Patient',
    patientEmail: a.profiles?.email ?? '',
    startsAt: a.availability_slots?.starts_at ?? null,
    endsAt: a.availability_slots?.ends_at ?? null,
  }
}

const isPending = (a) => displayStatus(a) === 'PENDING'

export const ADMIN_PAGE_SIZE = 20

// Replace one appointment in every list after a status change.
function applyUpdate(s, id, mapped) {
  const same = (a) => Number(a.id) === Number(id)
  return {
    myAppointments: s.myAppointments.map((a) => (same(a) ? mapped : a)),
    adminAppointments: s.adminAppointments.map((a) => (same(a) ? mapped : a)),
    pendingRequests: s.pendingRequests.filter((a) => !same(a)),
  }
}

async function updateStatus(id, fields, select) {
  const { data, error } = await supabase
    .from('appointments')
    .update(fields)
    .eq('id', id)
    .select(select)
    .single()
  if (error) throw normalizeDbError(error)
  return mapAppt(data)
}

export const useAppointmentStore = create((set, get) => ({
  myAppointments: [],
  pendingRequests: [],
  adminAppointments: [],
  loading: false,
  error: null,
  requestsLoaded: false,
  // Admin Requests page: one server-side page of one status at a time.
  adminTotal: 0,
  statusCounts: {},
  notesById: {},

  clearError: () => set({ error: null }),

  fetchMyAppointments: async () => {
    set({ loading: true, error: null })
    try {
      const user = useAuthStore.getState().user
      const { data, error } = await supabase
        .from('appointments')
        .select(PATIENT_SELECT)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      const mapped = data.map(mapAppt)
      set({ myAppointments: mapped, loading: false })
      return mapped
    } catch (error) {
      set({ error: error.message || 'Failed to load appointments.', loading: false })
      throw error
    }
  },

  // PENDING requests only (the review queue; small by nature). Drives the
  // sidebar badge and dashboard count.
  fetchPendingRequests: async () => {
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select(STAFF_SELECT)
        .eq('status', 'PENDING')
        .order('created_at', { ascending: true })
      if (error) throw error
      const pending = data.map(mapAppt).filter(isPending)
      set({ pendingRequests: pending, requestsLoaded: true })
      return pending
    } catch (error) {
      set({ error: error.message || 'Failed to load requests.' })
      throw error
    }
  },

  // One page of appointments for a status tab ('ALL' for every status).
  // PENDING is oldest-first (a queue); everything else newest-first.
  fetchAdminPage: async ({ status = 'PENDING', page = 0 } = {}) => {
    set({ loading: true, error: null })
    try {
      const from = page * ADMIN_PAGE_SIZE
      let query = supabase
        .from('appointments')
        .select(STAFF_SELECT, { count: 'exact' })
        .order('created_at', { ascending: status === 'PENDING' })
        .range(from, from + ADMIN_PAGE_SIZE - 1)
      if (status !== 'ALL') query = query.eq('status', status)
      const { data, error, count } = await query
      if (error) throw error
      const rows = data.map(mapAppt)
      set({ adminAppointments: rows, adminTotal: count ?? rows.length, loading: false })
      get().fetchNotes(rows.map((a) => a.id)).catch(() => {})
      return rows
    } catch (error) {
      set({ error: error.message || 'Failed to load requests.', loading: false })
      throw error
    }
  },

  fetchStatusCounts: async () => {
    const { data, error } = await supabase.rpc('appointment_status_counts')
    if (error) throw error
    const counts = {}
    for (const row of data ?? []) counts[row.status] = Number(row.total)
    set({ statusCounts: counts })
    return counts
  },

  // Staff-only notes (separate table; patients cannot read it).
  fetchNotes: async (ids) => {
    if (!ids.length) return
    const { data, error } = await supabase
      .from('appointment_notes')
      .select('appointment_id, body, updated_at')
      .in('appointment_id', ids)
    if (error) throw error
    set((s) => {
      const next = { ...s.notesById }
      for (const n of data) next[n.appointment_id] = { body: n.body, updatedAt: n.updated_at }
      return { notesById: next }
    })
  },

  saveNote: async (appointmentId, body) => {
    const { data, error } = await supabase
      .from('appointment_notes')
      .upsert({ appointment_id: appointmentId, body }, { onConflict: 'appointment_id' })
      .select('appointment_id, body, updated_at')
      .single()
    if (error) throw normalizeDbError(error)
    set((s) => ({ notesById: { ...s.notesById, [appointmentId]: { body: data.body, updatedAt: data.updated_at } } }))
  },

  // The database rejects a taken slot (unique index), a past/too-soon slot and
  // a slot/doctor mismatch; normalizeDbError turns those into friendly errors.
  bookAppointment: async (payload) => {
    const user = useAuthStore.getState().user
    const { data, error } = await supabase
      .from('appointments')
      .insert({
        user_id: user.id,
        doctor_id: payload.doctorId,
        slot_id: payload.slotId,
        reason: payload.reason,
        status: 'PENDING',
        rejection_reason: '',
      })
      .select(PATIENT_SELECT)
      .single()
    if (error) throw normalizeDbError(error)
    const mapped = mapAppt(data)
    set((s) => ({ myAppointments: [mapped, ...s.myAppointments] }))
    return mapped
  },

  // Moves a booking to another free slot of the same doctor. The database
  // cancels the old booking and creates a new PENDING one (needs re-approval).
  rescheduleAppointment: async (id, newSlotId) => {
    const { error } = await supabase.rpc('reschedule_appointment', {
      p_appointment_id: Number(id),
      p_new_slot_id: Number(newSlotId),
    })
    if (error) throw normalizeDbError(error)
    return get().fetchMyAppointments()
  },

  cancelAppointment: async (id) => {
    const mapped = await updateStatus(id, { status: 'CANCELLED' }, PATIENT_SELECT)
    set((s) => applyUpdate(s, id, mapped))
    return mapped
  },

  approveAppointment: async (id) => {
    const mapped = await updateStatus(id, { status: 'APPROVED' }, STAFF_SELECT)
    set((s) => applyUpdate(s, id, mapped))
    return mapped
  },

  rejectAppointment: async (id, reason) => {
    const mapped = await updateStatus(id, { status: 'REJECTED', rejection_reason: reason }, STAFF_SELECT)
    set((s) => applyUpdate(s, id, mapped))
    return mapped
  },
}))
