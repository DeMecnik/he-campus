import axios from 'axios'

export const api = axios.create({
  // Keep the Vite proxy for local development. Set VITE_API_BASE_URL on the
  // frontend host to point at the separately hosted Laravel API.
  baseURL: (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, ''),
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('hecampus_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
