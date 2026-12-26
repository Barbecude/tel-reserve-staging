import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  LogIn,
  RotateCcw,
  SquarePen,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react'
import { connectGoogleCalendar } from '../api/calendar'
import { sendChatMessage } from '../api/chatbot'
import GradientASCII from './GradientASCII'

function GoogleCalendarIcon({ size = 15 }) {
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

const MIN_THINKING_MS = 2600

const GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', short: 'Flash', desc: 'Cepat & seimbang' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', short: 'Lite', desc: 'Paling ringan & responsif' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', short: 'Pro', desc: 'Analisis lebih mendalam' },
]

function GeminiIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="gemini2025Clip">
          <path d="M12 1C12.35 7.15 16.85 11.65 23 12C16.85 12.35 12.35 16.85 12 23C11.65 16.85 7.15 12.35 1 12C7.15 11.65 11.65 7.15 12 1Z" />
        </clipPath>
        <radialGradient id="gemBlue" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(18 12) rotate(90) scale(13)">
          <stop offset="0%" stopColor="#3186FF" />
          <stop offset="100%" stopColor="#3186FF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gemRed" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(12 5) rotate(90) scale(11)">
          <stop offset="0%" stopColor="#FC413D" />
          <stop offset="100%" stopColor="#FC413D" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gemYellow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(5 12) rotate(90) scale(11)">
          <stop offset="0%" stopColor="#FFBA00" />
          <stop offset="100%" stopColor="#FFBA00" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gemGreen" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(12 19) rotate(90) scale(11)">
          <stop offset="0%" stopColor="#00AC47" />
          <stop offset="100%" stopColor="#00AC47" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath="url(#gemini2025Clip)">
        <rect width="24" height="24" fill="#3186FF" />
        <rect width="24" height="24" fill="url(#gemRed)" />
        <rect width="24" height="24" fill="url(#gemYellow)" />
        <rect width="24" height="24" fill="url(#gemGreen)" />
        <rect width="24" height="24" fill="url(#gemBlue)" />
      </g>
    </svg>
  )
}

const LIVE_THINKING_STEPS = [
  'Memahami pertanyaan pengguna',
  'Membaca katalog ruangan & jadwal kampus',
  'Menyusun rekomendasi terbaik',
]

function MinimalSpinner() {
  return <span className="cot-spinner" aria-hidden="true" />
}

function renderInlineBold(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    return <span key={idx}>{part}</span>
  })
}

