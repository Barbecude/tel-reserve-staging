const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function profileRequest(path, options = {}) {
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
    throw new Error(firstFieldError || data?.message || 'Gagal memproses permintaan.')
  }

  return data
}

export function updateProfile({ name, nim_nip, phone, avatar }) {
  const formData = new FormData()
  formData.append('name', name)
  formData.append('nim_nip', nim_nip || '')
  formData.append('phone', phone || '')
  if (avatar) {
    formData.append('avatar', avatar)
  }

  return profileRequest('/api/profile', {
    method: 'POST',
    body: formData,
  })
}

export function updatePassword(payload) {
  return profileRequest('/api/profile/password', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}
