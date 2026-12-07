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

export const useAppointmentStore = create((set) => ({
  myAppointments: [],
  pendingRequests: [],
  adminAppointments: [],
  loading: false,
  error: null,
  requestsLoaded: false,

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

  fetchPendingRequests: async () => {
    set({ loading: true, error: null })
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select(STAFF_SELECT)
        .order('created_at', { ascending: true })
      if (error) throw error
      const all = data.map(mapAppt)
      const pending = all.filter(isPending)
      set({ adminAppointments: all, pendingRequests: pending, loading: false, requestsLoaded: true })
      return pending
    } catch (error) {
      set({ error: error.message || 'Failed to load requests.', loading: false })
      throw error
    }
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
