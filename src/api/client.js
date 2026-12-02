import axios from 'axios'
import { useAuthStore } from '../store/useAuthStore'
import { isMockEnabled, mockRequest } from './mock'

const useMock = isMockEnabled()

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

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

export default api
