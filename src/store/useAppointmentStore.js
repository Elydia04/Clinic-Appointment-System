import { create } from 'zustand'
import api from '../api/client'

export const useAppointmentStore = create((set) => ({
  myAppointments: [],
  pendingRequests: [],
  adminAppointments: [],
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  fetchMyAppointments: async () => {
    set({ loading: true, error: null })
    try {
      const { data } = await api.get('/appointments/mine')
      set({ myAppointments: Array.isArray(data) ? data : [], loading: false })
      return data
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load appointments.'
      set({ error: message, loading: false })
      throw error
    }
  },

  fetchPendingRequests: async () => {
    set({ loading: true, error: null })
    try {
      const { data } = await api.get('/admin/appointments', { params: { status: 'PENDING' } })
      const list = Array.isArray(data) ? data : []
      set({ pendingRequests: list, adminAppointments: list, loading: false })
      return list
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load requests.'
      set({ error: message, loading: false })
      throw error
    }
  },

  bookAppointment: async (payload) => {
    const { data } = await api.post('/appointments', payload)
    set((s) => ({ myAppointments: [data, ...s.myAppointments] }))
    return data
  },

  cancelAppointment: async (id) => {
    const { data } = await api.patch(`/appointments/${id}/cancel`)
    set((s) => ({
      myAppointments: s.myAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
      pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
      adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
    }))
    return data
  },

  approveAppointment: async (id) => {
    const { data } = await api.patch(`/admin/appointments/${id}/approve`)
    set((s) => ({
      pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
      adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
    }))
    return data
  },

  rejectAppointment: async (id, reason) => {
    const { data } = await api.patch(`/admin/appointments/${id}/reject`, { reason })
    set((s) => ({
      pendingRequests: s.pendingRequests.filter((a) => Number(a.id) !== Number(id)),
      adminAppointments: s.adminAppointments.map((a) => (Number(a.id) === Number(id) ? data : a)),
    }))
    return data
  },
}))
