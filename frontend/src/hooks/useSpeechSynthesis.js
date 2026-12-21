import { useCallback, useEffect, useRef, useState } from 'react'

function pickBestEnglishVoice(voices, preferredURI) {
  if (!Array.isArray(voices) || voices.length === 0) {
    return null
  }

  if (preferredURI) {
    const exactMatch = voices.find((v) => v.voiceURI === preferredURI)
    if (exactMatch) return exactMatch
  }

  const englishVoices = voices.filter((v) =>
    /^en([-_]|$)/i.test(v.lang || '')
  )
  const candidates = englishVoices.length > 0 ? englishVoices : voices

  const scoreVoice = (voice) => {
    const name = (voice.name || '').toLowerCase()
    const lang = (voice.lang || '').toLowerCase()
    let score = 0

    if (lang === 'en-us') score += 20
    else if (lang === 'en-gb') score += 16
    else if (lang.startsWith('en-')) score += 12

    if (name.includes('natural')) score += 30
    if (name.includes('google us english')) score += 25
    if (name.includes('google uk english')) score += 22
    if (name.includes('google')) score += 15
    if (name.includes('microsoft')) score += 14
    if (name.includes('aria') || name.includes('jenny') || name.includes('guy')) score += 12
    if (name.includes('samantha') || name.includes('daniel') || name.includes('karen')) score += 18
    if (voice.default) score += 5
    return score
  }

  return [...candidates].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null
}

function splitTextForSpeech(text, maxLength = 220) {
  const cleaned = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return []
  if (cleaned.length <= maxLength) return [cleaned]

  const sentences = cleaned.match(/[^.!?]+[.!?]*/g) || [cleaned]
  const chunks = []
  let current = ''

  for (const part of sentences) {
    const trimmed = part.trim()
    if (!trimmed) continue

    if (trimmed.length > maxLength) {
      if (current) {
        chunks.push(current)
        current = ''
      }
      const words = trimmed.split(/\s+/)
      let sub = ''
      for (const word of words) {
        if (sub && `${sub} ${word}`.length > maxLength) {
          chunks.push(sub)
          sub = word
        } else {
          sub = sub ? `${sub} ${word}` : word
        }
      }
      if (sub) chunks.push(sub)
      continue
    }

    if (current && `${current} ${trimmed}`.length > maxLength) {
      chunks.push(current)
      current = trimmed
    } else {
      current = current ? `${current} ${trimmed}` : trimmed
    }
  }

  if (current) chunks.push(current)
  return chunks
}

