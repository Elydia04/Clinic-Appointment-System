import { create } from 'zustand'
import api from '../api/client'

export const useDoctorStore = create((set) => ({
  doctors: [],
  selectedDoctor: null,
  availability: [],
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  fetchDoctors: async () => {
    set({ loading: true, error: null })
    try {
      const { data } = await api.get('/doctors')
      set({ doctors: Array.isArray(data) ? data : [], loading: false })
      return data
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load doctors.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchDoctor: async (id) => {
    set({ loading: true, error: null })
    try {
      const { data } = await api.get(`/doctors/${id}`)
      set({ selectedDoctor: data, loading: false })
      return data
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load doctor.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchAvailability: async (doctorId) => {
    set({ loading: true, error: null })
    try {
      const { data } = await api.get(`/doctors/${doctorId}/availability`)
      set({ availability: Array.isArray(data) ? data : [], loading: false })
      return data
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load availability.'
      set({ error: message, loading: false })
      throw error
    }
  },

  createDoctor: async (payload) => {
    const { data } = await api.post('/doctors', payload)
    set((s) => ({ doctors: [...s.doctors, data] }))
    return data
  },

  updateDoctor: async (id, payload) => {
    const { data } = await api.put(`/doctors/${id}`, payload)
    set((s) => ({
      doctors: s.doctors.map((d) => (Number(d.id) === Number(id) ? data : d)),
      selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? data : s.selectedDoctor,
    }))
    return data
  },

  deleteDoctor: async (id) => {
    await api.delete(`/doctors/${id}`)
    set((s) => ({
      doctors: s.doctors.filter((d) => Number(d.id) !== Number(id)),
      selectedDoctor: Number(s.selectedDoctor?.id) === Number(id) ? null : s.selectedDoctor,
    }))
  },

  createSlot: async (doctorId, payload) => {
    const { data } = await api.post(`/doctors/${doctorId}/availability`, payload)
    set((s) => ({ availability: [...s.availability, data].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)) }))
    return data
  },

  updateSlot: async (doctorId, slotId, payload) => {
    const { data } = await api.put(`/doctors/${doctorId}/availability/${slotId}`, payload)
    set((s) => ({
      availability: s.availability.map((slot) => (Number(slot.id) === Number(slotId) ? data : slot)),
    }))
    return data
  },

  deleteSlot: async (doctorId, slotId) => {
    await api.delete(`/doctors/${doctorId}/availability/${slotId}`)
    set((s) => ({ availability: s.availability.filter((slot) => Number(slot.id) !== Number(slotId)) }))
  },
}))
