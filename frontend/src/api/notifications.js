const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function notificationRequest(path, options = {}) {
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
    throw new Error(data?.message || 'Gagal memuat notifikasi.')
  }

  return data
}

export function fetchNotifications() {
  return notificationRequest('/api/notifications', { method: 'GET' })
}

export function markNotificationRead(id) {
  return notificationRequest(`/api/notifications/${id}/read`, { method: 'PATCH' })
}

export function markAllNotificationsRead() {
  return notificationRequest('/api/notifications/read-all', { method: 'PATCH' })
}

export function deleteNotification(id) {
  return notificationRequest(`/api/notifications/${id}`, { method: 'DELETE' })
}
