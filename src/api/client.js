import axios from 'axios'
import { useAuthStore } from '../store/useAuthStore'
import { isMockEnabled, mockRequest } from './mock'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const useMock = isMockEnabled()
const useSupabase = isSupabaseConfigured()
// In dev, always wire the mock adapter so Login can fall back to mock test accounts
// even when Supabase is the primary auth provider.
const mockAlwaysActive = useMock || import.meta.env.DEV

// For Supabase mode, we don't need a base REST API - we'll call Supabase directly
// Keep axios for potential custom backend later, but no default baseURL when using Supabase
const api = axios.create({
  baseURL: useSupabase ? undefined : (import.meta.env.VITE_API_URL || '/api'),
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  // Skip auth header for mock (handled by mock adapter)
  if (useMock) return config
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

if (mockAlwaysActive) {
  api.interceptors.request.use((config) => {
    config.adapter = () => mockRequest(config).then((res) => ({ ...res, status: 200, statusText: 'OK', headers: {}, config }))
    return config
  })
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

export { supabase, useSupabase, useMock }
export default api