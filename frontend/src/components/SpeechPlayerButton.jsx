function SpeechPlayerButton({
  label = 'Play',
  replayLabel = 'Replay',
  isActive = false,
  isSpeaking = false,
  isPaused = false,
  disabled = false,
  disabledTitle = '',
  onPlay,
  onPause,
  onResume,
  onStop,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onPlay}
        disabled={disabled}
        title={disabled ? disabledTitle : undefined}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          isActive && isSpeaking
            ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
            : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
        }`}
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M11 5L6 9H2v6h4l5 4V5z" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        </svg>
        {isActive && isSpeaking ? replayLabel : label}
      </button>

      {isActive && isSpeaking && !isPaused && typeof onPause === 'function' && (
        <button
          type="button"
          onClick={onPause}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
          Pause
        </button>
      )}

      {isActive && isPaused && typeof onResume === 'function' && (
        <button
          type="button"
          onClick={onResume}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          Resume
        </button>
      )}

      {isActive && (isSpeaking || isPaused) && typeof onStop === 'function' && (
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="1.5" />
          </svg>
          Stop
        </button>
      )}
    </div>
  )
}

export default SpeechPlayerButton
