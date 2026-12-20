export const API_BASE = 'http://127.0.0.1:8000'

export function getAccessToken() {
  return sessionStorage.getItem('access')
}

export function getRefreshToken() {
  return sessionStorage.getItem('refresh')
}

export function getSessionId() {
  return sessionStorage.getItem('session_id')
}

export function setSessionId(sessionId) {
  sessionStorage.setItem('session_id', String(sessionId))
}

export function clearAuthSession() {
  sessionStorage.removeItem('access')
  sessionStorage.removeItem('refresh')
  sessionStorage.removeItem('session_id')
}

async function refreshAccessToken() {
  const refresh = getRefreshToken()
  if (!refresh) {
    return null
  }

  try {
    const response = await fetch(`${API_BASE}/api/auth/refresh/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh }),
    })

    if (!response.ok) {
      return null
    }

    const data = await response.json().catch(() => ({}))
    if (!data.access) {
      return null
    }

    sessionStorage.setItem('access', data.access)
    if (data.refresh) {
      sessionStorage.setItem('refresh', data.refresh)
    }

    return data.access
  } catch {
    return null
  }
}

export async function authFetch(path, options = {}) {
  let token = getAccessToken()
  if (!token) {
    const error = new Error('Not authenticated')
    error.status = 401
    throw error
  }

  const buildHeaders = (accessToken) => ({
    ...(options.headers || {}),
    Authorization: `Bearer ${accessToken}`,
  })

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`

  let response = await fetch(url, {
    ...options,
    headers: buildHeaders(token),
  })

  if (response.status === 401) {
    const newToken = await refreshAccessToken()
    if (newToken) {
      response = await fetch(url, {
        ...options,
        headers: buildHeaders(newToken),
      })
    }
  }

  return response
}
