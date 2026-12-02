import { create } from 'zustand'

let toastId = 0

export const useToastStore = create((set) => ({
  toasts: [],
  addToast: (toast) => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts, { id, type: 'info', duration: 3500, ...toast }] }))
    const duration = toast.duration ?? 3500
    if (duration > 0) {
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
      }, duration)
    }
    return id
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export function toast(message, opts = {}) {
  return useToastStore.getState().addToast({ message, ...opts })
}
toast.success = (message, opts = {}) => toast(message, { ...opts, type: 'success' })
toast.error = (message, opts = {}) => toast(message, { ...opts, type: 'error' })
toast.info = (message, opts = {}) => toast(message, { ...opts, type: 'info' })
