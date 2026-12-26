import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Trash2, X } from 'lucide-react'
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications'

export default function NotificationBell({ isOpen, onToggle }) {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState(null)
  const [toastVisible, setToastVisible] = useState(false)
  const latestSeenIdRef = useRef(null)

  function showToastFor(item) {
    setToast(item)
    requestAnimationFrame(() => setToastVisible(true))
  }

  useEffect(() => {
    if (!toast) {
      setToastVisible(false)
      return undefined
    }
    const hideTimer = setTimeout(() => setToastVisible(false), 4000)
    const clearTimer = setTimeout(() => setToast(null), 4350)
    return () => {
      clearTimeout(hideTimer)
      clearTimeout(clearTimer)
    }
  }, [toast])

  async function loadNotifications() {
    setLoading(true)
    try {
      const res = await fetchNotifications()
      const list = res.notifications || []
      setNotifications(list)
      setUnreadCount(res.unread_count || 0)

      const newest = list[0]
      if (newest) {
        if (
          latestSeenIdRef.current !== null &&
          newest.id > latestSeenIdRef.current &&
          !newest.read_at &&
          newest.title !== 'Peminjaman Berhasil Dibuat'
        ) {
          showToastFor(newest)
        }
        latestSeenIdRef.current = Math.max(latestSeenIdRef.current ?? 0, newest.id)
      } else if (latestSeenIdRef.current === null) {
        latestSeenIdRef.current = 0
      }
    } catch {
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadNotifications()

    const handleRefreshEvent = () => loadNotifications()
    window.addEventListener('tel-reserve:notifications-updated', handleRefreshEvent)
    const intervalId = setInterval(loadNotifications, 15000)

    return () => {
      window.removeEventListener('tel-reserve:notifications-updated', handleRefreshEvent)
      clearInterval(intervalId)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      loadNotifications()
    }
  }, [isOpen])

  async function handleMarkRead(id) {
    try {
      await markNotificationRead(id)
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, read_at: new Date().toISOString() } : item
        )
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch {
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead()
      const now = new Date().toISOString()
      setNotifications((prev) => prev.map((item) => ({ ...item, read_at: item.read_at || now })))
      setUnreadCount(0)
    } catch {
    }
  }

  async function handleDelete(id, wasUnread) {
    try {
      await deleteNotification(id)
      setNotifications((prev) => prev.filter((item) => item.id !== id))
      if (wasUnread) {
        setUnreadCount((prev) => Math.max(0, prev - 1))
      }
    } catch {
    }
  }

  return (
    <div className="dash-popover-wrap">
      <button
        type="button"
        className="dash-icon-btn"
        aria-label="Notifikasi"
        onClick={onToggle}
        style={{ position: 'relative' }}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              minWidth: '16px',
              height: '16px',
              padding: '0 4px',
              borderRadius: '999px',
              background: '#e11d48',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 700,
              lineHeight: '16px',
              textAlign: 'center',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="dash-popover"
          role="dialog"
          aria-label="Notifikasi"
          style={{ width: '320px', maxHeight: '380px', overflowY: 'auto' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '8px',
            }}
          >
            <p className="dash-popover-title" style={{ margin: 0 }}>
              Notifikasi {unreadCount > 0 ? `(${unreadCount})` : ''}
            </p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  color: '#fb7185',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <CheckCheck size={14} />
                <span>Tandai semua</span>
              </button>
            )}
          </div>

          {loading && notifications.length === 0 ? (
            <p className="dash-popover-text">Memuat notifikasi...</p>
          ) : notifications.length === 0 ? (
            <p className="dash-popover-text">Belum ada notifikasi baru.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {notifications.map((item) => {
                const isUnread = !item.read_at
                return (
                  <div
                    key={item.id}
                    onClick={() => isUnread && handleMarkRead(item.id)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: isUnread ? '#1b2130' : 'rgba(255, 255, 255, 0.03)',
                      border: 'none',
                      cursor: isUnread ? 'pointer' : 'default',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '8px',
                      }}
                    >
                      <strong
                        style={{
                          fontSize: '12.5px',
                          color: isUnread ? '#f8fafc' : '#94a3b8',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        {isUnread && (
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '999px',
                              background: '#e11d48',
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <span>{item.title}</span>
                      </strong>
                      <button
                        type="button"
                        aria-label="Hapus notifikasi"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(item.id, isUnread)
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '2px',
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p
                      style={{
                        margin: '4px 0 0',
                        fontSize: '12px',
                        color: '#cbd5e1',
                        lineHeight: 1.4,
                      }}
                    >
                      {item.message}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {toast && (
        <div
          className={`notif-toast${toastVisible ? ' is-visible' : ''}`}
          role="status"
          aria-live="polite"
          onClick={() => {
            if (!toast.read_at) handleMarkRead(toast.id)
            setToastVisible(false)
          }}
        >
          <span className="notif-toast-dot" aria-hidden="true" />
          <div className="notif-toast-body">
            <strong className="notif-toast-title">{toast.title}</strong>
            <p className="notif-toast-msg">{toast.message}</p>
          </div>
          <button
            type="button"
            className="notif-toast-close"
            aria-label="Tutup notifikasi"
            onClick={(e) => {
              e.stopPropagation()
              setToastVisible(false)
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}
