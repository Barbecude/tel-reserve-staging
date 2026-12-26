import { useEffect, useState } from 'react'
import {
  Eye,
  EyeOff,
  Loader2,
  Mail,
  User,
  X,
} from 'lucide-react'
import { loginUser, registerUser } from '../api/auth'

const INITIAL_LOGIN = {
  email: '',
  password: '',
}

const INITIAL_REGISTER = {
  name: '',
  email: '',
  role: 'mahasiswa',
  password: '',
  password_confirmation: '',
}

export default function AuthModal({
  isOpen,
  promptMessage,
  onClose,
  onAuthenticated,
}) {
  const [activeTab, setActiveTab] = useState('login')
  const [loginForm, setLoginForm] = useState(INITIAL_LOGIN)
  const [registerForm, setRegisterForm] = useState(INITIAL_REGISTER)
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [showRegisterPassword, setShowRegisterPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    if (!isOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) {
    return null
  }

  function switchTab(tab) {
    setActiveTab(tab)
    setFeedback(null)
  }

  function handleDismiss() {
    setFeedback(null)
    onClose?.()
  }

  async function handleLoginSubmit(event) {
    event.preventDefault()
    setFeedback(null)
    setLoading(true)

    try {
      const res = await loginUser(loginForm)
      localStorage.setItem('tel_reserve_token', res.token)
      setLoginForm(INITIAL_LOGIN)
      setFeedback(null)
      onAuthenticated?.(res.user)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message,
      })
    } finally {
      setLoading(false)
    }
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault()
    setFeedback(null)
    setLoading(true)

    try {
      const res = await registerUser(registerForm)
      localStorage.setItem('tel_reserve_token', res.token)
      setRegisterForm(INITIAL_REGISTER)
      setFeedback(null)
      onAuthenticated?.(res.user)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="modal-backdrop auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Autentikasi Tel Reserve"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleDismiss()
        }
      }}
    >
      <section className="auth-card auth-modal-card">
        <div className="auth-modal-header">
          <header className="brand-row" style={{ marginBottom: 0 }}>
            <span
              className="brand-name"
              style={{
                fontSize: '36px',
                lineHeight: 1.05,
                letterSpacing: '-0.04em',
                display: 'inline-flex',
                alignItems: 'baseline',
              }}
            >
              <span style={{ fontWeight: 800, color: '#f8fafc' }}>Tel</span>
              <span
                style={{
                  fontWeight: 400,
                  color: '#e11d48',
                  fontFamily: '"Playwrite AU SA", cursive',
                  fontSize: '0.82em',
                  marginLeft: '5px',
                }}
              >
                Reserve
              </span>
            </span>
          </header>
          <button
            type="button"
            className="icon-toggle-btn"
            onClick={handleDismiss}
            aria-label="Tutup dialog masuk"
          >
            <X size={18} />
          </button>
        </div>

        <h1 className="auth-title">
          Pinjam ruang kampus jadi lebih mudah
        </h1>
        <p className="auth-subtitle">
          Untuk mahasiswa dan staff Telkom University
        </p>

        {promptMessage && !feedback && (
          <div className="alert-banner alert-info" role="status">
            {promptMessage}
          </div>
        )}

        {feedback && (
          <div
            className={`alert-banner alert-${feedback.type}`}
            role="status"
          >
            {feedback.text}
          </div>
        )}

        <div className="auth-tabs" role="tablist" aria-label="Mode Akun">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'login'}
            className={`auth-tab ${activeTab === 'login' ? 'is-active' : ''}`}
            onClick={() => switchTab('login')}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'register'}
            className={`auth-tab ${activeTab === 'register' ? 'is-active' : ''}`}
            onClick={() => switchTab('register')}
          >
            Daftar Akun
          </button>
        </div>

        {activeTab === 'login' ? (
          <form className="auth-form" onSubmit={handleLoginSubmit}>
            <div className="field-group">
              <label className="field-label" htmlFor="login-email">
                Email Kampus
              </label>
              <div className="input-box">
                <User size={16} className="input-icon" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  className="input-control"
                  placeholder="budi.santoso@student.telkomuniversity.ac.id"
                  value={loginForm.email}
                  onChange={(e) =>
                    setLoginForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="login-password">
                Kata Sandi
              </label>
              <div className="input-box">
                <input
                  id="login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  className="input-control"
                  placeholder="••••••••••••"
                  value={loginForm.password}
                  onChange={(e) =>
                    setLoginForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  aria-label={
                    showLoginPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Lihat kata sandi'
                  }
                >
                  {showLoginPassword ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading && <Loader2 size={16} className="spin" />}
              <span>Masuk Sekarang</span>
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleRegisterSubmit}>
            <div className="field-group">
              <label className="field-label" htmlFor="register-name">
                Nama Lengkap
              </label>
              <div className="input-box">
                <User size={16} className="input-icon" aria-hidden="true" />
                <input
                  id="register-name"
                  type="text"
                  className="input-control"
                  placeholder="Budi Santoso"
                  value={registerForm.name}
                  onChange={(e) =>
                    setRegisterForm((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  autoComplete="name"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="register-email">
                Email Kampus
              </label>
              <div className="input-box">
                <Mail size={16} className="input-icon" aria-hidden="true" />
                <input
                  id="register-email"
                  type="email"
                  className="input-control"
                  placeholder="budi.santoso@student.telkomuniversity.ac.id"
                  value={registerForm.email}
                  onChange={(e) =>
                    setRegisterForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="register-password">
                Kata Sandi
              </label>
              <div className="input-box">
                <input
                  id="register-password"
                  type={showRegisterPassword ? 'text' : 'password'}
                  className="input-control"
                  placeholder="Minimal 8 karakter"
                  value={registerForm.password}
                  onChange={(e) =>
                    setRegisterForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() => setShowRegisterPassword((v) => !v)}
                  aria-label={
                    showRegisterPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Lihat kata sandi'
                  }
                >
                  {showRegisterPassword ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>
              </div>
            </div>

            <div className="field-group">
              <label
                className="field-label"
                htmlFor="register-password-confirm"
              >
                Konfirmasi Kata Sandi
              </label>
              <div className="input-box">
                <input
                  id="register-password-confirm"
                  type={showRegisterPassword ? 'text' : 'password'}
                  className="input-control"
                  placeholder="Ulangi kata sandi"
                  value={registerForm.password_confirmation}
                  onChange={(e) =>
                    setRegisterForm((prev) => ({
                      ...prev,
                      password_confirmation: e.target.value,
                    }))
                  }
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading && <Loader2 size={16} className="spin" />}
              <span>Daftar Sekarang</span>
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
