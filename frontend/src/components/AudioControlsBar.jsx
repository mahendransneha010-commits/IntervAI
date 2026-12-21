import { useState } from 'react'

function AudioControlsBar({
  settings,
  onUpdateSettings,
  isSpeaking,
  isPaused,
  ttsSupported,
  selectedVoiceName,
  voices = [],
  onStopSpeech,
  speechError,
  onDismissSpeechError,
}) {
  const [showSettings, setShowSettings] = useState(false)

  const handleToggleMute = () => {
    const nextMuted = !settings.muted
    onUpdateSettings({ muted: nextMuted })
    if (nextMuted && typeof onStopSpeech === 'function') {
      onStopSpeech()
    }
  }

  const handleToggleAutoSpeak = () => {
    onUpdateSettings({ autoSpeak: !settings.autoSpeak })
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isSpeaking && !isPaused ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <span className="flex items-end gap-0.5" aria-hidden="true">
                <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-blue-600" />
                <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-blue-600 [animation-delay:120ms]" />
                <span className="h-2 w-0.5 animate-pulse rounded-full bg-blue-600 [animation-delay:240ms]" />
              </span>
              AI is speaking...
            </span>
          ) : isPaused ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              AI speech paused
            </span>
          ) : settings.muted ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-600">
              <span className="h-2 w-2 rounded-full bg-gray-400" />
              AI voice muted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-gray-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {ttsSupported ? 'AI Voice Ready' : 'Text Mode (No TTS)'}
            </span>
          )}

          {selectedVoiceName && ttsSupported && !settings.muted && (
            <span className="hidden text-xs text-gray-400 sm:inline">
              Voice: {selectedVoiceName}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAutoSpeak}
            disabled={!ttsSupported}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
              settings.autoSpeak
                ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
            }`}
            aria-pressed={settings.autoSpeak}
          >
            Auto AI Voice: {settings.autoSpeak ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            disabled={!ttsSupported}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
              settings.muted
                ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
            aria-pressed={settings.muted}
          >
            {settings.muted ? (
              <>
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
                Unmute
              </>
            ) : (
              <>
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
                Mute
              </>
            )}
          </button>

          {ttsSupported && (
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
              aria-expanded={showSettings}
            >
              {showSettings ? 'Hide Audio' : 'Audio Settings'}
            </button>
          )}
        </div>
      </div>

      {showSettings && ttsSupported && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="intervai-voice-select"
              className="mb-1 block text-xs font-medium text-gray-600"
            >
              AI Interviewer Voice
            </label>
            <select
              id="intervai-voice-select"
              value={settings.voiceURI}
              onChange={(e) => onUpdateSettings({ voiceURI: e.target.value })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-700 outline-none focus:border-blue-500"
            >
              <option value="">Auto (Best Natural English Voice)</option>
              {voices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="intervai-speech-rate"
              className="mb-1 block text-xs font-medium text-gray-600"
            >
              Speaking Speed: {Number(settings.speechRate || 1).toFixed(2)}x
            </label>
            <input
              id="intervai-speech-rate"
              type="range"
              min="0.8"
              max="1.25"
              step="0.05"
              value={settings.speechRate}
              onChange={(e) =>
                onUpdateSettings({ speechRate: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-blue-600"
            />
            <div className="flex justify-between text-[11px] text-gray-400">
              <span>Slower (0.8x)</span>
              <span>Normal (1.0x)</span>
              <span>Faster (1.25x)</span>
            </div>
          </div>
        </div>
      )}

      {speechError && (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span>{speechError}</span>
          {typeof onDismissSpeechError === 'function' && (
            <button
              type="button"
              onClick={onDismissSpeechError}
              className="shrink-0 font-semibold text-amber-900 hover:underline"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default AudioControlsBar
