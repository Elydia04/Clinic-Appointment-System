import { create } from 'zustand'

export const useDoctorStore = create((set) => ({
  doctors: [],
  selectedDoctor: null,
  availability: [],

  setDoctors: (doctors) => set({ doctors }),
  setSelectedDoctor: (selectedDoctor) => set({ selectedDoctor }),
  setAvailability: (availability) => set({ availability }),
}))
