import { create } from 'zustand'
import api from '../api/client'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeDbError, slotTakenError } from '../lib/dbErrors'
import { useAuthStore } from './useAuthStore'

const useSupabase = isSupabaseConfigured()

function mapAppt(a) {
  return {
    id: a.id,
    userId: a.user_id ?? a.userId,
    doctorId: a.doctor_id ?? a.doctorId,
    slotId: a.slot_id ?? a.slotId,
    reason: a.reason || '',
    status: a.status,
    rejectionReason: a.rejection_reason ?? a.rejectionReason ?? '',
    createdAt: a.created_at ?? a.createdAt,
    // enriched fields joined from related tables
    doctorName: a.doctors?.name ?? a.doctorName ?? 'Doctor',
    doctorSpecialty: a.doctors?.specialty ?? a.doctorSpecialty ?? '',
    patientName: a.profiles?.name ?? a.patientName ?? 'Patient',
    patientEmail: a.profiles?.email ?? a.patientEmail ?? '',
    startsAt: a.availability_slots?.starts_at ?? a.startsAt ?? null,
    endsAt: a.availability_slots?.ends_at ?? a.endsAt ?? null,
  }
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
      if (useSupabase) {
        const user = useAuthStore.getState().user
        // Persist APPROVED -> COMPLETED for visits whose date has passed.
        await supabase.rpc('mark_completed_appointments')
        const { data, error } = await supabase
          .from('appointments')
          .select(`*, doctors(name, specialty), availability_slots(starts_at, ends_at)`)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        if (error) throw error
        const mapped = data.map(mapAppt)
        set({ myAppointments: mapped, loading: false })
        return mapped
      }
      const { data } = await api.get('/appointments/mine')
      set({ myAppointments: Array.isArray(data) ? data : [], loading: false })
      return data
    } catch (error) {
      const message = error.message || 'Failed to load appointments.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchPendingRequests: async () => {
    set({ loading: true, error: null })
    try {
      if (useSupabase) {
        await supabase.rpc('mark_completed_appointments')
        const { data, error } = await supabase
          .from('appointments')
          .select(`*, doctors(name, specialty), profiles(name, email), availability_slots(starts_at, ends_at)`)
          .order('created_at', { ascending: true })
        if (error) throw error
        const all = data.map(mapAppt)
        const pending = all.filter((a) => a.status === 'PENDING')
        set({ adminAppointments: all, pendingRequests: pending, loading: false, requestsLoaded: true })
        return pending
      }
      const { data } = await api.get('/admin/appointments', { params: { status: 'PENDING' } })
      const list = Array.isArray(data) ? data : []
      set({ pendingRequests: list, adminAppointments: list, loading: false, requestsLoaded: true })
      return list
    } catch (error) {
      const message = error.message || 'Failed to load requests.'
      set({ error: message, loading: false })
      throw error
    }
  },

  bookAppointment: async (payload) => {
    if (useSupabase) {
      const user = useAuthStore.getState().user
      // Check slot is still free
      const { data: held } = await supabase
        .from('appointments')
        .select('id')
        .eq('slot_id', payload.slotId)
        .in('status', ['PENDING', 'APPROVED'])
        .limit(1)
      if (held && held.length > 0) {
        throw slotTakenError()
      }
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
        .select(`*, doctors(name, specialty), availability_slots(starts_at, ends_at)`)
        .single()
      if (error) throw normalizeDbError(error)
      const mapped = mapAppt(data)
      set((s) => ({ myAppointments: [mapped, ...s.myAppointments] }))
      return mapped
    }
    const { data } = await api.post('/appointments', payload)
    set((s) => ({ myAppointments: [data, ...s.myAppointments] }))
    return data
  },

  cancelAppointment: async (id) => {
    if (useSupabase) {
      const { data, error } = await supabase
        .from('appointments')
        .update({ status: 'CANCELLED' })
        .eq('id', id)
        .select(`*, doctors(name, specialty), availability_slots(starts_at, ends_at)`)
        .single()
      if (error) throw error
      const mapped = mapAppt(data)
      set((s) => ({
        myAppointments: s.myAppointments.map((a) => (Number(a.id) === Number(id) ? mapped : a)),
        pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
        adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? mapped : a)),
      }))
      return mapped
    }
    const { data } = await api.patch(`/appointments/${id}/cancel`)
    set((s) => ({
      myAppointments: s.myAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
      pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
      adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
    }))
    return data
  },

  approveAppointment: async (id) => {
    if (useSupabase) {
      const { data, error } = await supabase
        .from('appointments')
        .update({ status: 'APPROVED' })
        .eq('id', id)
        .select(`*, doctors(name, specialty), profiles(name, email), availability_slots(starts_at, ends_at)`)
        .single()
      if (error) throw error
      const mapped = mapAppt(data)
      set((s) => ({
        pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
        adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? mapped : a)),
      }))
      return mapped
    }
    const { data } = await api.patch(`/admin/appointments/${id}/approve`)
    set((s) => ({
      pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
      adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
    }))
    return data
  },

  rejectAppointment: async (id, reason) => {
    if (useSupabase) {
      const { data, error } = await supabase
        .from('appointments')
        .update({ status: 'REJECTED', rejection_reason: reason })
        .eq('id', id)
        .select(`*, doctors(name, specialty), profiles(name, email), availability_slots(starts_at, ends_at)`)
        .single()
      if (error) throw normalizeDbError(error)
      const mapped = mapAppt(data)
      set((s) => ({
        pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
        adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? mapped : a)),
      }))
      return mapped
    }
    const { data } = await api.patch(`/admin/appointments/${id}/reject`, { reason })
    set((s) => ({
      pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
      adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
    }))
    return data
  },
}))
