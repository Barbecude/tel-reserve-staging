const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function apiRequest(path, options = {}) {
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
    throw error
  }

  return data
}

export function fetchDashboard() {
  return apiRequest('/api/dashboard', { method: 'GET' })
}

export function fetchRooms({
  q = '',
  capacity = '',
  category = '',
  recommended = false,
} = {}) {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q.trim())
  if (capacity) params.set('capacity', capacity)
  if (category && category !== 'all') params.set('category', category)
  if (recommended) params.set('recommended', '1')
  const qs = params.toString()
  return apiRequest(`/api/rooms${qs ? `?${qs}` : ''}`, { method: 'GET' })
}

export function fetchRoomDetail(roomId, date = 'Kamis, 3 Des 2026') {
  const params = new URLSearchParams({ date })
  return apiRequest(`/api/rooms/${roomId}?${params.toString()}`, {
    method: 'GET',
  })
}

export function fetchReservations({ status = '', q = '' } = {}) {
  const params = new URLSearchParams()
  if (status && status !== 'all') params.set('status', status)
  if (q.trim()) params.set('q', q.trim())
  const qs = params.toString()
  return apiRequest(`/api/reservations${qs ? `?${qs}` : ''}`, { method: 'GET' })
}

export function createReservation(payload) {
  return apiRequest('/api/reservations', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function cancelReservation(reservationId) {
  return apiRequest(`/api/reservations/${reservationId}/cancel`, {
    method: 'PATCH',
  })
}
