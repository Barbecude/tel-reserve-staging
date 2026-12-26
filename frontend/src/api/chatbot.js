const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export async function sendChatMessage(message, history = [], model = null) {
  const token = localStorage.getItem('tel_reserve_token')
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  const response = await fetch(`${API_BASE_URL}/api/chatbot`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message,
      history,
      ...(model ? { model } : {}),
    }),
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.message || 'Gagal mendapatkan jawaban dari asisten AI.')
  }

  return data
}
