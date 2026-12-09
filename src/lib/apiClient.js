import { auth } from './firebase'

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
const API_BASE_URL = RAW_API_BASE_URL || 'http://localhost:5000'

export function isApiBaseConfigured() {
  if (!import.meta.env.PROD) return true
  return Boolean(RAW_API_BASE_URL && !RAW_API_BASE_URL.includes('localhost'))
}

export function wakeBackend() {
  if (!isApiBaseConfigured()) return
  fetch(`${API_BASE_URL}/api/health`).catch(() => {})
}

export async function apiRequest(path, options = {}) {
  if (!isApiBaseConfigured()) {
    throw new Error(
      'Production VITE_API_BASE_URL is not configured in Vercel Environment Variables.'
    )
  }

  const headers = new Headers(options.headers || {})

  if (auth?.currentUser) {
    const idToken = await auth.currentUser.getIdToken()
    headers.set('Authorization', `Bearer ${idToken}`)
  }

  const isFormData = options.body instanceof FormData
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new Error(
      'Could not reach TRACE backend. If Render Free was sleeping, wait 30–50 seconds and try again.'
    )
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`)
  }

  return data
}
