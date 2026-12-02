import { create } from 'zustand'

export const useAppointmentStore = create((set) => ({
  myAppointments: [],
  pendingRequests: [],

  setMyAppointments: (myAppointments) => set({ myAppointments }),
  setPendingRequests: (pendingRequests) => set({ pendingRequests }),
}))
