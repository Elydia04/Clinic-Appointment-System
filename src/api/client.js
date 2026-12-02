import axios from 'axios'
import { useAuthStore } from '../store/useAuthStore'
import { isMockEnabled, mockRequest } from './mock'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const useMock = isMockEnabled()
const useSupabase = isSupabaseConfigured()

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

// Only attach the mock adapter when mock mode is explicitly enabled.
// In Supabase mode the Login page calls mockRequest() directly for the
// test-account fallback, so we do NOT blanket-intercept here.
if (useMock) {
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