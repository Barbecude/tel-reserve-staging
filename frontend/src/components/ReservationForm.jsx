import { useState } from 'react'
import {
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Loader2,
  User,
} from 'lucide-react'
import { createReservation } from '../api/dashboard'

export default function ReservationForm({
  room,
  dateLabel,
  timeSlot,
  onBack,
  onConfirmed,
}) {
  const [purpose, setPurpose] = useState('')
  const [attendeeCount, setAttendeeCount] = useState('8')
  const [syncCalendar, setSyncCalendar] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    const parsedAttendees = Number.parseInt(attendeeCount, 10)

    try {
      const res = await createReservation({
        room_id: room.id,
        date_label: dateLabel,
        time_slot: timeSlot,
        schedule_label: `${dateLabel}, ${timeSlot}`,
        purpose: purpose.trim() || null,
        attendee_count: Number.isNaN(parsedAttendees) ? null : parsedAttendees,
        synced_to_calendar: syncCalendar,
      })

      onConfirmed?.({
        room,
        dateLabel,
        timeSlot,
        reservation: res?.reservation || null,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="catalog-detail-wrap" aria-label="Lengkapi Detail Peminjaman">
      <button type="button" className="catalog-back-btn" onClick={onBack}>
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Kembali ke detail ruang</span>
      </button>

      <h1 className="booking-page-title">Lengkapi Detail Peminjaman</h1>

      {error && (
        <div className="alert-banner alert-error" role="status">
          {error}
        </div>
      )}

      <div className="booking-grid">
        <form className="booking-form-card" onSubmit={handleSubmit}>
          <div className="booking-row-two">
            <div className="field-group">
              <label className="field-label" htmlFor="booking-date-display">
                Tanggal
              </label>
              <div className="input-box">
                <Calendar size={16} className="input-icon" aria-hidden="true" />
                <input
                  id="booking-date-display"
                  type="text"
                  className="input-control"
                  value={dateLabel}
                  readOnly
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="booking-time-display">
                Jam Pakai
              </label>
              <div className="input-box">
                <Clock size={16} className="input-icon" aria-hidden="true" />
                <input
                  id="booking-time-display"
                  type="text"
                  className="input-control"
                  value={timeSlot}
                  readOnly
                />
              </div>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="booking-purpose-input">
              Untuk kegiatan apa?
            </label>
            <div className="input-box">
              <input
                id="booking-purpose-input"
                type="text"
                className="input-control"
                placeholder="Diskusi Tugas Besar Pemrograman Web 2"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="booking-attendee-input">
              Berapa orang yang ikut?
            </label>
            <div className="input-box">
              <User size={16} className="input-icon" aria-hidden="true" />
              <input
                id="booking-attendee-input"
                type="number"
                min={1}
                max={room.capacity}
                className="input-control"
                placeholder="8"
                value={attendeeCount}
                onChange={(e) => setAttendeeCount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="calendar-sync-box">
            <div>
              <p className="calendar-sync-title">Simpan ke Google Calendar</p>
              <p className="calendar-sync-subtitle">
                Jadwal dapat disinkronkan ke Google Calendar di tab Jadwal Saya
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={syncCalendar}
              aria-label="Simpan ke Google Calendar"
              className={`toggle-switch ${syncCalendar ? 'is-on' : ''}`}
              onClick={() => setSyncCalendar((v) => !v)}
            >
              <span className="toggle-knob" />
            </button>
          </div>

          <button
            type="submit"
            className="btn-primary booking-submit-btn"
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Check size={16} aria-hidden="true" />
            )}
            <span>Konfirmasi Peminjaman</span>
          </button>
        </form>

        <aside className="booking-summary-card" aria-label="Ringkasan Ruang Dipilih">
          <span className="booking-summary-label">Ruang Dipilih</span>
          <h2 className="booking-summary-title">{room.name}</h2>
          <p className="booking-summary-building">{room.building}</p>

          <div className="booking-capacity-chip">
            Kapasitas {room.capacity} Orang
          </div>

          <p className="booking-summary-note">
            Peminjaman ruang diskusi disetujui otomatis selama jadwal masih kosong.
          </p>
        </aside>
      </div>
    </section>
  )
}
