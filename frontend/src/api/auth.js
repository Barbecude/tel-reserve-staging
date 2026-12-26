const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function request(path, options = {}) {
  const token = localStorage.getItem('tel_reserve_token')
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const firstFieldError = data?.errors
      ? Object.values(data.errors).flat()[0]
      : null
    const message =
      firstFieldError || data?.message || 'Terjadi kesalahan pada server.'
    const error = new Error(message)
    error.status = response.status
    error.errors = data?.errors || {}
    throw error
  }

  return data
}

export function loginUser(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function registerUser(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchCurrentUser() {
  return request('/api/auth/me', {
    method: 'GET',
  })
}

export function logoutUser() {
  return request('/api/auth/logout', {
    method: 'POST',
  })
}
