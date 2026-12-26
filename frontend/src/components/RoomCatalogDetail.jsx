import { useEffect, useState } from 'react'
import {
  Building2,
  Calendar,
  ChevronLeft,
  Loader2,
  Monitor,
  User,
  Volume2,
  Wifi,
} from 'lucide-react'
import { fetchRoomDetail } from '../api/dashboard'

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function buildUpcomingDates(daysCount = 14) {
  const list = []
  const now = new Date()
  for (let i = 0; i < daysCount; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    list.push(`${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`)
  }
  return list
}

const DATE_OPTIONS = buildUpcomingDates(14)

function FacilityIcon({ label }) {
  const lower = label.toLowerCase()
  if (lower.includes('wi-fi') || lower.includes('wifi')) {
    return <Wifi size={15} className="facility-icon" aria-hidden="true" />
  }
  if (lower.includes('sound') || lower.includes('mic')) {
    return <Volume2 size={15} className="facility-icon" aria-hidden="true" />
  }
  if (
    lower.includes('tv') ||
    lower.includes('proyektor') ||
    lower.includes('pc') ||
    lower.includes('hdmi')
  ) {
    return <Monitor size={15} className="facility-icon" aria-hidden="true" />
  }
  return <User size={15} className="facility-icon" aria-hidden="true" />
}

export default function RoomCatalogDetail({
  room,
  onBack,
  onProceedToBooking,
}) {
  const [selectedDate, setSelectedDate] = useState(DATE_OPTIONS[0])
  const [slots, setSlots] = useState([])
  const [selectedSlot, setSelectedSlot] = useState('14.00 - 16.00')
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [feedback, setFeedback] = useState(null)
  const [detailRoom, setDetailRoom] = useState(room)

  useEffect(() => {
    let mounted = true

    fetchRoomDetail(room.id, selectedDate)
      .then((res) => {
        if (!mounted) return
        setDetailRoom(res.room || room)
        const nextSlots = res.slots || []
        setSlots(nextSlots)

        const preferred = nextSlots.find(
          (s) => s.time === '14.00 - 16.00' && s.available
        )
        const firstAvailable = nextSlots.find((s) => s.available)
        setSelectedSlot(preferred?.time || firstAvailable?.time || '')
      })
      .catch((err) => {
        if (!mounted) return
        setFeedback({ type: 'error', text: err.message })
      })
      .finally(() => {
        if (mounted) setLoadingSlots(false)
      })

    return () => {
      mounted = false
    }
  }, [room, selectedDate])

  function handleReserve() {
    if (!selectedSlot) return
    onProceedToBooking?.({
      room: detailRoom,
      dateLabel: selectedDate,
      timeSlot: selectedSlot,
    })
  }

  const facilities =
    detailRoom.facilities && detailRoom.facilities.length > 0
      ? detailRoom.facilities
      : [
          'Wi-Fi Kampus',
          'Smart TV & HDMI',
          `${detailRoom.capacity} Kursi & Meja`,
        ]

  return (
    <section className="catalog-detail-wrap" aria-label="Katalog Fasilitas Ruang">
      <button type="button" className="catalog-back-btn" onClick={onBack}>
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Kembali ke daftar ruang</span>
      </button>

      {feedback && (
        <div className={`alert-banner alert-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      <div className="catalog-grid">
        <div className="catalog-left">
          <div className="catalog-preview-box" aria-hidden="true">
            {detailRoom.image_url ? (
              <img
                src={detailRoom.image_url}
                alt={detailRoom.name}
                className="room-thumb-img"
              />
            ) : (
              <Building2 size={36} strokeWidth={1.6} />
            )}
          </div>

          <h1 className="catalog-room-title">{detailRoom.name}</h1>
          <p className="catalog-room-subtitle">
            {detailRoom.building} &bull; Kapasitas hingga {detailRoom.capacity} orang
          </p>

          <div className="catalog-facility-card">
            <h2 className="catalog-facility-title">Fasilitas yang tersedia</h2>
            <ul className="catalog-facility-list">
              {facilities.map((item) => (
                <li key={item} className="catalog-facility-item">
                  <FacilityIcon label={item} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="catalog-sidebar-card" aria-label="Pilih Tanggal dan Jam">
          <h2 className="catalog-sidebar-title">Pilih Tanggal &amp; Jam</h2>

          <div className="field-group" style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="catalog-date">
              Tanggal
            </label>
            <div className="input-box">
              <Calendar size={16} className="input-icon" aria-hidden="true" />
              <select
                id="catalog-date"
                className="dash-select catalog-date-select"
                value={selectedDate}
                onChange={(e) => {
                  setLoadingSlots(true)
                  setFeedback(null)
                  setSelectedDate(e.target.value)
                }}
              >
                {DATE_OPTIONS.map((date) => (
                  <option key={date} value={date}>
                    {date}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loadingSlots ? (
            <div className="dash-loading" style={{ padding: 20 }}>
              <Loader2 size={18} className="spin" />
              <span>Memuat jadwal...</span>
            </div>
          ) : (
            <div className="catalog-slot-list" role="radiogroup" aria-label="Jam tersedia">
              {slots.map((slot) => {
                const isSelected = slot.available && selectedSlot === slot.time
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    className={`catalog-slot-item ${
                      !slot.available ? 'is-full' : ''
                    } ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setSelectedSlot(slot.time)}
                  >
                    <span className="catalog-slot-time">{slot.time}</span>
                    {(!slot.available || isSelected) && (
                      <span
                        className={`catalog-slot-status ${
                          !slot.available ? 'is-full' : 'is-selected'
                        }`}
                      >
                        {!slot.available ? 'Penuh' : 'Dipilih'}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          <button
            type="button"
            className="btn-primary catalog-submit-btn"
            disabled={!selectedSlot || loadingSlots}
            onClick={handleReserve}
          >
            <Calendar size={16} aria-hidden="true" />
            <span>Pinjam Ruang Ini</span>
          </button>
        </aside>
      </div>
    </section>
  )
}
