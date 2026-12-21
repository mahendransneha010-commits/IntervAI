import { useCallback, useEffect, useRef, useState } from 'react'

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

function mapRecognitionError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Allow microphone permission in your browser settings and try again, or type your answer below.'
    case 'audio-capture':
      return 'No microphone was detected. Connect or enable a microphone and try again, or type your answer below.'
    case 'no-speech':
      return 'No speech was detected. Please speak clearly into your microphone and try again.'
    case 'network':
      return 'Speech recognition lost network connectivity. Check your connection and try again, or type your answer below.'
    case 'language-not-supported':
      return 'English speech recognition is not supported on this device. You can type your answer below.'
    case 'aborted':
      return ''
    default:
      return 'Speech recognition stopped unexpectedly. You can try recording again or type your answer below.'
  }
}

export function useSpeechRecognition({ onFinalResult, lang = 'en-US' } = {}) {
  const RecognitionCtor = getSpeechRecognitionConstructor()
  const supported = Boolean(RecognitionCtor)
  const isSecure =
    typeof window === 'undefined' ? true : window.isSecureContext !== false

  const [isListening, setIsListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState('')
  const [error, setError] = useState('')
  const [permissionDenied, setPermissionDenied] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  const recognitionRef = useRef(null)
  const shouldBeListeningRef = useRef(false)
  const onFinalResultRef = useRef(onFinalResult)
  const timerRef = useRef(null)

  useEffect(() => {
    onFinalResultRef.current = onFinalResult
  }, [onFinalResult])

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    shouldBeListeningRef.current = false
    clearTimer()
    setInterimTranscript('')

    const recognition = recognitionRef.current
    if (recognition) {
      try {
        recognition.stop()
      } catch {
        // Ignore stop errors if already stopped.
      }
    }
    setIsListening(false)
  }, [clearTimer])

  const start = useCallback(async () => {
    const Ctor = getSpeechRecognitionConstructor()
    if (!Ctor) {
      setError(
        'Voice input is not supported in this browser. Use Google Chrome or Microsoft Edge for microphone answers, or type your answer below.'
      )
      return false
    }

    if (!isSecure) {
      setError(
        'Microphone access requires HTTPS or localhost. Please open IntervAI over HTTPS, or type your answer below.'
      )
      return false
    }

    setError('')
    setPermissionDenied(false)
    setElapsedSeconds(0)

    // Explicitly verify microphone permission when supported so permission denials
    // produce immediate, helpful error messages.
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((track) => track.stop())
      } catch (err) {
        const name = err?.name || ''
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionDenied(true)
          setError(
            'Microphone permission was denied. Please allow microphone access in your browser address bar, then try again. You can also type your answer below.'
          )
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setError(
            'No microphone was found on this device. Please connect a microphone or type your answer below.'
          )
        } else {
          setError(
            'Unable to access your microphone. Please check your device settings or type your answer below.'
          )
        }
        return false
      }
    }

    // Stop any previous instance cleanly.
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch {
        // Ignore abort errors.
      }
      recognitionRef.current = null
    }

    const recognition = new Ctor()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = lang
    recognition.maxAlternatives = 1

    recognition.onstart = () => {
      setIsListening(true)
      clearTimer()
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1)
      }, 1000)
    }

    recognition.onresult = (event) => {
      let interim = ''
      const finalizedSegments = []

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const transcript = result[0]?.transcript || ''
        if (!transcript) continue

        if (result.isFinal) {
          finalizedSegments.push(transcript)
        } else {
          interim += transcript
        }
      }

      setInterimTranscript(interim.trim())

      if (finalizedSegments.length > 0) {
        const finalChunk = finalizedSegments.join(' ').trim()
        if (finalChunk && typeof onFinalResultRef.current === 'function') {
          onFinalResultRef.current(finalChunk)
        }
      }
    }

    recognition.onerror = (event) => {
      const code = event?.error
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setPermissionDenied(true)
        shouldBeListeningRef.current = false
      }
      if (code === 'audio-capture' || code === 'language-not-supported' || code === 'network') {
        shouldBeListeningRef.current = false
      }
      const message = mapRecognitionError(code)
      if (message) {
        setError(message)
      }
    }

    recognition.onend = () => {
      clearTimer()
      setInterimTranscript('')

      // Chrome may auto-end continuous recognition after pauses; restart only if user
      // has not stopped recording and there was no fatal permission/device error.
      if (shouldBeListeningRef.current) {
        try {
          recognition.start()
          return
        } catch {
          shouldBeListeningRef.current = false
        }
      }

      setIsListening(false)
    }

    recognitionRef.current = recognition
    shouldBeListeningRef.current = true

    try {
      recognition.start()
      return true
    } catch {
      shouldBeListeningRef.current = false
      clearTimer()
      setIsListening(false)
      setError(
        'Could not start speech recognition. Please try again or type your answer below.'
      )
      return false
    }
  }, [clearTimer, isSecure, lang])

  const clearError = useCallback(() => {
    setError('')
  }, [])

  useEffect(() => {
    return () => {
      shouldBeListeningRef.current = false
      clearTimer()
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // Ignore unmount abort errors.
        }
        recognitionRef.current = null
      }
    }
  }, [clearTimer])

  return {
    supported,
    isSecure,
    isListening,
    interimTranscript,
    elapsedSeconds,
    error,
    permissionDenied,
    start,
    stop,
    clearError,
  }
}
