import axios from 'axios'

// Vite proxies /api locally. In production Django serves the built React app
// and API from one origin, so no CORS or client-side credentials are needed.
const api = axios.create({
  baseURL: '/api/',
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  withCredentials: true,
  timeout: 15000,
})

export async function prepareCsrf() {
  await api.get('auth/csrf/')
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data: unknown = error.response?.data
    if (data && typeof data === 'object') {
      const fields = data as Record<string, unknown>
      if (typeof fields.detail === 'string') return fields.detail
      const messages = Object.entries(fields).flatMap(([key, value]) =>
        Array.isArray(value) ? value.filter((s): s is string => typeof s === 'string').map(s => key.replaceAll('_', ' ') + ': ' + s) : [])
      if (messages.length) return messages.join(' ')
    }
    if (!error.response) return 'Could not reach the server. Check your connection and try again.'
  }
  return fallback
}

export default api
