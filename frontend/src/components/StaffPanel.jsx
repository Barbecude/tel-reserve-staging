import { useEffect, useState } from 'react'
import {
  Building2,
  CalendarCheck,
  Check,
  Clock,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import {
  approveStaffReservation,
  createStaffRoom,
  deleteStaffRoom,
  fetchStaffOverview,
  rejectStaffReservation,
  updateStaffRoom,
} from '../api/staff'

const EMPTY_FORM = {
  name: '',
  building: '',
  capacity: '10',
  category: 'diskusi',
  status: 'Tersedia',
  highlight: '',
  facilities: 'Wi-Fi Kampus, Smart TV & HDMI',
  is_recommended: false,
}

export default function StaffPanel() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const [reservationFilter, setReservationFilter] = useState('all')
  const [approvingId, setApprovingId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejecting, setRejecting] = useState(false)

  useEffect(() => {
    let mounted = true

    fetchStaffOverview()
      .then((res) => {
        if (mounted) setData(res)
      })
      .catch((err) => {
        if (mounted) setError(err.message)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview)
      }
    }
  }, [photoPreview])

  async function reloadOverview() {
    try {
      const res = await fetchStaffOverview()
      setData(res)
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  function openCreateModal() {
    setEditingRoom(null)
    setForm(EMPTY_FORM)
    setPhotoFile(null)
    setPhotoPreview('')
    setNotice(null)
    setModalOpen(true)
  }

  function openEditModal(room) {
    setEditingRoom(room)
    setForm({
      name: room.name || '',
      building: room.building || '',
      capacity: String(room.capacity ?? 10),
      category: room.category || 'diskusi',
      status: room.status || 'Tersedia',
      highlight: room.highlight || '',
      facilities: Array.isArray(room.facilities)
        ? room.facilities.join(', ')
        : '',
      is_recommended: Boolean(room.is_recommended),
    })
    setPhotoFile(null)
    setPhotoPreview(room.image_url || '')
    setNotice(null)
    setModalOpen(true)
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (photoPreview && photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview)
    }

    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  async function handleFormSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setNotice(null)

    const payload = new FormData()
    payload.append('name', form.name.trim())
    payload.append('building', form.building.trim())
    payload.append('capacity', String(Number(form.capacity) || 1))
    payload.append('category', form.category)
    payload.append('status', form.status.trim() || 'Tersedia')
    payload.append(
      'highlight',
      form.highlight.trim() || 'Tersedia untuk dipinjam'
    )
    payload.append('facilities', form.facilities)
    payload.append('is_recommended', form.is_recommended ? '1' : '0')
    if (photoFile) {
      payload.append('photo', photoFile)
    }

    try {
      if (editingRoom) {
        const res = await updateStaffRoom(editingRoom.id, payload)
        setNotice({ type: 'success', text: res.message })
      } else {
        const res = await createStaffRoom(payload)
        setNotice({ type: 'success', text: res.message })
      }

      setModalOpen(false)
      await reloadOverview()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(room) {
    if (!window.confirm(`Hapus ruangan "${room.name}"?`)) {
      return
    }

    setDeletingId(room.id)
    setNotice(null)

    try {
      const res = await deleteStaffRoom(room.id)
      setNotice({ type: 'success', text: res.message })
      await reloadOverview()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setDeletingId(null)
    }
  }

  async function handleApproveReservation(item) {
    setApprovingId(item.id)
    setNotice(null)

    try {
      const res = await approveStaffReservation(item.id)
      setNotice({ type: 'success', text: res.message })
      await reloadOverview()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setApprovingId(null)
    }
  }

  async function handleRejectSubmit(event) {
    event.preventDefault()
    if (!rejectTarget) return

    setRejecting(true)
    setNotice(null)

    try {
      const res = await rejectStaffReservation(rejectTarget.id, rejectReason)
      setNotice({ type: 'success', text: res.message })
      setRejectTarget(null)
      setRejectReason('')
      await reloadOverview()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setRejecting(false)
    }
  }

  if (loading) {
    return (
      <section className="dash-section">
        <div
          className="dash-empty-card"
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Loader2 size={16} className="spin" />
          <span>Memuat Panel Staff...</span>
        </div>
      </section>
    )
  }

  if (error) {
    return (
      <section className="dash-section">
        <div className="alert-banner alert-error" role="status">
          {error}
        </div>
      </section>
    )
  }

  const stats = data?.stats || {
    total_rooms: 0,
    total_reservations: 0,
    pending_reservations: 0,
    total_users: 0,
  }
  const rooms = data?.rooms || []
  const reservations = data?.reservations || []
  const filteredReservations =
    reservationFilter === 'all'
      ? reservations
      : reservations.filter((item) => item.status === reservationFilter)

  return (
    <section className="dash-section" aria-label="Panel Staff">
      <div className="dash-section-head" style={{ marginBottom: '48px' }}>
        <h1 className="page-main-title">Panel Staff Pengelola</h1>
      </div>

      {notice && !modalOpen && (
        <div className={`alert-banner alert-${notice.type}`} role="status">
          {notice.text}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '16px',
          marginBottom: '28px',
        }}
      >
        <div className="dash-hero-card" style={{ padding: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#94a3b8',
              fontSize: '12.5px',
            }}
          >
            <Building2 size={15} />
            <span>Total Ruangan</span>
          </div>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: '24px',
              fontWeight: 700,
              color: '#f8fafc',
            }}
          >
            {stats.total_rooms}
          </p>
        </div>

        <div className="dash-hero-card" style={{ padding: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#94a3b8',
              fontSize: '12.5px',
            }}
          >
            <CalendarCheck size={15} />
            <span>Total Peminjaman</span>
          </div>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: '24px',
              fontWeight: 700,
              color: '#f8fafc',
            }}
          >
            {stats.total_reservations}
          </p>
        </div>

        <div className="dash-hero-card" style={{ padding: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#94a3b8',
              fontSize: '12.5px',
            }}
          >
            <Clock size={15} />
            <span>Menunggu Persetujuan</span>
          </div>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: '24px',
              fontWeight: 700,
              color: '#fbbf24',
            }}
          >
            {stats.pending_reservations ?? 0}
          </p>
        </div>

        <div className="dash-hero-card" style={{ padding: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#94a3b8',
              fontSize: '12.5px',
            }}
          >
            <Users size={15} />
            <span>Total Pengguna</span>
          </div>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: '24px',
              fontWeight: 700,
              color: '#f8fafc',
            }}
          >
            {stats.total_users}
          </p>
        </div>
      </div>

      <div className="staff-crud-header">
        <h2 className="dash-section-title" style={{ fontSize: '16px' }}>
          Kelola Fasilitas &amp; Ruangan
        </h2>

        <button
          type="button"
          className="dash-search-btn staff-add-btn"
          onClick={openCreateModal}
        >
          <Plus size={16} aria-hidden="true" />
          <span>Tambah Ruangan</span>
        </button>
      </div>

      {rooms.length === 0 ? (
        <div className="dash-empty-card" style={{ marginBottom: '28px' }}>
          <p>Belum ada data ruangan.</p>
        </div>
      ) : (
        <div className="staff-room-list">
          {rooms.map((room) => (
            <div key={room.id} className="staff-room-row">
              <div className="staff-room-info">
                <div className="staff-room-thumb" aria-hidden="true">
                  {room.image_url ? (
                    <img
                      src={room.image_url}
                      alt={room.name}
                      className="room-thumb-img"
                    />
                  ) : (
                    <Building2 size={20} />
                  )}
                </div>

                <div>
                  <div className="staff-room-title-row">
                    <h3 className="room-card-title" style={{ marginBottom: 0 }}>
                      {room.name}
                    </h3>
                  </div>
                  <p className="room-card-building" style={{ margin: '4px 0' }}>
                    {room.building} &bull; {room.capacity} orang &bull;{' '}
                    {room.category}
                  </p>
                  <p className="dash-schedule-meta">
                    {Array.isArray(room.facilities)
                      ? room.facilities.join(', ')
                      : ''}
                  </p>
                </div>
              </div>

              <div className="staff-room-actions">
                <button
                  type="button"
                  className="staff-action-btn"
                  onClick={() => openEditModal(room)}
                >
                  <Pencil size={14} aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  className="staff-action-btn is-danger"
                  disabled={deletingId === room.id}
                  onClick={() => handleDelete(room)}
                >
                  {deletingId === room.id ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <Trash2 size={14} aria-hidden="true" />
                  )}
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="staff-crud-header">
        <h2 className="dash-section-title" style={{ fontSize: '16px' }}>
          Persetujuan &amp; Peminjaman Masuk
        </h2>

        <div className="explore-pills" role="group" aria-label="Filter status peminjaman">
          {[
            { value: 'all', label: 'Semua' },
            { value: 'pending', label: 'Menunggu' },
            { value: 'confirmed', label: 'Disetujui' },
            { value: 'rejected', label: 'Ditolak' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`explore-pill ${reservationFilter === tab.value ? 'is-active' : ''}`}
              onClick={() => setReservationFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredReservations.length === 0 ? (
        <div className="dash-empty-card">
          <p>Belum ada pengajuan peminjaman ruangan pada filter ini.</p>
        </div>
      ) : (
        <div className="dash-reservation-list">
          {filteredReservations.map((item) => (
            <div key={item.id} className="dash-reservation-item">
              <div>
                <h3 className="room-card-title">
                  {item.room?.name || 'Ruangan'}
                </h3>
                <p className="room-card-building">
                  Peminjam: {item.user?.name || '-'} ({item.user?.email || '-'})
                </p>
                <p className="dash-schedule-meta">
                  {item.schedule_label}
                  {item.purpose ? ` • ${item.purpose}` : ''}
                  {item.attendee_count ? ` • ${item.attendee_count} orang` : ''}
                </p>
              </div>
              <div className="staff-approval-actions">
                <span
                  className={`status-badge ${
                    item.status === 'pending'
                      ? 'is-busy'
                      : item.status === 'rejected'
                        ? 'is-rejected'
                        : ''
                  }`}
                >
                  {item.status === 'confirmed'
                    ? 'Terkonfirmasi'
                    : item.status === 'pending'
                      ? 'Menunggu'
                      : item.status === 'rejected'
                        ? 'Ditolak'
                        : item.status === 'cancelled'
                          ? 'Dibatalkan'
                          : item.status}
                </span>

                {item.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      className="staff-action-btn staff-approve-btn"
                      disabled={approvingId === item.id}
                      onClick={() => handleApproveReservation(item)}
                    >
                      {approvingId === item.id ? (
                        <Loader2 size={14} className="spin" />
                      ) : (
                        <Check size={14} aria-hidden="true" />
                      )}
                      <span>Setujui</span>
                    </button>

                    <button
                      type="button"
                      className="staff-action-btn is-danger"
                      onClick={() => {
                        setRejectTarget(item)
                        setRejectReason('')
                      }}
                    >
                      <XCircle size={14} aria-hidden="true" />
                      <span>Tolak</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Tolak Peminjaman"
        >
          <div className="modal-card staff-modal-card">
            <div className="modal-header">
              <div>
                <h2 className="dash-section-title">Tolak Peminjaman</h2>
                <p className="room-card-building" style={{ marginBottom: 0 }}>
                  {rejectTarget.room?.name} &bull; {rejectTarget.schedule_label}
                </p>
              </div>
              <button
                type="button"
                className="icon-toggle-btn"
                onClick={() => setRejectTarget(null)}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="auth-form" onSubmit={handleRejectSubmit}>
              <div className="field-group">
                <label className="field-label" htmlFor="reject-reason">
                  Alasan Penolakan (opsional)
                </label>
                <div className="input-box">
                  <input
                    id="reject-reason"
                    type="text"
                    className="input-control"
                    placeholder="Contoh: Ruangan dipakai kegiatan fakultas"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="btn-primary" disabled={rejecting}>
                {rejecting && <Loader2 size={16} className="spin" />}
                <span>Konfirmasi Penolakan</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingRoom ? 'Edit Ruangan' : 'Tambah Ruangan'}
        >
          <div className="modal-card staff-modal-card">
            <div className="modal-header">
              <div>
                <h2 className="dash-section-title">
                  {editingRoom ? 'Edit Ruangan' : 'Tambah Ruangan Baru'}
                </h2>
                <p className="room-card-building" style={{ marginBottom: 0 }}>
                  Lengkapi informasi fasilitas dan unggah foto ruangan.
                </p>
              </div>
              <button
                type="button"
                className="icon-toggle-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            {notice && (
              <div
                className={`alert-banner alert-${notice.type}`}
                role="status"
              >
                {notice.text}
              </div>
            )}

            <form className="auth-form" onSubmit={handleFormSubmit}>
              <div className="booking-row-two">
                <div className="field-group">
                  <label className="field-label" htmlFor="room-name">
                    Nama Ruangan
                  </label>
                  <div className="input-box">
                    <input
                      id="room-name"
                      type="text"
                      className="input-control"
                      placeholder="Contoh: Lab AI Tel-U"
                      value={form.name}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, name: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="room-building">
                    Gedung &amp; Lantai
                  </label>
                  <div className="input-box">
                    <input
                      id="room-building"
                      type="text"
                      className="input-control"
                      placeholder="Contoh: Gedung TULT Lt. 9"
                      value={form.building}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, building: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="booking-row-two">
                <div className="field-group">
                  <label className="field-label" htmlFor="room-capacity">
                    Kapasitas (Orang)
                  </label>
                  <div className="input-box">
                    <input
                      id="room-capacity"
                      type="number"
                      min={1}
                      max={2000}
                      className="input-control"
                      value={form.capacity}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, capacity: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="room-category">
                    Kategori
                  </label>
                  <div className="input-box">
                    <select
                      id="room-category"
                      className="dash-select catalog-date-select"
                      value={form.category}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, category: e.target.value }))
                      }
                    >
                      <option value="diskusi">Ruang Diskusi</option>
                      <option value="kelas">Kelas</option>
                      <option value="aula">Aula</option>
                      <option value="lab">Lab</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="booking-row-two">
                <div className="field-group">
                  <label className="field-label" htmlFor="room-status">
                    Status
                  </label>
                  <div className="input-box">
                    <input
                      id="room-status"
                      type="text"
                      className="input-control"
                      placeholder="Tersedia"
                      value={form.status}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, status: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="room-highlight">
                    Highlight
                  </label>
                  <div className="input-box">
                    <input
                      id="room-highlight"
                      type="text"
                      className="input-control"
                      placeholder="Tersedia untuk sesi sore"
                      value={form.highlight}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, highlight: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="room-facilities">
                  Fasilitas (pisahkan dengan koma)
                </label>
                <div className="input-box">
                  <input
                    id="room-facilities"
                    type="text"
                    className="input-control"
                    placeholder="Wi-Fi Kampus, Smart TV & HDMI, 10 Kursi & Meja"
                    value={form.facilities}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, facilities: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="room-photo">
                  Foto Ruangan (JPG, PNG, WEBP maks. 2MB)
                </label>
                <label className="photo-upload-box" htmlFor="room-photo">
                  <input
                    id="room-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    style={{ display: 'none' }}
                  />
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Pratinjau foto ruangan"
                      className="photo-preview-img"
                    />
                  ) : (
                    <div className="photo-upload-placeholder">
                      <ImagePlus size={20} />
                      <span>Pilih berkas foto ruangan</span>
                    </div>
                  )}
                </label>
              </div>

              <label className="staff-checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_recommended}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_recommended: e.target.checked }))
                  }
                />
                <span>Tampilkan di Pilihan Ruang Untukmu (Beranda)</span>
              </label>

              <button type="submit" className="btn-primary" disabled={saving}>
                {saving && <Loader2 size={16} className="spin" />}
                <span>
                  {editingRoom ? 'Simpan Perubahan' : 'Simpan Ruangan'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
