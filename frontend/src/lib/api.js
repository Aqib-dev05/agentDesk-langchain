// Thin fetch client for the AgentDesk backend.
//
// * Sends the access token on every request.
// * On an expired/invalid access token it refreshes once (shared between
//   concurrent requests), retries, and signs the user out if that fails.
// * Throws ApiError with a human-readable message.

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const API = `${BASE}/api/v1`
const STORAGE_KEY = 'agentdesk.tokens'

// Messages the backend sends when the *token* is the problem (as opposed to,
// say, a wrong current password, which is also a 401).
const TOKEN_ERRORS = new Set(['Not authenticated', 'Invalid or expired token'])

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

// ---------------------------------------------------------------- tokens ---
function loadTokens() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return parsed?.access_token && parsed?.refresh_token ? parsed : null
  } catch {
    return null
  }
}

let tokens = loadTokens()
let onUnauthorized = () => {}
let refreshing = null

export function setTokens(next) {
  tokens = next ? { access_token: next.access_token, refresh_token: next.refresh_token } : null
  try {
    if (tokens) localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage can be unavailable (private mode); the session just won't persist.
  }
}

export const hasTokens = () => Boolean(tokens)

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

// --------------------------------------------------------------- helpers ---
function describeError(data, status) {
  const detail = data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((issue) => {
        const field = (issue.loc ?? []).filter((part) => part !== 'body').pop()
        return field ? `${String(field).replace(/_/g, ' ')}: ${issue.msg}` : issue.msg
      })
      .join('. ')
  }
  if (status === 429) return 'Too many requests. Please slow down.'
  if (status >= 500) return 'The server ran into a problem. Please try again.'
  return 'Something went wrong.'
}

function buildQuery(params) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const text = query.toString()
  return text ? `?${text}` : ''
}

async function send(path, { method, body, params, token }) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API}${path}${buildQuery(params)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check that the backend is running.', 0)
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(describeError(data, response.status), response.status, data)
  return data
}

function refreshTokens() {
  if (!tokens?.refresh_token) return Promise.reject(new ApiError('Not authenticated', 401))
  refreshing ??= send('/auth/refresh', {
    method: 'POST',
    body: { refresh_token: tokens.refresh_token },
  })
    .then((fresh) => {
      setTokens(fresh)
      return fresh
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function request(path, { method = 'GET', body, params, auth = true } = {}) {
  if (!auth) return send(path, { method, body, params })

  try {
    return await send(path, { method, body, params, token: tokens?.access_token })
  } catch (error) {
    const tokenProblem =
      error instanceof ApiError && error.status === 401 && TOKEN_ERRORS.has(error.data?.detail)
    if (!tokenProblem) throw error

    try {
      const fresh = await refreshTokens()
      return await send(path, { method, body, params, token: fresh.access_token })
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) {
        setTokens(null)
        onUnauthorized()
      }
      throw retryError
    }
  }
}

// ------------------------------------------------------------- endpoints ---
export const api = {
  auth: {
    register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
    async login(email, password) {
      const fresh = await request('/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      })
      setTokens(fresh)
    },
    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' })
      } finally {
        setTokens(null)
      }
    },
  },

  users: {
    me: () => request('/users/me'),
    update: (payload) => request('/users/me', { method: 'PATCH', body: payload }),
    async changePassword(currentPassword, newPassword) {
      const fresh = await request('/users/me/password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword },
      })
      // The server invalidated every old token; keep this session alive.
      setTokens(fresh)
    },
    async remove() {
      await request('/users/me', { method: 'DELETE' })
      setTokens(null)
    },
  },

  projects: {
    list: (params) => request('/projects/', { params }),
    get: (id) => request(`/projects/${id}`),
    create: (payload) => request('/projects/', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/projects/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
  },

  tasks: {
    list: (params) => request('/tasks/', { params }),
    create: (payload) => request('/tasks/', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/tasks/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  },

  notes: {
    list: (params) => request('/notes/', { params }),
    create: (payload) => request('/notes/', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/notes/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
  },

  agent: {
    chat: (message, threadId) =>
      request('/agent/chat', {
        method: 'POST',
        body: threadId ? { message, thread_id: threadId } : { message },
      }),
    thread: (threadId) => request(`/agent/threads/${threadId}`),
    deleteThread: (threadId) => request(`/agent/threads/${threadId}`, { method: 'DELETE' }),
  },
}
