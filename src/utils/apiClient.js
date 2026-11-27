import { supabase, isSupabaseConfigured } from './supabaseClient'

const DEFAULT_API_BASE_URL = 'http://localhost:8000/api'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null, data = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.data = data
  }
}

function buildUrl(path) {
  if (!path) return API_BASE_URL
  if (/^https?:\/\//i.test(path)) return path
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE_URL}${normalizedPath}`
}

async function resolveAuthHeaders(auth = null) {
  let token = auth?.token || ''
  let userId = auth?.userId || ''
  let email = auth?.email || ''
  let name = auth?.name || ''

  if ((!token || !userId) && isSupabaseConfigured()) {
    try {
      const { data } = await supabase.auth.getSession()
      const session = data?.session
      if (session) {
        token = token || session.access_token || ''
        userId = userId || session.user?.id || ''
        email = email || session.user?.email || ''
        name = name || session.user?.user_metadata?.full_name || ''
      }
    } catch {
      // Non-fatal: caller may still pass explicit headers or demo token
    }
  }

  if (!token && userId) {
    token = `demo-token-${userId}`
  }

  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (userId) headers['x-user-id'] = userId
  if (email) headers['x-user-email'] = email
  if (name) headers['x-user-name'] = name

  return headers
}

async function request(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    headers: customHeaders = {},
    timeoutMs = 15000,
    auth = null,
    skipAuth = false,
    signal: externalSignal,
  } = options

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const authHeaders = skipAuth ? {} : await resolveAuthHeaders(auth)

  const headers = {
    ...authHeaders,
    ...customHeaders,
  }

  if (!isFormData && body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  const controller = new AbortController()
  let timeoutId = null

  if (timeoutMs > 0) {
    timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  }

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true })
    }
  }

  const serializedBody =
    body === undefined
      ? undefined
      : isFormData || typeof body === 'string'
      ? body
      : JSON.stringify(body)

  try {
    const response = await fetch(buildUrl(path), {
      method,
      headers,
      body: serializedBody,
      signal: controller.signal,
    })

    const contentType = response.headers.get('content-type') || ''
    const isJson = contentType.includes('application/json')
    const data = isJson
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null)

    if (!response.ok) {
      const detail =
        (data && typeof data === 'object' && (data.detail || data.message)) ||
        (typeof data === 'string' && data) ||
        `Request failed with status ${response.status}`
      throw new ApiError(detail, { status: response.status, detail, data })
    }

    return data
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err?.name === 'AbortError') {
      throw new ApiError('Request timed out. Please verify the backend service is running.', {
        status: 408,
      })
    }
    throw new ApiError(err?.message || 'Network request failed.', { status: 0 })
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

export const apiClient = {
  request,
  get: (path, options = {}) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options = {}) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options = {}) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options = {}) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options = {}) => request(path, { ...options, method: 'DELETE' }),
  upload: (path, formData, options = {}) =>
    request(path, { ...options, method: 'POST', body: formData }),
}

export default apiClient