export function useSpeechSynthesis({ muted = false, rate = 1, voiceURI = '' } = {}) {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'

  const [voices, setVoices] = useState([])
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [activeId, setActiveId] = useState(null)
  const [error, setError] = useState('')
  const [lastCompletedId, setLastCompletedId] = useState(null)

  const runTokenRef = useRef(0)
  const onEndRef = useRef(null)
  const mutedRef = useRef(muted)
  const rateRef = useRef(rate)
  const voiceURIRef = useRef(voiceURI)
  const voicesRef = useRef([])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  useEffect(() => {
    rateRef.current = rate
  }, [rate])

  useEffect(() => {
    voiceURIRef.current = voiceURI
  }, [voiceURI])

  useEffect(() => {
    if (!supported) return undefined

    const synth = window.speechSynthesis

    const refreshVoices = () => {
      const available = synth.getVoices() || []
      voicesRef.current = available
      setVoices(available)
    }

    refreshVoices()
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refreshVoices)
      return () => synth.removeEventListener('voiceschanged', refreshVoices)
    }

    synth.onvoiceschanged = refreshVoices
    return () => {
      if (synth.onvoiceschanged === refreshVoices) {
        synth.onvoiceschanged = null
      }
    }
  }, [supported])

  const stop = useCallback(() => {
    runTokenRef.current += 1
    onEndRef.current = null

    if (supported) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // Ignore browser cancel exceptions.
      }
    }

    setIsSpeaking(false)
    setIsPaused(false)
    setActiveId(null)
  }, [supported])

  // Immediately cancel browser speech synthesis if muted.
  // React speaking state is cleared by the mute button handler calling stop().
  useEffect(() => {
    if (muted) {
      runTokenRef.current += 1
      onEndRef.current = null
      if (supported) {
        try {
          window.speechSynthesis.cancel()
        } catch {
          // Ignore browser cancel exceptions.
        }
      }
    }
  }, [muted, supported])

  // Ensure speech always stops cleanly on unmount.
  useEffect(() => {
    return () => {
      runTokenRef.current += 1
      if (supported) {
        try {
          window.speechSynthesis.cancel()
        } catch {
          // Ignore unmount cancel exceptions.
        }
      }
    }
  }, [supported])

  const speak = useCallback(
    (text, options = {}) => {
      const { id = 'default', onEnd = null, ignoreMute = false } = options
      const content = String(text || '').trim()

      if (!supported) {
        setError(
          'Text-to-speech is not supported in this browser. You can still read questions and feedback on screen.'
        )
        return false
      }

      if (!content) {
        return false
      }

      if (mutedRef.current && !ignoreMute) {
        setError('')
        return false
      }

      // Cancel any previous speech so readings never overlap.
      stop()
      setError('')

      const chunks = splitTextForSpeech(content)
      if (chunks.length === 0) return false

      const token = runTokenRef.current + 1
      runTokenRef.current = token
      onEndRef.current = onEnd

      const synth = window.speechSynthesis
      const selectedVoice = pickBestEnglishVoice(
        voicesRef.current,
        voiceURIRef.current
      )

      setIsSpeaking(true)
      setIsPaused(false)
      setActiveId(id)

      const speakChunk = (index) => {
        if (runTokenRef.current !== token) return

        if (index >= chunks.length) {
          const callback = onEndRef.current
          onEndRef.current = null
          setIsSpeaking(false)
          setIsPaused(false)
          setActiveId(null)
          setLastCompletedId(id)
          if (typeof callback === 'function') {
            callback()
          }
          return
        }

        const utterance = new window.SpeechSynthesisUtterance(chunks[index])
        utterance.lang = selectedVoice?.lang || 'en-US'
        utterance.rate = rateRef.current || 1
        utterance.pitch = 1
        if (selectedVoice) {
          utterance.voice = selectedVoice
        }

        utterance.onstart = () => {
          if (runTokenRef.current !== token) return
          setIsSpeaking(true)
          setIsPaused(false)
        }

        utterance.onend = () => {
          if (runTokenRef.current !== token) return
          speakChunk(index + 1)
        }

        utterance.onerror = (event) => {
          if (runTokenRef.current !== token) return
          const code = event?.error
          if (code === 'canceled' || code === 'interrupted') {
            setIsSpeaking(false)
            setIsPaused(false)
            setActiveId(null)
            return
          }

          onEndRef.current = null
          setIsSpeaking(false)
          setIsPaused(false)
          setActiveId(null)

          if (code === 'not-allowed') {
            setError(
              'Autoplay audio was blocked by your browser. Click the speaker button to hear the AI voice.'
            )
          } else {
            setError(
              'Audio playback could not start. Click the speaker button to retry.'
            )
          }
        }

        try {
          synth.speak(utterance)
        } catch {
          if (runTokenRef.current === token) {
            onEndRef.current = null
            setIsSpeaking(false)
            setIsPaused(false)
            setActiveId(null)
            setError(
              'Audio playback failed to start. Click the speaker button to retry.'
            )
          }
        }
      }

      // A tiny tick helps browsers settle after cancel() before starting new speech.
      window.setTimeout(() => {
        if (runTokenRef.current === token) {
          speakChunk(0)
        }
      }, 40)

      return true
    },
    [supported, stop]
  )

  const pause = useCallback(() => {
    if (!supported || !isSpeaking || isPaused) return
    try {
      window.speechSynthesis.pause()
      setIsPaused(true)
    } catch {
      // Some browsers do not support pausing speech synthesis.
    }
  }, [supported, isSpeaking, isPaused])

  const resume = useCallback(() => {
    if (!supported || !isPaused) return
    try {
      window.speechSynthesis.resume()
      setIsPaused(false)
    } catch {
      // Some browsers do not support resuming speech synthesis.
    }
  }, [supported, isPaused])

  const clearError = useCallback(() => {
    setError('')
  }, [])

  const selectedVoice = pickBestEnglishVoice(voices, voiceURI)
  const englishVoices = voices.filter((v) => /^en([-_]|$)/i.test(v.lang || ''))

  return {
    supported,
    voices: englishVoices.length > 0 ? englishVoices : voices,
    selectedVoiceName: selectedVoice?.name || '',
    isSpeaking,
    isPaused,
    activeId,
    lastCompletedId,
    error,
    speak,
    pause,
    resume,
    stop,
    clearError,
  }
}
