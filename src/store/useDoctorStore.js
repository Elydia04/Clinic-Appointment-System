import { create } from 'zustand'
import api from '../api/client'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeDbError } from '../lib/dbErrors'

const useSupabase = isSupabaseConfigured()

// Map Supabase snake_case to camelCase used throughout the app
function mapDoctor(d) {
  return {
    id: d.id,
    name: d.name,
    specialty: d.specialty,
    bio: d.bio || '',
    avatarUrl: d.avatar_url || '',
  }
}

function mapSlot(s) {
  return {
    id: s.id,
    doctorId: s.doctor_id,
    startsAt: s.starts_at,
    endsAt: s.ends_at,
    isBooked: s.is_booked ?? false,
  }
}

function findOverlap(slots, doctorId, startsAt, endsAt, ignoreId = null) {
  const start = new Date(startsAt).getTime()
  const end = new Date(endsAt).getTime()
  return slots.some((slot) => {
    if (Number(slot.doctorId) !== Number(doctorId)) return false
    if (ignoreId != null && Number(slot.id) === Number(ignoreId)) return false
    const slotStart = new Date(slot.startsAt).getTime()
    const slotEnd = new Date(slot.endsAt).getTime()
    return start < slotEnd && end > slotStart
  })
}

function overlapError() {
  const err = new Error('This slot overlaps an existing slot for this doctor.')
  err.response = {
    status: 422,
    data: { message: err.message },
  }
  return err
}

