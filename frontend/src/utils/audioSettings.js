const AUDIO_SETTINGS_KEY = 'intervai_audio_settings_v1'

export const DEFAULT_AUDIO_SETTINGS = {
  autoSpeak: true,
  muted: false,
  speechRate: 1,
  voiceURI: '',
}

export function loadAudioSettings() {
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_KEY)
    if (!raw) {
      return { ...DEFAULT_AUDIO_SETTINGS }
    }

    const parsed = JSON.parse(raw)
    return {
      autoSpeak:
        typeof parsed.autoSpeak === 'boolean'
          ? parsed.autoSpeak
          : DEFAULT_AUDIO_SETTINGS.autoSpeak,
      muted:
        typeof parsed.muted === 'boolean'
          ? parsed.muted
          : DEFAULT_AUDIO_SETTINGS.muted,
      speechRate:
        typeof parsed.speechRate === 'number' &&
        parsed.speechRate >= 0.7 &&
        parsed.speechRate <= 1.5
          ? parsed.speechRate
          : DEFAULT_AUDIO_SETTINGS.speechRate,
      voiceURI:
        typeof parsed.voiceURI === 'string'
          ? parsed.voiceURI
          : DEFAULT_AUDIO_SETTINGS.voiceURI,
    }
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS }
  }
}

export function saveAudioSettings(settings) {
  try {
    window.localStorage.setItem(
      AUDIO_SETTINGS_KEY,
      JSON.stringify({
        autoSpeak: Boolean(settings.autoSpeak),
        muted: Boolean(settings.muted),
        speechRate: Number(settings.speechRate) || 1,
        voiceURI: typeof settings.voiceURI === 'string' ? settings.voiceURI : '',
      })
    )
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}
