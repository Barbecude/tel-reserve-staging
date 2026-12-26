const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function calendarRequest(path, options = {}) {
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
    throw new Error(data?.message || 'Gagal terhubung ke Google Calendar.')
  }

  return data
}

export function fetchCalendarStatus() {
  return calendarRequest('/api/google-calendar/status', { method: 'GET' })
}

export function connectGoogleCalendar() {
  return calendarRequest('/api/google-calendar/connect', { method: 'GET' })
}

export function disconnectGoogleCalendar() {
  return calendarRequest('/api/google-calendar/disconnect', { method: 'DELETE' })
}

export function syncReservationToCalendar(reservationId) {
  return calendarRequest(`/api/reservations/${reservationId}/calendar-sync`, {
    method: 'POST',
  })
}