export const useDoctorStore = create((set, get) => ({
  doctors: [],
  selectedDoctor: null,
  availability: [],
  loading: false,
  error: null,
  availabilityError: null,

  clearError: () => set({ error: null }),

  fetchDoctors: async () => {
    set({ loading: true, error: null })
    try {
      if (useSupabase) {
        const { data, error } = await supabase.from('doctors').select('*').order('name')
        if (error) throw error
        set({ doctors: data.map(mapDoctor), loading: false })
        return data.map(mapDoctor)
      }
      const { data } = await api.get('/doctors')
      set({ doctors: Array.isArray(data) ? data : [], loading: false })
      return data
    } catch (error) {
      const message = error.message || 'Failed to load doctors.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchDoctor: async (id) => {
    set({ loading: true, error: null })
    try {
      if (useSupabase) {
        const { data, error } = await supabase.from('doctors').select('*').eq('id', id).single()
        if (error) throw error
        const mapped = mapDoctor(data)
        set({ selectedDoctor: mapped, loading: false })
        return mapped
      }
      const { data } = await api.get(`/doctors/${id}`)
      set({ selectedDoctor: data, loading: false })
      return data
    } catch (error) {
      const message = error.message || 'Failed to load doctor.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchAvailability: async (doctorId) => {
    set({ loading: true, availabilityError: null })
    try {
      if (useSupabase) {
        // Get slots for this doctor
        const { data: slots, error: slotsErr } = await supabase
          .from('availability_slots')
          .select('*')
          .eq('doctor_id', doctorId)
          .order('starts_at')
        if (slotsErr) throw slotsErr

        // Check which slots are held (PENDING or APPROVED appointment)
        const slotIds = slots.map((s) => s.id)
        let heldIds = new Set()
        if (slotIds.length > 0) {
          const { data: appts } = await supabase
            .from('appointments')
            .select('slot_id')
            .in('slot_id', slotIds)
            .in('status', ['PENDING', 'APPROVED'])
          if (appts) heldIds = new Set(appts.map((a) => a.slot_id))
        }

        const mapped = slots.map((s) => ({ ...mapSlot(s), isBooked: heldIds.has(s.id) }))
        set({ availability: mapped, loading: false })
        return mapped
      }
      const { data } = await api.get(`/doctors/${doctorId}/availability`)
      set({ availability: Array.isArray(data) ? data : [], loading: false })
      return data
    } catch (error) {
      const message = error.message || 'Failed to load availability.'
      set({ availabilityError: message, loading: false })
      throw error
    }
  },

  createDoctor: async (payload) => {
    if (useSupabase) {
      const { data, error } = await supabase
        .from('doctors')
        .insert({ name: payload.name, specialty: payload.specialty, bio: payload.bio || '', avatar_url: payload.avatarUrl || '' })
        .select()
        .single()
      if (error) throw error
      const mapped = mapDoctor(data)
      set((s) => ({ doctors: [...s.doctors, mapped] }))
      return mapped
    }
    const { data } = await api.post('/doctors', payload)
    set((s) => ({ doctors: [...s.doctors, data] }))
    return data
  },

  updateDoctor: async (id, payload) => {
    if (useSupabase) {
      const { data, error } = await supabase
        .from('doctors')
        .update({ name: payload.name, specialty: payload.specialty, bio: payload.bio || '', avatar_url: payload.avatarUrl || '' })
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      const mapped = mapDoctor(data)
      set((s) => ({
        doctors: s.doctors.map((d) => (Number(d.id) === Number(id) ? mapped : d)),
        selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? mapped : s.selectedDoctor,
      }))
      return mapped
    }
    const { data } = await api.put(`/doctors/${id}`, payload)
    set((s) => ({
      doctors: s.doctors.map((d) => (Number(d.id) === Number(id) ? data : d)),
      selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? data : s.selectedDoctor,
    }))
    return data
  },

  deleteDoctor: async (id) => {
    if (useSupabase) {
      // Check for upcoming PENDING/APPROVED appointments
      const { data: appts } = await supabase
        .from('appointments')
        .select('id')
        .eq('doctor_id', id)
        .in('status', ['PENDING', 'APPROVED'])
        .limit(1)
      if (appts && appts.length > 0) {
        const err = new Error('Cannot delete a doctor with upcoming pending or approved appointments.')
        err.response = { status: 409, data: { message: err.message } }
        throw err
      }
      const { error } = await supabase.from('doctors').delete().eq('id', id)
      if (error) throw normalizeDbError(error)
      set((s) => ({
        doctors: s.doctors.filter((d) => Number(d.id) !== Number(id)),
        selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? null : s.selectedDoctor,
      }))
      return
    }
    await api.delete(`/doctors/${id}`)
    set((s) => ({
      doctors: s.doctors.filter((d) => Number(d.id) !== Number(id)),
      selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? null : s.selectedDoctor,
    }))
  },

  createSlot: async (doctorId, payload) => {
    if (useSupabase) {
      if (findOverlap(get().availability, doctorId, payload.startsAt, payload.endsAt)) {
        throw overlapError()
      }
      const { data, error } = await supabase
        .from('availability_slots')
        .insert({ doctor_id: doctorId, starts_at: payload.startsAt, ends_at: payload.endsAt })
        .select()
        .single()
      if (error) throw normalizeDbError(error)
      const mapped = { ...mapSlot(data), isBooked: false }
      set((s) => ({ availability: [...s.availability, mapped].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)) }))
      return mapped
    }
    const { data } = await api.post(`/doctors/${doctorId}/availability`, payload)
    set((s) => ({ availability: [...s.availability, data].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)) }))
    return data
  },

  updateSlot: async (doctorId, slotId, payload) => {
    if (useSupabase) {
      if (findOverlap(get().availability, doctorId, payload.startsAt, payload.endsAt, slotId)) {
        throw overlapError()
      }
      const { data, error } = await supabase
        .from('availability_slots')
        .update({ starts_at: payload.startsAt, ends_at: payload.endsAt })
        .eq('id', slotId)
        .select()
        .single()
      if (error) throw normalizeDbError(error)
      const mapped = mapSlot(data)
      set((s) => ({ availability: s.availability.map((slot) => (Number(slot.id) === Number(slotId) ? { ...mapped, isBooked: slot.isBooked } : slot)) }))
      return mapped
    }
    const { data } = await api.put(`/doctors/${doctorId}/availability/${slotId}`, payload)
    set((s) => ({ availability: s.availability.map((slot) => (Number(slot.id) === Number(slotId) ? data : slot)) }))
    return data
  },

  deleteSlot: async (doctorId, slotId) => {
    if (useSupabase) {
      const { error } = await supabase.from('availability_slots').delete().eq('id', slotId)
      if (error) throw normalizeDbError(error)
      set((s) => ({ availability: s.availability.filter((slot) => Number(slot.id) !== Number(slotId)) }))
      return
    }
    await api.delete(`/doctors/${doctorId}/availability/${slotId}`)
    set((s) => ({ availability: s.availability.filter((slot) => Number(slot.id) !== Number(slotId)) }))
  },
}))
