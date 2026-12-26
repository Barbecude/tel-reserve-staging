import { useMemo, useState } from 'react'
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  Users,
  X,
} from 'lucide-react'

const HISTORY_FILTERS = [
  { value: 'all', label: 'Semua' },
  { value: 'pending', label: 'Menunggu' },
  { value: 'confirmed', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
]

function formatCreatedAt(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function getStatusLabel(status) {
  switch (status) {
    case 'confirmed':
      return 'Terkonfirmasi'
    case 'pending':
      return 'Menunggu Persetujuan'
    case 'rejected':
      return 'Ditolak'
    case 'cancelled':
      return 'Dibatalkan'
    default:
      return status || 'Menunggu Persetujuan'
  }
}

function getStatusClass(status) {
  if (status === 'pending') return 'is-busy'
  if (status === 'rejected') return 'is-rejected'
  if (status === 'cancelled') return 'is-cancelled'
  return ''
}

export default function ReservationHistory({
  reservations = [],
  nextSchedule = null,
  highlightNewSchedule = false,
  cancellingId = null,
  onCancelReservation,
  onExploreRooms,
}) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const summary = useMemo(() => {
    return reservations.reduce(
      (acc, item) => {
        acc.total += 1
        if (item.status === 'pending') acc.pending += 1
        else if (item.status === 'confirmed') acc.confirmed += 1
        else if (item.status === 'rejected' || item.status === 'cancelled') {
          acc.closed += 1
        }
        return acc
      },
      { total: 0, pending: 0, confirmed: 0, closed: 0 }
    )
  }, [reservations])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return reservations.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false
      }
      if (!q) return true
      const haystack = [
        item.room?.name,
        item.room?.building,
        item.purpose,
        item.schedule_label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [reservations, statusFilter, searchQuery])

  if (reservations.length === 0) {
    return (
      <div className="dash-empty-card">
        <p>Kamu belum memiliki riwayat peminjaman tersimpan.</p>
        {nextSchedule && (
          <p className="dash-section-subtitle">
            Contoh jadwal terdekat: {nextSchedule.room_name} ({nextSchedule.schedule_label}).
          </p>
        )}
        {onExploreRooms && (
          <button
            type="button"
            className="dash-search-btn"
            style={{ marginTop: 10 }}
            onClick={onExploreRooms}
          >
            Cari Ruang Sekarang
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="history-wrap">
      <div className="history-summary-grid">
        <div className="history-stat-card">
          <span className="history-stat-label">Total Riwayat</span>
          <strong className="history-stat-val">{summary.total}</strong>
        </div>
        <div className="history-stat-card">
          <span className="history-stat-label">Menunggu</span>
          <strong className="history-stat-val is-amber">{summary.pending}</strong>
        </div>
        <div className="history-stat-card">
          <span className="history-stat-label">Disetujui</span>
          <strong className="history-stat-val is-green">{summary.confirmed}</strong>
        </div>
        <div className="history-stat-card">
          <span className="history-stat-label">Ditolak / Batal</span>
          <strong className="history-stat-val is-muted">{summary.closed}</strong>
        </div>
      </div>

      <div className="history-toolbar">
        <div className="dash-search-input-wrap explore-search-wrap">
          <Search size={16} className="input-icon" aria-hidden="true" />
          <input
            type="text"
            className="input-control"
            placeholder="Cari ruang, gedung, atau keperluan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="explore-pills" role="group" aria-label="Filter riwayat peminjaman">
          {HISTORY_FILTERS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`explore-pill ${statusFilter === tab.value ? 'is-active' : ''}`}
              onClick={() => setStatusFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="dash-empty-card">
          <p>Tidak ada riwayat peminjaman yang sesuai dengan filter ini.</p>
        </div>
      ) : (
        <div className="dash-reservation-list">
          {filtered.map((item, idx) => {
            const createdLabel = formatCreatedAt(item.created_at)
            const canCancel =
              item.status === 'pending' || item.status === 'confirmed'

            return (
              <article
                key={item.id}
                className={`dash-reservation-item${
                  highlightNewSchedule && idx === 0 ? ' is-new-snake' : ''
                }`}
              >
                <div className="history-card-left">
                  <div className="staff-room-thumb" aria-hidden="true">
                    {item.room?.image_url ? (
                      <img
                        src={item.room.image_url}
                        alt={item.room?.name || 'Ruangan'}
                        className="room-thumb-img"
                      />
                    ) : (
                      <Building2 size={20} />
                    )}
                  </div>

                  <div>
                    <h3 className="room-card-title">
                      {item.room?.name || 'Ruangan'}
                    </h3>
                    <p className="room-card-building">
                      {item.room?.building || '-'}
                    </p>
                    <div className="history-meta-pills">
                      <span className="explore-meta-item">
                        <Calendar size={13} aria-hidden="true" />
                        <span>{item.schedule_label}</span>
                      </span>
                      {item.attendee_count && (
                        <span className="explore-meta-item">
                          <Users size={13} aria-hidden="true" />
                          <span>{item.attendee_count} orang</span>
                        </span>
                      )}
                      {createdLabel && (
                        <span className="explore-meta-item">
                          <Clock size={13} aria-hidden="true" />
                          <span>Diajukan {createdLabel}</span>
                        </span>
                      )}
                      {item.synced_to_calendar && (
                        <span className="explore-meta-item" style={{ color: '#4ade80' }}>
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Google Calendar</span>
                        </span>
                      )}
                    </div>
                    {item.purpose && (
                      <p className="dash-schedule-meta" style={{ marginTop: 4 }}>
                        Keperluan: {item.purpose}
                      </p>
                    )}
                  </div>
                </div>

                <div className="staff-approval-actions">
                  <span className={`status-badge ${getStatusClass(item.status)}`}>
                    {getStatusLabel(item.status)}
                  </span>

                  {canCancel && onCancelReservation && (
                    <button
                      type="button"
                      className="staff-action-btn is-danger"
                      disabled={cancellingId === item.id}
                      onClick={() => onCancelReservation(item)}
                    >
                      {cancellingId === item.id ? (
                        <Loader2 size={14} className="spin" />
                      ) : (
                        <X size={14} aria-hidden="true" />
                      )}
                      <span>Batalkan</span>
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
