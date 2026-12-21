import { useCallback, useEffect, useState } from 'react'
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

function InterviewResults() {
  const [resultsData, setResultsData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [audioSettings, setAudioSettings] = useState(() => loadAudioSettings())

  const tts = useSpeechSynthesis({
    muted: audioSettings.muted,
    rate: audioSettings.speechRate,
    voiceURI: audioSettings.voiceURI,
  })

  const toggleMute = useCallback(() => {
    setAudioSettings((previous) => {
      const next = { ...previous, muted: !previous.muted }
      saveAudioSettings(next)
      if (next.muted) {
        tts.stop()
      }
      return next
    })
  }, [tts])

  useEffect(() => {
    const fetchResults = async () => {
      const token = getAccessToken()
      const sessionId = getSessionId()

      if (!token) {
        window.location.assign('/')
        return
      }

      if (!sessionId) {
        window.location.assign('/dashboard')
        return
      }

      try {
        const response = await authFetch(`/api/ai/sessions/${sessionId}/results/`)

        if (response.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(
            data.detail ||
              data.error ||
              `Unable to load interview results (HTTP ${response.status}).`
          )
        }

        setResultsData(data)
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

    fetchResults()
  }, [])

  const handlePlayFeedback = (item) => {
    if (!item.feedback) return
    const text = `Your score is ${item.score ?? 0} out of 10. ${item.feedback}`
    tts.speak(text, { id: `result-feedback-${item.question_id}` })
  }

  const handleNavigate = (path) => {
    tts.stop()
    window.location.assign(path)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-base font-medium text-blue-600">
          Loading interview results...
        </p>
      </div>
    )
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

          <div className="flex items-center gap-2.5">
            {tts.supported && (
              <button
                type="button"
                onClick={toggleMute}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  audioSettings.muted
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {audioSettings.muted ? 'Unmute Voice' : 'Mute Voice'}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNavigate('/dashboard')}
              className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {resultsData && (
          <div className="space-y-6">
            <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-gray-800">
                    Interview Results
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {resultsData.role} &bull; {resultsData.experience_level}
                  </p>
                </div>

                {resultsData.status && (
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-blue-700">
                    {String(resultsData.status).replace('_', ' ')}
                  </span>
                )}
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-4 text-center">
                  <p className="text-2xl font-bold text-gray-800">
                    {resultsData.total_questions}
                  </p>
                  <p className="text-xs font-medium text-gray-500">
                    Total Questions
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4 text-center">
                  <p className="text-2xl font-bold text-gray-800">
                    {resultsData.evaluated_answers}
                  </p>
                  <p className="text-xs font-medium text-gray-500">
                    Evaluated Answers
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">
                    {resultsData.average_score}/10
                  </p>
                  <p className="text-xs font-medium text-blue-700">
                    Average Score
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              {resultsData.results.map((item, index) => (
                <div
                  key={item.question_id}
                  className="rounded-2xl bg-white p-6 shadow-sm"
                >
                  <h3 className="font-semibold text-gray-800">
                    Question {index + 1}
                  </h3>
                  <p className="mt-2 text-gray-700">{item.question}</p>

                  {item.answer ? (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-lg bg-slate-50 p-4">
                        <p className="text-xs font-semibold uppercase text-gray-500">
                          Your Answer
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                          {item.answer}
                        </p>
                      </div>

                      <div className="rounded-lg bg-green-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-green-800">
                            Score: {item.score ?? '-'}/10
                          </p>
                          {item.feedback && (
                            <SpeechPlayerButton
                              label="Listen"
                              replayLabel="Replay"
                              isActive={
                                tts.activeId ===
                                `result-feedback-${item.question_id}`
                              }
                              isSpeaking={tts.isSpeaking}
                              isPaused={tts.isPaused}
                              disabled={!tts.supported || audioSettings.muted}
                              disabledTitle={
                                !tts.supported
                                  ? 'Text-to-speech is not supported in this browser'
                                  : 'Unmute AI voice to replay feedback'
                              }
                              onPlay={() => handlePlayFeedback(item)}
                              onPause={tts.pause}
                              onResume={tts.resume}
                              onStop={tts.stop}
                            />
                          )}
                        </div>
                        {item.feedback && (
                          <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">
                            {item.feedback}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm italic text-gray-500">
                      Not answered yet.
                    </p>
                  )}
                </div>
              ))}
            </section>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => handleNavigate('/interview-answers')}
                className="flex-1 rounded-lg bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
              >
                Continue Answering
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('/interview-setup')}
                className="flex-1 rounded-lg border border-gray-300 bg-white py-3 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Start New Interview
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default InterviewResults
