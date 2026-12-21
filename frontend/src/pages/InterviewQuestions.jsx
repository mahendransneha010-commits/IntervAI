import { useCallback, useEffect, useRef, useState } from 'react'
import AudioControlsBar from '../components/AudioControlsBar.jsx'
import SpeechPlayerButton from '../components/SpeechPlayerButton.jsx'
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.js'
import {
  loadAudioSettings,
  saveAudioSettings,
} from '../utils/audioSettings.js'
import {
  authFetch,
  clearAuthSession,
  getAccessToken,
  getSessionId,
} from '../utils/authFetch.js'

function InterviewQuestions() {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState(
    'Loading your interview questions...'
  )
  const [audioSettings, setAudioSettings] = useState(() => loadAudioSettings())
  const hasLoadedRef = useRef(false)
  const autoSpokenFirstRef = useRef(false)

  const tts = useSpeechSynthesis({
    muted: audioSettings.muted,
    rate: audioSettings.speechRate,
    voiceURI: audioSettings.voiceURI,
  })

  const updateAudioSettings = useCallback((patch) => {
    setAudioSettings((previous) => {
      const next = { ...previous, ...patch }
      saveAudioSettings(next)
      return next
    })
  }, [])

  useEffect(() => {
    if (hasLoadedRef.current) {
      return
    }
    hasLoadedRef.current = true

    const loadOrGenerateQuestions = async () => {
      const token = getAccessToken()
      const sessionId = getSessionId()

      if (!token) {
        window.location.assign('/')
        return
      }

      if (!sessionId) {
        window.location.assign('/interview-setup')
        return
      }

      try {
        const listResponse = await authFetch(
          `/api/interviews/sessions/${sessionId}/questions/`
        )

        if (listResponse.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const existingQuestions = await listResponse.json().catch(() => [])

        if (!listResponse.ok) {
          throw new Error(
            existingQuestions.detail || 'Unable to load interview questions.'
          )
        }

        if (Array.isArray(existingQuestions) && existingQuestions.length > 0) {
          setQuestions(existingQuestions)
          return
        }

        setStatusMessage('Gemini AI is generating your questions...')

        const generateResponse = await authFetch(
          `/api/ai/sessions/${sessionId}/generate-questions/`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )

        if (generateResponse.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const data = await generateResponse.json().catch(() => ({}))

        if (!generateResponse.ok) {
          throw new Error(
            data.detail || data.error || 'Unable to generate questions.'
          )
        }

        setQuestions(Array.isArray(data.questions) ? data.questions : [])
      } catch (err) {
        if (err.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadOrGenerateQuestions()
  }, [])

  // Automatically read the first question aloud once questions are ready.
  useEffect(() => {
    if (
      loading ||
      error ||
      questions.length === 0 ||
      autoSpokenFirstRef.current ||
      !audioSettings.autoSpeak ||
      audioSettings.muted ||
      !tts.supported
    ) {
      return
    }

    const firstQuestion = questions[0]
    autoSpokenFirstRef.current = true
    const timer = window.setTimeout(() => {
      tts.speak(`Question 1. ${firstQuestion.question_text}`, {
        id: `question-${firstQuestion.id}`,
      })
    }, 250)

    return () => window.clearTimeout(timer)
  }, [
    loading,
    error,
    questions,
    audioSettings.autoSpeak,
    audioSettings.muted,
    tts,
  ])

  const handlePlayQuestion = (question, index) => {
    if (audioSettings.muted) {
      return
    }
    tts.speak(`Question ${index + 1}. ${question.question_text}`, {
      id: `question-${question.id}`,
    })
  }

  const handleNavigate = (path) => {
    tts.stop()
    window.location.assign(path)
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold text-blue-600">IntervAI</h1>
            <p className="text-xs text-gray-500">
              AI-Powered Mock Interview Platform
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('/dashboard')}
            className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to Dashboard
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              Your AI-Generated Interview Questions
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Listen to each question or proceed to start your voice-based mock
              interview.
            </p>
          </div>

          {!loading && !error && questions.length > 0 && (
            <span className="inline-flex w-fit items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {questions.length} Question{questions.length === 1 ? '' : 's'}{' '}
              Ready
            </span>
          )}
        </div>

        <div className="mt-6">
          <AudioControlsBar
            settings={audioSettings}
            onUpdateSettings={updateAudioSettings}
            isSpeaking={tts.isSpeaking}
            isPaused={tts.isPaused}
            ttsSupported={tts.supported}
            selectedVoiceName={tts.selectedVoiceName}
            voices={tts.voices}
            onStopSpeech={tts.stop}
            speechError={tts.error}
            onDismissSpeechError={tts.clearError}
          />
        </div>

        {loading && (
          <div className="mt-8 flex items-center gap-3 rounded-xl bg-white p-6 shadow-sm">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-sm font-medium text-blue-600">{statusMessage}</p>
          </div>
        )}

        {error && (
          <p className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        {!loading && !error && (
          <>
            <div className="mt-6 space-y-4">
              {questions.map((question, index) => {
                const questionAudioId = `question-${question.id}`
                const isActive = tts.activeId === questionAudioId

                return (
                  <div
                    key={question.id}
                    className={`rounded-xl border bg-white p-5 shadow-sm transition-colors sm:p-6 ${
                      isActive
                        ? 'border-blue-400 ring-2 ring-blue-100'
                        : 'border-transparent'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">
                          {index + 1}
                        </span>
                        <p className="font-semibold text-gray-800">
                          Question {index + 1}
                        </p>
                        {isActive && tts.isSpeaking && !tts.isPaused && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                            Speaking
                          </span>
                        )}
                      </div>

                      <SpeechPlayerButton
                        label="Listen"
                        replayLabel="Replay"
                        isActive={isActive}
                        isSpeaking={tts.isSpeaking}
                        isPaused={tts.isPaused}
                        disabled={!tts.supported || audioSettings.muted}
                        disabledTitle={
                          !tts.supported
                            ? 'Text-to-speech is not supported in this browser'
                            : 'Unmute AI voice to listen'
                        }
                        onPlay={() => handlePlayQuestion(question, index)}
                        onPause={tts.pause}
                        onResume={tts.resume}
                        onStop={tts.stop}
                      />
                    </div>

                    <p className="mt-3 leading-relaxed text-gray-700">
                      {question.question_text}
                    </p>
                  </div>
                )
              })}
            </div>

            {questions.length > 0 && (
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleNavigate('/interview-answers')}
                  className="flex-1 rounded-lg bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Start Voice Interview
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('/dashboard')}
                  className="flex-1 rounded-lg border border-gray-300 bg-white py-3 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Back to Dashboard
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default InterviewQuestions
