export default function TelReserveLoader({
  label = '',
  progress = null,
  isRefreshing = true,
}) {
  const isManualPull = progress !== null && !isRefreshing
  const clamped = isManualPull ? Math.min(1, Math.max(0, progress)) : 0
  const clipRight = `${(1 - clamped) * 100}%`

  return (
    <div className="tel-loader-wrap" role="status" aria-live="polite">
      <div className="tel-loader-logo" aria-label="Tel Reserve">
        <span className="tel-loader-tel">Tel</span>
        <span className="tel-loader-reserve-mask">
          <span
            className={`tel-loader-reserve-track${isManualPull ? '' : ' is-animating'}`}
            style={
              isManualPull
                ? { transform: `translateX(${(1 - clamped) * -100}%)` }
                : undefined
            }
          >
            <span className="tel-loader-reserve-ghost" aria-hidden="true">
              Reserve
            </span>
            <span
              className={`tel-loader-reserve-fill${isManualPull ? '' : ' is-animating'}`}
              style={
                isManualPull
                  ? { clipPath: `inset(0 ${clipRight} 0 0)` }
                  : undefined
              }
            >
              Reserve
            </span>
          </span>
        </span>
      </div>
      {label && <p className="tel-loader-label">{label}</p>}
    </div>
  )
}
