const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function staffRequest(path, options = {}) {
  const token = localStorage.getItem('tel_reserve_token')
  const isFormData = options.body instanceof FormData

  const headers = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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
    throw new Error(
      firstFieldError || data?.message || 'Gagal memproses permintaan Staff.'
    )
  }

  return data
}

export function fetchStaffOverview() {
  return staffRequest('/api/staff/overview', { method: 'GET' })
}

export function createStaffRoom(formData) {
  return staffRequest('/api/staff/rooms', {
    method: 'POST',
    body: formData,
  })
}

export function updateStaffRoom(roomId, formData) {
  formData.set('_method', 'PUT')
  return staffRequest(`/api/staff/rooms/${roomId}`, {
    method: 'POST',
    body: formData,
  })
}

export function deleteStaffRoom(roomId) {
  return staffRequest(`/api/staff/rooms/${roomId}`, {
    method: 'DELETE',
  })
}

export function approveStaffReservation(reservationId) {
  return staffRequest(`/api/staff/reservations/${reservationId}/approve`, {
    method: 'PATCH',
  })
}

export function rejectStaffReservation(reservationId, reason = '') {
  return staffRequest(`/api/staff/reservations/${reservationId}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ reason: reason.trim() || null }),
  })
}
