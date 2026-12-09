import { auth } from './firebase'

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
const API_BASE_URL = RAW_API_BASE_URL || 'http://localhost:5000'
const DEFAULT_REQUEST_TIMEOUT_MS = 60000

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

  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
  const controller = new AbortController()
  const timerId = setTimeout(() => controller.abort(), timeoutMs)

  const externalSignal = options.signal
  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  let response
  try {
    const fetchOptions = { ...options }
    delete fetchOptions.timeoutMs
    delete fetchOptions.signal
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(
        'Request timed out waiting for TRACE backend. If Render Free was waking up, wait a moment and retry.',
        { cause: err }
      )
    }
    throw new Error(
      'Could not reach TRACE backend. If Render Free was sleeping, wait 30–50 seconds and try again.',
      { cause: err }
    )
  } finally {
    clearTimeout(timerId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`)
  }

  return data
}
