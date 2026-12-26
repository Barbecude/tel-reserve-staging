import { useEffect, useState } from 'react'
import { fetchCurrentUser, logoutUser } from './api/auth'
import AuthModal from './components/AuthModal'
import ChatbotWidget from './components/ChatbotWidget'
import Dashboard from './components/Dashboard'

export default function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authPromptMessage, setAuthPromptMessage] = useState(null)
  const [pendingBookingDraft, setPendingBookingDraft] = useState(null)
  const [bookingDraft, setBookingDraft] = useState(null)

  useEffect(() => {
    const token = localStorage.getItem('tel_reserve_token')
    if (!token) {
      return
    }

    fetchCurrentUser()
      .then((res) => {
        setUser(res.user || null)
      })
      .catch(() => {
        localStorage.removeItem('tel_reserve_token')
        setUser(null)
      })
  }, [])

  async function handleLogout() {
    setLoading(true)
    try {
      await logoutUser()
    } catch {
    } finally {
      localStorage.removeItem('tel_reserve_token')
      setUser(null)
      setBookingDraft(null)
      setPendingBookingDraft(null)
      setLoading(false)
    }
  }

  function handleRequireAuth(draft = null) {
    setPendingBookingDraft(draft)
    setAuthPromptMessage(
      draft?.room?.name
        ? `Silakan masuk atau daftar akun untuk meminjam ${draft.room.name}.`
        : 'Silakan masuk atau daftar akun untuk melanjutkan peminjaman ruang.'
    )
    setAuthModalOpen(true)
  }

  function handleOpenLogin() {
    setPendingBookingDraft(null)
    setAuthPromptMessage(null)
    setAuthModalOpen(true)
  }

  function handleCloseAuthModal() {
    setAuthModalOpen(false)
    setPendingBookingDraft(null)
    setAuthPromptMessage(null)
  }

  function handleAuthenticated(authenticatedUser) {
    setUser(authenticatedUser)
    setAuthModalOpen(false)
    setAuthPromptMessage(null)
    if (pendingBookingDraft) {
      setBookingDraft(pendingBookingDraft)
      setPendingBookingDraft(null)
    }
  }

  return (
    <>
      <Dashboard
        user={user}
        onUserUpdated={setUser}
        bookingDraft={bookingDraft}
        onBookingDraftChange={setBookingDraft}
        onRequireAuth={handleRequireAuth}
        onOpenLogin={handleOpenLogin}
        onLogout={handleLogout}
        loggingOut={loading}
      />

      <AuthModal
        isOpen={authModalOpen}
        promptMessage={authPromptMessage}
        onClose={handleCloseAuthModal}
        onAuthenticated={handleAuthenticated}
      />

      <ChatbotWidget user={user} onOpenLogin={handleOpenLogin} />
    </>
  )
}
