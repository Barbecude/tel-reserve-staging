import { useEffect, useState } from 'react'
import { ChevronRight, Loader2, Unlink } from 'lucide-react'
import {
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  fetchCalendarStatus,
  syncReservationToCalendar,
} from '../api/calendar'

function GoogleCalendarIcon({ size = 18 }) {
  return (
    <img
      src="https://commons.wikimedia.org/wiki/Special:FilePath/Google_Calendar_icon_(2026).svg"
      alt="Google Calendar"
      width={size}
      height={size}
      style={{ display: 'block', flexShrink: 0 }}
    />
  )
}

const GCAL_CACHE_KEY = 'tel_reserve_gcal_status'

function readCachedStatus() {
  try {
    const raw = localStorage.getItem(GCAL_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function GoogleCalendarBar({ onFeedback }) {
  const [status, setStatus] = useState(
    () => readCachedStatus() || { configured: true, connected: false, google_email: null }
  )
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchCalendarStatus()
      .then((res) => {
        setStatus(res)
        try {
          localStorage.setItem(GCAL_CACHE_KEY, JSON.stringify(res))
        } catch {
        }
      })
      .catch(() => {})
  }, [])

  async function handleConnect() {
    setBusy(true)
    try {
      const res = await connectGoogleCalendar()
      if (res.url) {
        window.location.href = res.url
      }
    } catch (err) {
      onFeedback?.({ type: 'error', text: err.message })
      setBusy(false)
    }
  }

  async function handleDisconnect() {
    setBusy(true)
    try {
      await disconnectGoogleCalendar()
      const next = { ...status, connected: false, google_email: null }
      setStatus(next)
      try {
        localStorage.setItem(GCAL_CACHE_KEY, JSON.stringify(next))
      } catch {
      }
      onFeedback?.({ type: 'success', text: 'Koneksi Google Calendar diputuskan.' })
    } catch (err) {
      onFeedback?.({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  if (!status.connected && status.configured) {
    return (
      <button
        type="button"
        className="gcal-connect-card"
        onClick={handleConnect}
        disabled={busy}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <GoogleCalendarIcon size={24} />
          <div>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>
              Hubungkan Google Calendar
            </p>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Klik untuk menghubungkan akun Google agar jadwal otomatis tersimpan ke kalendermu.
            </p>
          </div>
        </div>
        <span className="gcal-connect-arrow" aria-hidden="true">
          {busy ? <Loader2 size={16} className="spin" /> : <ChevronRight size={18} />}
        </span>
      </button>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '12px 16px',
        marginBottom: '16px',
        borderRadius: '12px',
        background: 'var(--bg-card)',
        border: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <GoogleCalendarIcon size={20} />
        <div>
          <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
            Integrasi Google Calendar
          </p>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {status.connected
              ? `Terhubung dengan ${status.google_email || 'Akun Google'}`
              : 'Mode langsung aktif — jadwal dapat disinkronkan ke Google Calendar.'}
          </p>
        </div>
      </div>

      {status.connected && (
        <button
          type="button"
          className="dash-outline-btn"
          onClick={handleDisconnect}
          disabled={busy}
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
        >
          {busy ? <Loader2 size={14} className="spin" /> : <Unlink size={14} />}
          <span>Putuskan</span>
        </button>
      )}
    </div>
  )
}

export function CalendarSyncButton({ reservation, onFeedback }) {
  const [syncing, setSyncing] = useState(false)
  const [eventUrl, setEventUrl] = useState(null)

  async function handleSync() {
    setSyncing(true)
    try {
      const res = await syncReservationToCalendar(reservation.id)
      if (res.mode === 'api' && res.event_url) {
        setEventUrl(res.event_url)
        window.dispatchEvent(new Event('tel-reserve:notifications-updated'))
        onFeedback?.({ type: 'success', text: res.message })
      } else if (res.template_url) {
        window.open(res.template_url, '_blank', 'noopener,noreferrer')
        onFeedback?.({ type: 'success', text: 'Membuka Google Calendar untuk menyimpan jadwal.' })
      }
    } catch (err) {
      onFeedback?.({ type: 'error', text: err.message })
    } finally {
      setSyncing(false)
    }
  }

  if (eventUrl) {
    return (
      <a
        href={eventUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="dash-outline-btn"
        style={{
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        <CheckCircle2 size={14} />
        <span>Lihat di Calendar</span>
      </a>
    )
  }

  return (
    <button
      type="button"
      className="dash-outline-btn"
      onClick={handleSync}
      disabled={syncing}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
    >
      {syncing ? <Loader2 size={14} className="spin" /> : <ExternalLink size={14} />}
      <span>Simpan ke Google Calendar</span>
    </button>
  )
}