function FormattedReply({ content }) {
  const lines = content.split('\n')
  const blocks = []
  let listItems = []

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems })
      listItems = []
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushList()
      continue
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      listItems.push(trimmed.replace(/^[-*•]\s+/, ''))
    } else if (/^\d+\.\s+/.test(trimmed)) {
      listItems.push(trimmed.replace(/^\d+\.\s+/, ''))
    } else {
      flushList()
      blocks.push({ type: 'p', text: trimmed })
    }
  }
  flushList()

  return (
    <div className="chatbot-formatted">
      {blocks.map((block, idx) =>
        block.type === 'list' ? (
          <ul key={idx} className="chatbot-list">
            {block.items.map((item, i) => (
              <li key={i}>{renderInlineBold(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={idx} className="chatbot-paragraph">
            {renderInlineBold(block.text)}
          </p>
        )
      )}
    </div>
  )
}

function LiveThinking() {
  return (
    <div className="cot-live-row">
      <span className="cot-shimmer-text">Berpikir...</span>
    </div>
  )
}

export default function ChatbotWidget({ user, onOpenLogin }) {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [connectingCalendar, setConnectingCalendar] = useState(false)
  const [glowMounted, setGlowMounted] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const [feedbacks, setFeedbacks] = useState({})
  const [selectedModel, setSelectedModel] = useState(GEMINI_MODELS[0].id)
  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const [isMultiline, setIsMultiline] = useState(false)
  const [error, setError] = useState('')
  const bodyRef = useRef(null)
  const textareaRef = useRef(null)
  const modelMenuRef = useRef(null)

  useEffect(() => {
    function handleOutsideClick(event) {
      if (modelMenuRef.current && !modelMenuRef.current.contains(event.target)) {
        setModelMenuOpen(false)
      }
    }
    if (modelMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick)
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [modelMenuOpen])

  useEffect(() => {
    document.body.classList.toggle('chatbot-sidebar-open', isOpen)
    return () => {
      document.body.classList.remove('chatbot-sidebar-open')
    }
  }, [isOpen])

  useEffect(() => {
    if (isOpen) {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = bodyRef.current.scrollHeight
      }
      setTimeout(() => textareaRef.current?.focus(), 140)
    }
  }, [isOpen, messages, loading])

  useEffect(() => {
    if (!loading) {
      const fadeTimer = setTimeout(() => setGlowMounted(false), 2500)
      return () => clearTimeout(fadeTimer)
    }
    setGlowMounted(true)
  }, [loading])

  function resizeTextarea(el, nextValue = '') {
    if (!el) return
    if (!nextValue) {
      el.style.height = 'auto'
      el.style.overflowY = 'hidden'
      setIsMultiline(false)
      return
    }
    el.style.height = 'auto'
    const nextHeight = el.scrollHeight
    const shouldExpand = !isMultiline && (nextValue.includes('\n') || nextHeight > 32)
    const shouldCollapse = isMultiline && !nextValue.includes('\n') && nextValue.length < 18

    if (shouldExpand) {
      setIsMultiline(true)
      requestAnimationFrame(() => {
        if (!textareaRef.current) return
        textareaRef.current.style.height = 'auto'
        const h = textareaRef.current.scrollHeight
        textareaRef.current.style.height = `${Math.min(h, 140)}px`
        textareaRef.current.style.overflowY = h > 140 ? 'auto' : 'hidden'
      })
      return
    }

    if (shouldCollapse) {
      setIsMultiline(false)
      el.style.height = 'auto'
      el.style.overflowY = 'hidden'
      return
    }

    el.style.height = `${Math.min(nextHeight, 140)}px`
    el.style.overflowY = nextHeight > 140 ? 'auto' : 'hidden'
  }

  async function handleSend(textOverride = null) {
    const text = (textOverride ?? input).trim()
    if (!text || loading) return

    const history = messages.slice(-8).map((item) => ({
      role: item.role,
      content: item.content.slice(0, 1400),
    }))

    setError('')
    setInput('')
    setIsMultiline(false)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    const clientStart = performance.now()
    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', content: text }])
    setLoading(true)

    try {
      const res = await sendChatMessage(text, history, selectedModel)
      const elapsedSoFar = performance.now() - clientStart
      if (elapsedSoFar < MIN_THINKING_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_THINKING_MS - elapsedSoFar))
      }
      const elapsed = Math.max(res.duration_ms || 0, Math.round(performance.now() - clientStart))
      if (res.action?.reservation_created) {
        window.dispatchEvent(new Event('tel-reserve:notifications-updated'))
        window.dispatchEvent(
          new CustomEvent('tel-reserve:reservation-created', {
            detail: { reservation: res.action.reservation || null },
          })
        )
      }
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: res.reply,
          model: res.model,
          durationMs: elapsed,
          toolsUsed: res.tools_used || [],
          action: res.action || null,
        },
      ])
    } catch (err) {
      setError(err.message || 'Gagal menghubungi asisten AI.')
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSend()
    }
  }

  function handleClear() {
    setMessages([])
    setFeedbacks({})
    setError('')
  }

  function handleFeedback(id, value) {
    setFeedbacks((prev) => ({
      ...prev,
      [id]: prev[id] === value ? null : value,
    }))
  }

  async function handleRegenerate(assistantIndex) {
    if (loading) return

    let userPrompt = null
    let userIndex = -1
    for (let i = assistantIndex - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        userPrompt = messages[i].content
        userIndex = i
        break
      }
    }
    if (!userPrompt) return

    const priorMessages = messages.slice(0, userIndex)
    const history = priorMessages.slice(-8).map((item) => ({
      role: item.role,
      content: item.content.slice(0, 1400),
    }))

    setError('')
    setMessages(messages.slice(0, assistantIndex))
    setLoading(true)
    const clientStart = performance.now()

    try {
      const res = await sendChatMessage(userPrompt, history, selectedModel)
      const elapsedSoFar = performance.now() - clientStart
      if (elapsedSoFar < MIN_THINKING_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_THINKING_MS - elapsedSoFar))
      }
      const elapsed = Math.max(res.duration_ms || 0, Math.round(performance.now() - clientStart))
      if (res.action?.reservation_created) {
        window.dispatchEvent(new Event('tel-reserve:notifications-updated'))
        window.dispatchEvent(
          new CustomEvent('tel-reserve:reservation-created', {
            detail: { reservation: res.action.reservation || null },
          })
        )
      }
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: res.reply,
          model: res.model,
          durationMs: elapsed,
          toolsUsed: res.tools_used || [],
          action: res.action || null,
        },
      ])
    } catch (err) {
      setError(err.message || 'Gagal mengulangi jawaban AI.')
    } finally {
      setLoading(false)
    }
  }

  function handleCopy(id, content) {
    navigator.clipboard?.writeText(content).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1600)
    })
  }

  async function handleConnectCalendar() {
    if (connectingCalendar) return
    setConnectingCalendar(true)
    setError('')
    try {
      const res = await connectGoogleCalendar()
      if (res.url) {
        window.location.href = res.url
      }
    } catch (err) {
      setError(err.message || 'Gagal menghubungkan ke Google Calendar.')
      setConnectingCalendar(false)
    }
  }

  return (
    <div className="chatbot-root">
      {isOpen && (
        <section
          className="chatbot-panel"
          aria-label="Obrolan AI Tel Reserve"
        >
          <div
            aria-hidden="true"
            className={`chatbot-idle-glow ${messages.length === 0 ? 'is-visible' : ''}`}
          >
            {messages.length === 0 && (
              <GradientASCII
                colors={['#450a0a', '#b91c1c', '#f43f5e', '#fda4af']}
                shape="rise"
                cellSize={14}
                density={0.78}
                glyphOpacity={0.72}
                gradientOpacity={0.68}
                glow={0.38}
                flicker={0.22}
                softness={0.7}
                scale={1.15}
                speed={0.65}
                mouseInteraction={false}
                clickEffect="none"
                intro={true}
              />
            )}
          </div>

          <div
            aria-hidden="true"
            className={`chatbot-thinking-bg ${loading ? 'is-visible' : ''}`}
          >
            {glowMounted && (
              <GradientASCII
                colors={['#450a0a', '#b91c1c', '#f43f5e', '#fda4af']}
                shape="rise"
                cellSize={14}
                density={0.78}
                glyphOpacity={0.72}
                gradientOpacity={0.68}
                glow={0.38}
                flicker={0.25}
                softness={0.7}
                scale={1.15}
                speed={0.9}
                mouseInteraction={false}
                clickEffect="none"
                intro={true}
              />
            )}
          </div>

          <div className="chatbot-float-controls">
            {messages.length > 0 && (
              <button
                type="button"
                className="chatbot-float-btn"
                onClick={handleClear}
                disabled={loading}
                title="Chat baru"
                aria-label="Chat baru"
              >
                <SquarePen size={14} />
              </button>
            )}
            <button
              type="button"
              className="chatbot-float-btn"
              onClick={() => setIsOpen(false)}
              title="Tutup"
              aria-label="Tutup"
            >
              <X size={16} />
            </button>
          </div>

          <div className="chatbot-body" ref={bodyRef}>
            {messages.length === 0 ? (
              <div className="chatbot-empty">
                <div className="chatbot-empty-hero">
                  <GeminiIcon size={44} />
                  <h3 className="chatbot-empty-title">
                    Mau pinjam ruang apa{user ? `, ${user.name.split(' ')[0]}` : ''}?
                  </h3>
                  <p className="chatbot-empty-sub">
                    Cek ketersediaan, pesan ruangan, atau sinkron ke Google Calendar langsung dari sini.
                  </p>
                </div>
              </div>
            ) : (
              <div className="chatbot-thread">
                {messages.map((item, idx) =>
                  item.role === 'user' ? (
                    <div key={item.id} className="chatbot-msg-user-row">
                      <div className="chatbot-msg-user">{item.content}</div>
                    </div>
                  ) : (
                    <div key={item.id} className="chatbot-msg-ai-row">
                      <div className="chatbot-msg-ai-content">
                        {item.durationMs > 0 && (
                          <span className="chatbot-thought-duration">
                            Berpikir selama {(item.durationMs / 1000).toFixed(1).replace('.', ',')} detik
                          </span>
                        )}
                        <FormattedReply content={item.content} />
                          {item.action?.needs_login && (
                            <button
                              type="button"
                              className="chatbot-calendar-link"
                              onClick={() => onOpenLogin?.()}
                            >
                              <LogIn size={13} />
                              <span>Masuk ke Akun Tel Reserve</span>
                            </button>
                          )}
                          {item.action?.needs_google_connect && (
                            <button
                              type="button"
                              className="chatbot-calendar-link"
                              onClick={handleConnectCalendar}
                              disabled={connectingCalendar}
                            >
                              <GoogleCalendarIcon size={15} />
                              <span>
                                {connectingCalendar
                                  ? 'Mengarahkan ke Google...'
                                  : 'Hubungkan Google Calendar'}
                              </span>
                              <ExternalLink size={12} />
                            </button>
                          )}
                          {item.action?.calendar_synced && item.action?.calendar_url && (
                            <a
                              href={item.action.calendar_url}
                              target="_blank"
                              rel="noreferrer"
                              className="chatbot-calendar-link"
                            >
                              <GoogleCalendarIcon size={15} />
                              <span>Lihat di Google Calendar</span>
                              <ExternalLink size={12} />
                            </a>
                          )}
                          <div className="chatbot-msg-ai-footer">
                            <button
                              type="button"
                              className="chatbot-copy-btn"
                              onClick={() => handleCopy(item.id, item.content)}
                              title={copiedId === item.id ? 'Disalin' : 'Salin jawaban'}
                              aria-label={copiedId === item.id ? 'Disalin' : 'Salin jawaban'}
                            >
                              {copiedId === item.id ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                            <button
                              type="button"
                              className={`chatbot-copy-btn ${feedbacks[item.id] === 'up' ? 'is-active' : ''}`}
                              onClick={() => handleFeedback(item.id, 'up')}
                              title="Jawaban membantu"
                              aria-label="Jawaban membantu"
                            >
                              <ThumbsUp size={13} />
                            </button>
                            <button
                              type="button"
                              className={`chatbot-copy-btn ${feedbacks[item.id] === 'down' ? 'is-active-down' : ''}`}
                              onClick={() => handleFeedback(item.id, 'down')}
                              title="Jawaban kurang tepat"
                              aria-label="Jawaban kurang tepat"
                            >
                              <ThumbsDown size={13} />
                            </button>
                            <button
                              type="button"
                              className="chatbot-copy-btn"
                              onClick={() => handleRegenerate(idx)}
                              disabled={loading}
                              title="Ulangi jawaban"
                              aria-label="Ulangi jawaban"
                            >
                              <RotateCcw size={13} />
                            </button>
                          </div>
                      </div>
                    </div>
                  )
                )}

                {loading && (
                  <div className="chatbot-msg-ai-row">
                    <LiveThinking />
                  </div>
                )}

                {error && (
                  <div className="chatbot-error">
                    <span>{error}</span>
                    <button
                      type="button"
                      className="chatbot-error-reset"
                      onClick={handleClear}
                    >
                      Mulai chat baru
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="chatbot-composer-wrap">
            <form
              className={`chatbot-composer ${isMultiline ? 'is-multiline' : ''}`}
              onSubmit={(e) => {
                e.preventDefault()
                handleSend()
              }}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                className="chatbot-textarea"
                placeholder="Tanya AI..."
                value={input}
                onChange={(e) => {
                  const val = e.target.value
                  setInput(val)
                  resizeTextarea(e.target, val)
                }}
                onKeyDown={handleKeyDown}
                disabled={loading}
                maxLength={1000}
              />

              <div className="chatbot-composer-actions">
                <div className="chatbot-model-wrap" ref={modelMenuRef}>
                  {modelMenuOpen && (
                    <div className="chatbot-model-menu" role="listbox" aria-label="Pilih model Gemini">
                      {GEMINI_MODELS.map((m) => {
                        const isSelected = m.id === selectedModel
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={`chatbot-model-option ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => {
                              setSelectedModel(m.id)
                              setModelMenuOpen(false)
                            }}
                          >
                            <GeminiIcon size={13} />
                            <div className="chatbot-model-option-info">
                              <span className="chatbot-model-option-name">{m.label}</span>
                              <span className="chatbot-model-option-desc">{m.desc}</span>
                            </div>
                            {isSelected && <Check size={13} className="chatbot-model-check" />}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    className="chatbot-model-trigger"
                    onClick={() => setModelMenuOpen((prev) => !prev)}
                    disabled={loading}
                    aria-expanded={modelMenuOpen}
                    title={GEMINI_MODELS.find((m) => m.id === selectedModel)?.label}
                  >
                    <GeminiIcon size={13} />
                    <span>
                      {GEMINI_MODELS.find((m) => m.id === selectedModel)?.label || 'Gemini 2.5 Flash'}
                    </span>
                    <ChevronDown size={12} />
                  </button>
                </div>

                <button
                  type="submit"
                  className="chatbot-send-circle"
                  disabled={loading || !input.trim()}
                  aria-label="Kirim pesan"
                >
                  <ArrowUp size={15} strokeWidth={2.2} />
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {!isOpen && (
        <button
          type="button"
          className="chatbot-fab"
          onClick={() => setIsOpen(true)}
          aria-label="Buka Obrolan AI"
        >
          <span>Tanya AI</span>
        </button>
      )}
    </div>
  )
}
