import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { normalizeDbError } from '../lib/dbErrors'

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
      const { data, error } = await supabase.from('doctors').select('*').order('name')
      if (error) throw error
      set({ doctors: data.map(mapDoctor), loading: false })
      return data.map(mapDoctor)
    } catch (error) {
      const message = error.message || 'Failed to load doctors.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchDoctor: async (id) => {
    set({ loading: true, error: null })
    try {
      const { data, error } = await supabase.from('doctors').select('*').eq('id', id).single()
      if (error) throw error
      const mapped = mapDoctor(data)
      set({ selectedDoctor: mapped, loading: false })
      return mapped
    } catch (error) {
      const message = error.message || 'Failed to load doctor.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchAvailability: async (doctorId) => {
    set({ loading: true, availabilityError: null })
    try {
      // Get slots for this doctor
      const { data: slots, error: slotsErr } = await supabase
        .from('availability_slots')
        .select('*')
        .eq('doctor_id', doctorId)
        .order('starts_at')
      if (slotsErr) throw slotsErr

      // Which slots are held by an active (PENDING/APPROVED) booking. This goes
      // through a database function because patients cannot read other
      // patients' appointments directly (RLS).
      const { data: held, error: heldErr } = await supabase.rpc('get_held_slot_ids', { p_doctor_id: Number(doctorId) })
      if (heldErr) throw heldErr
      const heldIds = new Set((held ?? []).map((row) => Number(row.slot_id)))

      const mapped = slots.map((s) => ({ ...mapSlot(s), isBooked: heldIds.has(Number(s.id)) }))
      set({ availability: mapped, loading: false })
      return mapped
    } catch (error) {
      const message = error.message || 'Failed to load availability.'
      set({ availabilityError: message, loading: false })
      throw error
    }
  },

  createDoctor: async (payload) => {
    const { data, error } = await supabase
      .from('doctors')
      .insert({ name: payload.name, specialty: payload.specialty, bio: payload.bio || '', avatar_url: payload.avatarUrl || '' })
      .select()
      .single()
    if (error) throw normalizeDbError(error)
    const mapped = mapDoctor(data)
    set((s) => ({ doctors: [...s.doctors, mapped] }))
    return mapped
  },

  updateDoctor: async (id, payload) => {
    const { data, error } = await supabase
      .from('doctors')
      .update({ name: payload.name, specialty: payload.specialty, bio: payload.bio || '', avatar_url: payload.avatarUrl || '' })
      .eq('id', id)
      .select()
      .single()
    if (error) throw normalizeDbError(error)
    const mapped = mapDoctor(data)
    set((s) => ({
      doctors: s.doctors.map((d) => (Number(d.id) === Number(id) ? mapped : d)),
      selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? mapped : s.selectedDoctor,
    }))
    return mapped
  },

  deleteDoctor: async (id) => {
    // The database blocks this if the doctor has upcoming pending/approved
    // visits (prevent_doctor_delete_with_upcoming); normalizeDbError surfaces it.
    const { error } = await supabase.from('doctors').delete().eq('id', id)
    if (error) throw normalizeDbError(error)
    set((s) => ({
      doctors: s.doctors.filter((d) => Number(d.id) !== Number(id)),
      selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? null : s.selectedDoctor,
    }))
  },

  createSlot: async (doctorId, payload) => {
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
  },

  // Bulk create (recurring slots). Slots overlapping this doctor's existing
  // ones are skipped; the database's no-overlap constraint is the backstop.
  createSlots: async (doctorId, slots) => {
    const fresh = slots.filter((slot) => !findOverlap(get().availability, doctorId, slot.startsAt, slot.endsAt))
    const skipped = slots.length - fresh.length
    if (fresh.length === 0) return { created: 0, skipped }
    const { data, error } = await supabase
      .from('availability_slots')
      .insert(fresh.map((slot) => ({ doctor_id: doctorId, starts_at: slot.startsAt, ends_at: slot.endsAt })))
      .select()
    if (error) throw normalizeDbError(error)
    const mapped = data.map((row) => ({ ...mapSlot(row), isBooked: false }))
    set((s) => ({ availability: [...s.availability, ...mapped].sort((x, y) => new Date(x.startsAt) - new Date(y.startsAt)) }))
    return { created: mapped.length, skipped }
  },

  updateSlot: async (doctorId, slotId, payload) => {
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
  },

  deleteSlot: async (doctorId, slotId) => {
    const { error } = await supabase.from('availability_slots').delete().eq('id', slotId)
    if (error) throw normalizeDbError(error)
    set((s) => ({ availability: s.availability.filter((slot) => Number(slot.id) !== Number(slotId)) }))
    return
  },
}))
