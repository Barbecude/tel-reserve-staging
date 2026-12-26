import { useState } from 'react'
import { Camera, KeyRound, Loader2, Save } from 'lucide-react'
import { updatePassword, updateProfile } from '../api/profile'

export default function ProfileSettings({ user, onUserUpdated }) {
  const [name, setName] = useState(user?.name || '')
  const [nimNip, setNimNip] = useState(user?.nim_nip || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar_url || '')
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const [feedback, setFeedback] = useState(null)

  function handleAvatarChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  async function handleProfileSubmit(event) {
    event.preventDefault()
    setFeedback(null)
    setSavingProfile(true)

    try {
      const res = await updateProfile({
        name,
        nim_nip: nimNip,
        phone,
        avatar: avatarFile,
      })
      onUserUpdated?.(res.user)
      setAvatarFile(null)
      if (res.user?.avatar_url) {
        setAvatarPreview(res.user.avatar_url)
      }
      setFeedback({ type: 'success', text: res.message || 'Profil berhasil diperbarui.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingProfile(false)
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault()
    setFeedback(null)
    setSavingPassword(true)

    try {
      const res = await updatePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setFeedback({ type: 'success', text: res.message || 'Kata sandi berhasil diperbarui.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <section className="dash-section" aria-label="Profil dan Pengaturan Akun">
      <div className="dash-section-head" style={{ marginBottom: '48px' }}>
        <h1 className="page-main-title">Profil & Pengaturan Akun</h1>
      </div>

      {feedback && (
        <div className={`alert-banner alert-${feedback.type}`} role="status" style={{ marginBottom: '16px' }}>
          {feedback.text}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '20px',
        }}
      >
        <form className="dash-hero-card" onSubmit={handleProfileSubmit} style={{ padding: '20px' }}>
          <h2 className="dash-section-title" style={{ fontSize: '16px', marginBottom: '16px' }}>
            Informasi Profil
          </h2>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '18px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '999px',
                overflow: 'hidden',
                background: 'rgba(225, 29, 72, 0.16)',
                border: '1px solid rgba(251, 113, 133, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fb7185',
                fontWeight: 700,
                fontSize: '20px',
                flexShrink: 0,
              }}
            >
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={user?.name || 'Avatar'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                (user?.name || 'U').charAt(0).toUpperCase()
              )}
            </div>

            <div>
              <label
                htmlFor="profile-avatar-input"
                className="dash-outline-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                }}
              >
                <Camera size={14} />
                <span>Ganti Foto Profil</span>
              </label>
              <input
                id="profile-avatar-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarChange}
                style={{ display: 'none' }}
              />
              <p style={{ margin: '6px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                JPG, PNG, atau WebP maksimal 2 MB.
              </p>
            </div>
          </div>

          <div className="auth-form">
            <div className="field-group">
              <label className="field-label" htmlFor="profile-name">
                Nama Lengkap
              </label>
              <div className="input-box">
                <input
                  id="profile-name"
                  type="text"
                  className="input-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="profile-email">
                Email Kampus
              </label>
              <div className="input-box">
                <input
                  id="profile-email"
                  type="email"
                  className="input-control"
                  value={user?.email || ''}
                  disabled
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="profile-nim">
                NIM / NIP
              </label>
              <div className="input-box">
                <input
                  id="profile-nim"
                  type="text"
                  className="input-control"
                  placeholder="Contoh: 607062500029"
                  value={nimNip}
                  onChange={(e) => setNimNip(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="profile-phone">
                Nomor WhatsApp / HP
              </label>
              <div className="input-box">
                <input
                  id="profile-phone"
                  type="text"
                  className="input-control"
                  placeholder="Contoh: 081234567890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="dash-search-btn"
              disabled={savingProfile}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              {savingProfile ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
              <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </div>
        </form>

        <form className="dash-hero-card" onSubmit={handlePasswordSubmit} style={{ padding: '20px' }}>
          <h2
            className="dash-section-title"
            style={{ fontSize: '16px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <KeyRound size={16} style={{ color: '#fb7185' }} />
            <span>Ubah Kata Sandi</span>
          </h2>

          <div className="auth-form">
            <div className="field-group">
              <label className="field-label" htmlFor="current-password">
                Kata Sandi Saat Ini
              </label>
              <div className="input-box">
                <input
                  id="current-password"
                  type="password"
                  className="input-control"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="new-password">
                Kata Sandi Baru
              </label>
              <div className="input-box">
                <input
                  id="new-password"
                  type="password"
                  className="input-control"
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="confirm-password">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="input-box">
                <input
                  id="confirm-password"
                  type="password"
                  className="input-control"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="dash-outline-btn"
              disabled={savingPassword}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              {savingPassword ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />}
              <span>{savingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
