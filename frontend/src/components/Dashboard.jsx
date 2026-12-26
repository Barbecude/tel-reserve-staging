import { useEffect, useMemo, useState } from 'react'
import {
  Building2,
  Calendar,
  Compass,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import {
  cancelReservation,
  createReservation,
  fetchDashboard,
  fetchReservations,
  fetchRooms,
} from '../api/dashboard'
import RoomCatalogDetail from './RoomCatalogDetail'
import ReservationForm from './ReservationForm'
import ReservationHistory from './ReservationHistory'
import NotificationBell from './NotificationBell'
import { GoogleCalendarBar } from './GoogleCalendarBar'
import StaffPanel from './StaffPanel'
import ProfileSettings from './ProfileSettings'
import TelReserveLoader from './TelReserveLoader'
import GradientASCII from './GradientASCII'

const CAPACITY_OPTIONS = [
  { value: '', label: 'Semua Kapasitas' },
  { value: '1-5', label: '1–5 Orang' },
  { value: '6-10', label: '6–10 Orang' },
  { value: '11-40', label: '11–40 Orang' },
  { value: '40+', label: '40+ Orang' },
]

const CATEGORY_TABS = [
  { value: 'all', label: 'Semua' },
  { value: 'diskusi', label: 'Ruang Diskusi' },
  { value: 'kelas', label: 'Kelas Kosong' },
  { value: 'aula', label: 'Aula' },
]

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'TR'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function getFirstName(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts[0] || 'Pengguna'
}

export default function Dashboard({
  user,
  onUserUpdated,
  bookingDraft,
  onBookingDraftChange,
  onRequireAuth,
  onOpenLogin,
  onLogout,
  loggingOut,
}) {
  const [activeNav, setActiveNav] = useState('beranda')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCapacity, setSelectedCapacity] = useState('6-10')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [showCapacityFilter, setShowCapacityFilter] = useState(false)

  const [dashboardData, setDashboardData] = useState({
    next_schedule: null,
    recommended_rooms: [],
  })
  const [rooms, setRooms] = useState([])
  const [reservations, setReservations] = useState([])
  const [loadingDashboard, setLoadingDashboard] = useState(true)
  const [loadingRooms, setLoadingRooms] = useState(false)

  const [bookingRoom, setBookingRoom] = useState(null)
  const [selectedRoom, setSelectedRoom] = useState(null)
  const [bookingSchedule, setBookingSchedule] = useState('Hari ini, 15.00 – 17.00')
  const [bookingPurpose, setBookingPurpose] = useState('')
  const [submittingBooking, setSubmittingBooking] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)
  const [notice, setNotice] = useState(null)
  const [noticeVisible, setNoticeVisible] = useState(false)

  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showAssistantWidget, setShowAssistantWidget] = useState(false)
  const [pullRefreshing, setPullRefreshing] = useState(false)
  const [pullProgress, setPullProgress] = useState(0)
  const [highlightNewSchedule, setHighlightNewSchedule] = useState(false)
  const [assistantPrompt, setAssistantPrompt] = useState('')
  const [assistantReply, setAssistantReply] = useState(null)

  const firstName = useMemo(
    () => (user ? getFirstName(user.name) : ''),
    [user]
  )
  const initials = useMemo(() => getInitials(user?.name), [user?.name])

  useEffect(() => {
    let mounted = true

    const loadInitial = user
      ? Promise.all([fetchDashboard(), fetchReservations()]).then(
          ([dash, resv]) => ({
            dash,
            reservations: resv.reservations || [],
          })
        )
      : fetchRooms({ recommended: true }).then((res) => ({
          dash: {
            next_schedule: null,
            recommended_rooms: res.rooms || [],
          },
          reservations: [],
        }))

    loadInitial
      .then(({ dash, reservations: nextReservations }) => {
        if (!mounted) return
        setDashboardData(dash)
        setReservations(nextReservations)
      })
      .catch((err) => {
        if (!mounted) return
        setNotice({ type: 'error', text: err.message })
      })
      .finally(() => {
        if (mounted) setLoadingDashboard(false)
      })

    return () => {
      mounted = false
    }
  }, [user])

  useEffect(() => {
    if (!notice) {
      setNoticeVisible(false)
      return undefined
    }
    const showId = requestAnimationFrame(() => setNoticeVisible(true))
    const hideTimer = setTimeout(() => setNoticeVisible(false), 4200)
    const clearTimer = setTimeout(() => setNotice(null), 4550)
    return () => {
      cancelAnimationFrame(showId)
      clearTimeout(hideTimer)
      clearTimeout(clearTimer)
    }
  }, [notice])

  async function loadRooms(
    q = searchQuery,
    capacity = selectedCapacity,
    category = selectedCategory
  ) {
    setLoadingRooms(true)
    try {
      const res = await fetchRooms({ q, capacity, category })
      setRooms(res.rooms || [])
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setLoadingRooms(false)
    }
  }

  async function handleCancelReservation(item) {
    if (!window.confirm(`Batalkan peminjaman ${item.room?.name || 'ruangan'} (${item.schedule_label})?`)) {
      return
    }

    setCancellingId(item.id)
    setNotice(null)

    try {
      const res = await cancelReservation(item.id)
      setNotice({
        type: 'success',
        text: res.message || 'Peminjaman berhasil dibatalkan.',
      })
      await refreshUserDashboard()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setCancellingId(null)
    }
  }

  function handleNavClick(tab) {
    setActiveNav(tab)
    setSelectedRoom(null)
    onBookingDraftChange?.(null)
    setShowNotifications(false)
    setShowUserMenu(false)
    if (tab === 'cari-ruang' && rooms.length === 0) {
      setSelectedCapacity('')
      loadRooms(searchQuery, '', selectedCategory)
    }
  }

  function handleOpenRoomCatalog(room) {
    setSelectedRoom(room)
    onBookingDraftChange?.(null)
    setActiveNav('cari-ruang')
    setNotice(null)
  }

  async function refreshUserDashboard() {
    try {
      if (!user) {
        const res = await fetchRooms({ recommended: true })
        setDashboardData({
          next_schedule: null,
          recommended_rooms: res.rooms || [],
        })
        return
      }
      const [dash, resv] = await Promise.all([
        fetchDashboard(),
        fetchReservations(),
      ])
      setDashboardData(dash)
      setReservations(resv.reservations || [])
    } catch {
    }
  }

  useEffect(() => {
    let snakeTimer = null

    function handleAiReservationCreated(event) {
      const created = event.detail?.reservation
      if (created) {
        setReservations((prev) => [
          created,
          ...prev.filter((item) => item.id !== created.id),
        ])
      }
      onBookingDraftChange?.(null)
      setSelectedRoom(null)
      setActiveNav('jadwal-saya')
      setHighlightNewSchedule(true)
      clearTimeout(snakeTimer)
      snakeTimer = setTimeout(() => setHighlightNewSchedule(false), 2600)
      refreshUserDashboard()
    }

    window.addEventListener('tel-reserve:reservation-created', handleAiReservationCreated)
    return () => {
      window.removeEventListener('tel-reserve:reservation-created', handleAiReservationCreated)
      clearTimeout(snakeTimer)
    }
  }, [user])

  async function handleLogoutClick() {
    setShowUserMenu(false)
    setShowNotifications(false)
    setSelectedRoom(null)
    setActiveNav('beranda')
    await onLogout?.()
  }

  async function handleBookingSubmit(event) {
    event.preventDefault()
    if (!bookingRoom) return
    if (!user) {
      onRequireAuth?.(null)
      return
    }
    setSubmittingBooking(true)
    setNotice(null)

    try {
      await createReservation({
        room_id: bookingRoom.id,
        schedule_label: bookingSchedule,
        purpose: bookingPurpose,
      })

      const [dash, resv] = await Promise.all([
        fetchDashboard(),
        fetchReservations(),
      ])
      setDashboardData(dash)
      setReservations(resv.reservations || [])
      setNotice({
        type: 'success',
        text: `Berhasil meminjam ${bookingRoom.name} (${bookingSchedule}).`,
      })
      setBookingRoom(null)
      setBookingPurpose('')
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setSubmittingBooking(false)
    }
  }

  function handleAssistantAsk(promptText) {
    const query = (promptText ?? assistantPrompt).trim().toLowerCase()
    if (!query) return

    const pool = rooms.length > 0 ? rooms : dashboardData.recommended_rooms
    let suggestion = pool[0]

    if (query.includes('acara') || query.includes('himpunan') || query.includes('besar')) {
      suggestion =
        pool.find((r) => r.capacity >= 40) || pool[pool.length - 1]
    } else if (query.includes('kelas') || query.includes('kuliah')) {
      suggestion = pool.find((r) => r.category === 'kelas') || pool[1] || pool[0]
    }

    setAssistantReply(
      suggestion
        ? `Rekomendasi terbaik untuk kebutuhanmu: ${suggestion.name} (${suggestion.building}, kapasitas ${suggestion.capacity} orang). ${suggestion.highlight}.`
        : 'Belum ada data ruang tersedia saat ini.'
    )
  }

  const nextSchedule = dashboardData.next_schedule
  const recommendedRooms = dashboardData.recommended_rooms || []

  useEffect(() => {
    let touchStartY = 0
    let lastTrigger = 0
    let lastNonTopAt = window.scrollY > 0 ? Date.now() : 0
    let lastWheelAt = 0

    async function triggerPullRefresh() {
      const now = Date.now()
      if (now - lastTrigger < 2500) return
      lastTrigger = now
      setPullRefreshing(true)
      try {
        if (activeNav === 'cari-ruang' && !selectedRoom && !bookingDraft) {
          await loadRooms(searchQuery, selectedCapacity, selectedCategory)
        } else {
          await refreshUserDashboard()
        }
      } finally {
        setTimeout(() => setPullRefreshing(false), 900)
      }
    }

    function handleScroll() {
      if (window.scrollY > 0) {
        lastNonTopAt = Date.now()
      }
    }

    function handleWheel(event) {
      const now = Date.now()
      const wheelGap = now - lastWheelAt
      lastWheelAt = now

      if (window.scrollY > 0) {
        lastNonTopAt = now
        return
      }

      const restedAtTop = now - lastNonTopAt > 800
      const freshGesture = wheelGap > 220
      if (restedAtTop && freshGesture && event.deltaY < -30) {
        triggerPullRefresh()
      }
    }

    function handleTouchStart(event) {
      if (window.scrollY <= 0) {
        touchStartY = event.touches[0]?.clientY || 0
      } else {
        touchStartY = 0
      }
    }

    function handleTouchMove(event) {
      if (!touchStartY || window.scrollY > 0) return
      const currentY = event.touches[0]?.clientY || 0
      const delta = currentY - touchStartY
      if (delta > 0) {
        setPullProgress(Math.min(1, delta / 90))
      }
    }

    function handleTouchEnd(event) {
      if (!touchStartY) return
      const endY = event.changedTouches[0]?.clientY || 0
      const delta = endY - touchStartY
      touchStartY = 0
      setPullProgress(0)
      if (window.scrollY <= 0 && delta > 70) {
        triggerPullRefresh()
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('wheel', handleWheel, { passive: true })
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: true })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
    }
  }, [activeNav, selectedRoom, bookingDraft, searchQuery, selectedCapacity, selectedCategory, user])

  return (
    <div className="dash-shell" style={{ position: 'relative' }}>
      <div aria-hidden="true" className="dash-ascii-bg">
        <GradientASCII
          colors={['#450a0a', '#b91c1c', '#f43f5e', '#fda4af']}
          shape="horizon"
          cellSize={18}
          density={0.8}
          glyphOpacity={0.75}
          gradientOpacity={0.55}
          glow={0.3}
          flicker={0.2}
          softness={0.65}
          scale={1.15}
          speed={0.6}
          mouseInteraction={false}
          clickEffect="none"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
        />
      </div>

      <header className="dash-navbar">
        <div className="dash-navbar-inner">
          <button
            type="button"
            className="dash-brand"
            onClick={() => handleNavClick('beranda')}
          >
            <span
              className="brand-name"
              style={{ fontSize: '28px', letterSpacing: '-0.04em', display: 'inline-flex', alignItems: 'baseline' }}
            >
              <span style={{ fontWeight: 800, color: '#f8fafc' }}>Tel</span>
              <span
                style={{
                  fontWeight: 400,
                  color: '#e11d48',
                  fontFamily: '"Playwrite AU SA", cursive',
                  fontSize: '23px',
                  marginLeft: '3px',
                }}
              >
                Reserve
              </span>
            </span>
          </button>

          <nav className="dash-nav-links" aria-label="Navigasi Utama">
            <button
              type="button"
              className={`dash-nav-link ${activeNav === 'beranda' ? 'is-active' : ''}`}
              onClick={() => handleNavClick('beranda')}
            >
              Beranda
            </button>
            <button
              type="button"
              className={`dash-nav-link ${activeNav === 'cari-ruang' ? 'is-active' : ''}`}
              onClick={() => handleNavClick('cari-ruang')}
            >
              Cari Ruang
            </button>
            <button
              type="button"
              className={`dash-nav-link ${activeNav === 'jadwal-saya' ? 'is-active' : ''}`}
              onClick={() => handleNavClick('jadwal-saya')}
            >
              Jadwal Saya
            </button>
            {user?.role === 'staff' && (
              <button
                type="button"
                className={`dash-nav-link ${activeNav === 'panel-staff' ? 'is-active' : ''}`}
                onClick={() => handleNavClick('panel-staff')}
              >
                Panel Staff
              </button>
            )}
          </nav>

          <div className="dash-nav-actions">
            {user ? (
              <>
                <NotificationBell
                  isOpen={showNotifications}
                  onToggle={() => {
                    setShowNotifications((v) => !v)
                    setShowUserMenu(false)
                  }}
                />

                <div className="dash-popover-wrap">
                  <button
                    type="button"
                    className="dash-user-pill"
                    onClick={() => {
                      setShowUserMenu((v) => !v)
                      setShowNotifications(false)
                    }}
                  >
                    <span className="dash-avatar" style={{ overflow: 'hidden' }}>
                      {user?.avatar_url ? (
                        <img
                          src={user.avatar_url}
                          alt={user?.name || 'Avatar'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        initials
                      )}
                    </span>
                    <span className="dash-user-name">{firstName}</span>
                  </button>

                  {showUserMenu && (
                    <div className="dash-popover" role="menu">
                      <div className="dash-user-meta">
                        <strong>{user?.name}</strong>
                        <span>{user?.email}</span>
                        <span className="role-pill">{user?.role || 'mahasiswa'}</span>
                      </div>
                      <button
                        type="button"
                        className="dash-logout-item"
                        style={{ marginBottom: '6px', color: '#e2e8f0' }}
                        onClick={() => {
                          handleNavClick('profil')
                          setShowUserMenu(false)
                        }}
                      >
                        <User size={15} />
                        <span>Profil & Pengaturan</span>
                      </button>
                      <button
                        type="button"
                        className="dash-logout-item"
                        onClick={handleLogoutClick}
                        disabled={loggingOut}
                      >
                        <LogOut size={15} />
                        <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                className="dash-login-btn"
                onClick={onOpenLogin}
              >
                <LogIn size={15} aria-hidden="true" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {(pullRefreshing || pullProgress > 0) && (
        <div className="pull-refresh-banner">
          <TelReserveLoader progress={pullProgress} isRefreshing={pullRefreshing} />
        </div>
      )}

      <main className="dash-main">
        {notice && (
          <div className={`alert-slot ${noticeVisible ? 'is-visible' : ''}`}>
            <div className="alert-slot-inner">
              <div className={`alert-banner alert-${notice.type}`} role="status">
                {notice.text}
              </div>
            </div>
          </div>
        )}

        {activeNav === 'beranda' && (
          <>
            <h1 className="page-main-title" style={{ marginBottom: '48px' }}>
              {user
                ? `Mau pinjam ruang apa hari ini, ${firstName}?`
                : 'Mau pinjam ruang apa hari ini?'}
            </h1>

            <section className="dash-section">
              {loadingDashboard ? (
                <TelReserveLoader label="Memuat rekomendasi ruang..." />
              ) : (
                <>
                  <div className="dash-room-grid">
                    {recommendedRooms.map((room) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        onSelect={() => handleOpenRoomCatalog(room)}
                      />
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px' }}>
                    <button
                      type="button"
                      className="dash-outline-btn"
                      onClick={() => {
                        setSelectedCapacity('')
                        setActiveNav('cari-ruang')
                        loadRooms('', '')
                      }}
                    >
                      Lihat Semua Ruangan
                    </button>
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {activeNav === 'cari-ruang' && user && bookingDraft && (
          <ReservationForm
            room={bookingDraft.room}
            dateLabel={bookingDraft.dateLabel}
            timeSlot={bookingDraft.timeSlot}
            onBack={() => onBookingDraftChange?.(null)}
            onConfirmed={({ room, dateLabel, timeSlot, reservation }) => {
              if (reservation) {
                setReservations((prev) => [
                  reservation,
                  ...prev.filter((item) => item.id !== reservation.id),
                ])
              }
              onBookingDraftChange?.(null)
              setSelectedRoom(null)
              setActiveNav('jadwal-saya')
              setNotice({
                type: 'success',
                text: `Peminjaman ${room.name} (${dateLabel}, ${timeSlot}) berhasil dikonfirmasi.`,
              })
              setHighlightNewSchedule(true)
              setTimeout(() => setHighlightNewSchedule(false), 2600)
              refreshUserDashboard()
              window.dispatchEvent(new Event('tel-reserve:notifications-updated'))
            }}
          />
        )}

        {activeNav === 'cari-ruang' && selectedRoom && !(user && bookingDraft) && (
          <RoomCatalogDetail
            room={selectedRoom}
            onBack={() => {
              setSelectedRoom(null)
              if (rooms.length === 0) {
                loadRooms('', '', selectedCategory)
              }
            }}
            onProceedToBooking={(draft) => {
              if (!user) {
                onRequireAuth?.(draft)
                return
              }
              onBookingDraftChange?.(draft)
            }}
          />
        )}

        {activeNav === 'cari-ruang' && !selectedRoom && (
          <section className="dash-section">
            <div className="dash-section-header" style={{ marginBottom: '48px' }}>
              <h1 className="explore-page-title">Jelajahi Ruang Kampus</h1>
            </div>

            <form
              className="explore-toolbar"
              onSubmit={(e) => {
                e.preventDefault()
                loadRooms(searchQuery, selectedCapacity, selectedCategory)
              }}
            >
              <div className="dash-search-input-wrap explore-search-wrap">
                <Search size={16} className="input-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="input-control"
                  placeholder="Cari nama ruang atau gedung..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="explore-pills" role="group" aria-label="Kategori Ruang">
                {CATEGORY_TABS.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    className={`explore-pill ${
                      selectedCategory === cat.value ? 'is-active' : ''
                    }`}
                    onClick={() => {
                      setSelectedCategory(cat.value)
                      loadRooms(searchQuery, selectedCapacity, cat.value)
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className={`explore-filter-btn ${
                  showCapacityFilter ? 'is-active' : ''
                }`}
                onClick={() => setShowCapacityFilter((v) => !v)}
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                <span>Filter</span>
              </button>
            </form>

            {showCapacityFilter && (
              <div className="explore-filter-drawer">
                <span className="field-label">Kapasitas:</span>
                <div className="explore-pills">
                  {CAPACITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value || 'all'}
                      type="button"
                      className={`explore-pill ${
                        selectedCapacity === opt.value ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        setSelectedCapacity(opt.value)
                        loadRooms(searchQuery, opt.value, selectedCategory)
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loadingRooms ? (
              <TelReserveLoader label="Mencari ruang..." />
            ) : rooms.length === 0 ? (
              <div className="dash-empty-card">
                Tidak ada ruang yang cocok dengan kata kunci tersebut.
              </div>
            ) : (
              <div className="dash-room-grid">
                {rooms.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    onSelect={() => handleOpenRoomCatalog(room)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeNav === 'jadwal-saya' && (
          !user ? (
            <section className="dash-section">
              <div className="dash-section-header" style={{ marginBottom: '48px' }}>
                <h1 className="page-main-title">Jadwal Saya</h1>
              </div>

              <div className="dash-empty-card">
                <p>Masuk terlebih dahulu untuk melihat riwayat peminjaman ruang dan sinkronisasi Google Calendar.</p>
                <button
                  type="button"
                  className="dash-search-btn"
                  style={{ marginTop: 10 }}
                  onClick={onOpenLogin}
                >
                  Masuk / Daftar Akun
                </button>
              </div>
            </section>
          ) : (
            <section className="dash-section">
              <div className="dash-section-header" style={{ marginBottom: '28px' }}>
                <div>
                  <h1 className="page-main-title">Jadwal &amp; Riwayat Peminjaman</h1>
                  <p className="dash-section-subtitle">
                    Pantau status pengajuan, riwayat peminjaman ruang, dan sinkronisasi Google Calendar.
                  </p>
                </div>
              </div>

              <GoogleCalendarBar onFeedback={setNotice} />

              <ReservationHistory
                reservations={reservations}
                nextSchedule={nextSchedule}
                highlightNewSchedule={highlightNewSchedule}
                cancellingId={cancellingId}
                onCancelReservation={handleCancelReservation}
                onExploreRooms={() => handleNavClick('cari-ruang')}
              />
            </section>
          )
        )}

        {activeNav === 'panel-staff' && user?.role === 'staff' && <StaffPanel />}

        {activeNav === 'profil' && user && (
          <ProfileSettings user={user} onUserUpdated={onUserUpdated} />
        )}

      </main>

      {bookingRoom && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pinjam Ruang">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 className="dash-section-title">{bookingRoom.name}</h2>
                <p className="room-card-building">{bookingRoom.building}</p>
              </div>
              <button
                type="button"
                className="icon-toggle-btn"
                onClick={() => setBookingRoom(null)}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="auth-form" onSubmit={handleBookingSubmit}>
              <div className="field-group">
                <label className="field-label" htmlFor="booking-schedule">
                  Waktu Peminjaman
                </label>
                <div className="input-box">
                  <Calendar size={16} className="input-icon" />
                  <input
                    id="booking-schedule"
                    type="text"
                    className="input-control"
                    value={bookingSchedule}
                    onChange={(e) => setBookingSchedule(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="booking-purpose">
                  Keperluan (opsional)
                </label>
                <div className="input-box">
                  <input
                    id="booking-purpose"
                    type="text"
                    className="input-control"
                    placeholder="Contoh: Diskusi tugas besar PBW2"
                    value={bookingPurpose}
                    onChange={(e) => setBookingPurpose(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={submittingBooking}
              >
                {submittingBooking && <Loader2 size={16} className="spin" />}
                <span>Konfirmasi Peminjaman</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function RoomCard({ room, onSelect }) {
  return (
    <article
      className="room-card"
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
    >
      <div className="room-card-thumb" aria-hidden="true">
        {room.image_url ? (
          <img
            src={room.image_url}
            alt={room.name}
            className="room-thumb-img"
            loading="lazy"
          />
        ) : (
          <Building2 size={28} strokeWidth={1.6} />
        )}
      </div>

      <div className="room-card-body">
        <div className="room-card-meta">
          <span className="room-capacity">
            <User size={13} aria-hidden="true" />
            <span>{room.capacity} orang</span>
          </span>
        </div>

        <h3 className="room-card-title">{room.name}</h3>
        <p className="room-card-building">{room.building}</p>
      </div>
    </article>
  )
}
