import { useCallback, useEffect, useRef, useState } from 'react'
import AudioControlsBar from '../components/AudioControlsBar.jsx'
import SpeechPlayerButton from '../components/SpeechPlayerButton.jsx'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js'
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
import {
  appendFormattedTranscript,
  formatTranscript,
} from '../utils/transcriptFormatter.js'

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function getScoreBadgeClass(score) {
  if (score >= 8) return 'bg-emerald-100 text-emerald-800 ring-emerald-200'
  if (score >= 5) return 'bg-amber-100 text-amber-800 ring-amber-200'
  return 'bg-red-100 text-red-800 ring-red-200'
}

function InterviewAnswers() {
  const [sessionInfo, setSessionInfo] = useState(null)
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [evaluations, setEvaluations] = useState({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [viewMode, setViewMode] = useState('guided') // 'guided' | 'all'
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState({})
  const [error, setError] = useState('')
  const [feedbackFinishedFor, setFeedbackFinishedFor] = useState(null)
  const [recordingQuestionId, setRecordingQuestionId] = useState(null)
  const [audioSettings, setAudioSettings] = useState(() => loadAudioSettings())

  const spokenQuestionKeyRef = useRef('')
  const recordingQuestionIdRef = useRef(null)

  useEffect(() => {
    recordingQuestionIdRef.current = recordingQuestionId
  }, [recordingQuestionId])

  const tts = useSpeechSynthesis({
    muted: audioSettings.muted,
    rate: audioSettings.speechRate,
    voiceURI: audioSettings.voiceURI,
  })

  const handleFinalSpeechResult = useCallback((finalChunk) => {
    const targetQuestionId = recordingQuestionIdRef.current
    if (!targetQuestionId) return

    setAnswers((previous) => ({
      ...previous,
      [targetQuestionId]: appendFormattedTranscript(
        previous[targetQuestionId] || '',
        finalChunk
      ),
    }))
  }, [])

  const stt = useSpeechRecognition({
    onFinalResult: handleFinalSpeechResult,
    lang: 'en-US',
  })

  const updateAudioSettings = useCallback((patch) => {
    setAudioSettings((previous) => {
      const next = { ...previous, ...patch }
      saveAudioSettings(next)
      return next
    })
  }, [])

  useEffect(() => {
    const fetchInterviewData = async () => {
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
        const [questionsRes, answersRes, sessionsRes] = await Promise.all([
          authFetch(`/api/interviews/sessions/${sessionId}/questions/`),
          authFetch(`/api/interviews/sessions/${sessionId}/answers/`),
          authFetch('/api/interviews/sessions/list/'),
        ])

        if (
          questionsRes.status === 401 ||
          answersRes.status === 401 ||
          sessionsRes.status === 401
        ) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const questionsData = await questionsRes.json().catch(() => [])
        if (!questionsRes.ok) {
          throw new Error(questionsData.detail || 'Unable to load questions.')
        }

        const orderedQuestions = Array.isArray(questionsData)
          ? questionsData
          : []
        setQuestions(orderedQuestions)

        if (answersRes.ok) {
          const existingAnswers = await answersRes.json().catch(() => [])
          if (Array.isArray(existingAnswers)) {
            const answerMap = {}
            const evaluationMap = {}

            for (const item of existingAnswers) {
              answerMap[item.question] = item.answer_text || ''
              if (item.score !== null && item.score !== undefined) {
                evaluationMap[item.question] = {
                  question_id: item.question,
                  answer_id: item.id,
                  answer: item.answer_text,
                  score: item.score,
                  feedback: item.feedback || '',
                }
              }
            }

            setAnswers(answerMap)
            setEvaluations(evaluationMap)

            // Resume at the first unanswered question when returning mid-interview.
            const firstUnansweredIdx = orderedQuestions.findIndex(
              (q) => !evaluationMap[q.id]
            )
            if (firstUnansweredIdx >= 0) {
              setCurrentIndex(firstUnansweredIdx)
            }
          }
        }

        if (sessionsRes.ok) {
          const allSessions = await sessionsRes.json().catch(() => [])
          if (Array.isArray(allSessions)) {
            const active = allSessions.find(
              (item) => String(item.id) === String(sessionId)
            )
            if (active) {
              setSessionInfo(active)
            }
          }
        }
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

    fetchInterviewData()
  }, [])

  const activeQuestion = questions[currentIndex] || null
  const answeredCount = questions.filter((q) => Boolean(evaluations[q.id])).length
  const totalQuestions = questions.length
  const allCompleted = totalQuestions > 0 && answeredCount === totalQuestions
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0

  // Automatically speak the current question when moving to a new unanswered question
  // in guided interview mode.
  useEffect(() => {
    if (
      loading ||
      viewMode !== 'guided' ||
      !activeQuestion ||
      evaluations[activeQuestion.id] ||
      !audioSettings.autoSpeak ||
      audioSettings.muted ||
      !tts.supported ||
      stt.isListening
    ) {
      return
    }

    const speechKey = `${activeQuestion.id}-${currentIndex}`
    if (spokenQuestionKeyRef.current === speechKey) {
      return
    }
    spokenQuestionKeyRef.current = speechKey

    const timer = window.setTimeout(() => {
      tts.speak(`Question ${currentIndex + 1}. ${activeQuestion.question_text}`, {
        id: `question-${activeQuestion.id}`,
      })
    }, 250)

    return () => window.clearTimeout(timer)
  }, [
    loading,
    viewMode,
    activeQuestion,
    currentIndex,
    evaluations,
    audioSettings.autoSpeak,
    audioSettings.muted,
    tts,
    stt.isListening,
  ])

  const handleStopAllAudio = useCallback(() => {
    tts.stop()
    stt.stop()
    setRecordingQuestionId(null)
  }, [tts, stt])

  const handleNavigate = (path) => {
    handleStopAllAudio()
    window.location.assign(path)
  }

  const handleSelectQuestion = (index) => {
    if (index < 0 || index >= questions.length) return
    handleStopAllAudio()
    setError('')
    setCurrentIndex(index)
  }

  const handleToggleRecording = async (questionId) => {
    if (stt.isListening && recordingQuestionId === questionId) {
      stt.stop()
      setRecordingQuestionId(null)
      return
    }

    // Stop AI voice before starting the microphone so TTS is never transcribed.
    tts.stop()
    setError('')
    stt.clearError()
    setRecordingQuestionId(questionId)
    recordingQuestionIdRef.current = questionId

    const started = await stt.start()
    if (!started) {
      setRecordingQuestionId(null)
      recordingQuestionIdRef.current = null
    }
  }

  const handlePlayQuestion = (question, index) => {
    if (stt.isListening) {
      stt.stop()
      setRecordingQuestionId(null)
    }
    tts.speak(`Question ${index + 1}. ${question.question_text}`, {
      id: `question-${question.id}`,
    })
  }

  const handlePlayFeedback = (question, evaluation) => {
    if (stt.isListening) {
      stt.stop()
      setRecordingQuestionId(null)
    }
    const spokenText = `Your score is ${evaluation.score} out of 10. ${evaluation.feedback}`
    tts.speak(spokenText, {
      id: `feedback-${question.id}`,
      onEnd: () => {
        setFeedbackFinishedFor(question.id)
      },
    })
  }

  const handleAnswerChange = (questionId, value) => {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: value,
    }))
  }

  const handleFormatAnswer = (questionId) => {
    const raw = answers[questionId] || ''
    if (!raw.trim()) return
    setAnswers((previous) => ({
      ...previous,
      [questionId]: formatTranscript(raw),
    }))
  }

  const handleClearAnswer = (questionId) => {
    if (stt.isListening && recordingQuestionId === questionId) {
      stt.stop()
      setRecordingQuestionId(null)
    }
    setAnswers((previous) => ({
      ...previous,
      [questionId]: '',
    }))
  }

  const handleSubmitAnswer = async (question) => {
    const questionId = question.id
    const token = getAccessToken()
    const sessionId = getSessionId()

    if (!token) {
      handleStopAllAudio()
      window.location.assign('/')
      return
    }

    if (!sessionId) {
      handleStopAllAudio()
      window.location.assign('/interview-setup')
      return
    }

    if (stt.isListening) {
      stt.stop()
      setRecordingQuestionId(null)
    }

    const answerText = (answers[questionId] || '').trim()
    if (!answerText) {
      setError('Please record or type an answer before submitting.')
      return
    }

    const existingEval = evaluations[questionId]
    const isUnchangedEvaluated =
      existingEval && (existingEval.answer || '').trim() === answerText

    if (isUnchangedEvaluated) {
      setError(
        'This answer has already been evaluated. Edit your answer if you want Gemini to re-evaluate it, or proceed to the next question.'
      )
      return
    }

    setError('')
    setFeedbackFinishedFor(null)
    tts.stop()
    setSubmitting((previous) => ({
      ...previous,
      [questionId]: true,
    }))

    try {
      const response = await authFetch(
        `/api/ai/sessions/${sessionId}/questions/${questionId}/evaluate/`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            answer_text: answerText,
          }),
        }
      )

      if (response.status === 401) {
        clearAuthSession()
        window.location.assign('/')
        return
      }

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.detail || data.error || 'Unable to evaluate answer.'
        )
      }

      setEvaluations((previous) => ({
        ...previous,
        [questionId]: data,
      }))

      setAnswers((previous) => ({
        ...previous,
        [questionId]: data.answer || answerText,
      }))

      if (data.session_status) {
        setSessionInfo((previous) =>
          previous ? { ...previous, status: data.session_status } : previous
        )
      }

      // Automatically speak the AI evaluation feedback aloud.
      if (audioSettings.autoSpeak && !audioSettings.muted && tts.supported) {
        const spokenFeedback = `Your score is ${data.score} out of 10. ${data.feedback}`
        tts.speak(spokenFeedback, {
          id: `feedback-${questionId}`,
          onEnd: () => {
            setFeedbackFinishedFor(questionId)
          },
        })
      } else {
        setFeedbackFinishedFor(questionId)
      }
    } catch (err) {
      if (err.status === 401) {
        clearAuthSession()
        window.location.assign('/')
        return
      }
      setError(err.message)
    } finally {
      setSubmitting((previous) => ({
        ...previous,
        [questionId]: false,
      }))
    }
  }

  const renderQuestionCard = (question, index, showNextButton = false) => {
    const questionId = question.id
    const questionAudioId = `question-${questionId}`
    const feedbackAudioId = `feedback-${questionId}`
    const evaluation = evaluations[questionId]
    const currentAnswer = answers[questionId] || ''
    const isSubmittingThis = Boolean(submitting[questionId])
    const isRecordingThis = stt.isListening && recordingQuestionId === questionId
    const isSpeakingQuestion =
      tts.activeId === questionAudioId && (tts.isSpeaking || tts.isPaused)
    const isSpeakingFeedback =
      tts.activeId === feedbackAudioId && (tts.isSpeaking || tts.isPaused)
    const isUnchangedEvaluated =
      evaluation && (evaluation.answer || '').trim() === currentAnswer.trim()
    const isLastQuestion = index === totalQuestions - 1

    return (
      <div
        key={questionId}
        className={`rounded-2xl border bg-white p-5 shadow-sm transition-colors sm:p-7 ${
          isSpeakingQuestion
            ? 'border-blue-400 ring-2 ring-blue-100'
            : isRecordingThis
              ? 'border-red-300 ring-2 ring-red-100'
              : 'border-gray-200'
        }`}
      >
        {/* Question Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {index + 1}
            </span>
            <h3 className="text-lg font-semibold text-gray-800">
              Question {index + 1} of {totalQuestions}
            </h3>
            {evaluation && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                Answered ({evaluation.score}/10)
              </span>
            )}
          </div>

          <SpeechPlayerButton
            label="Play Question"
            replayLabel="Replay Question"
            isActive={tts.activeId === questionAudioId}
            isSpeaking={tts.isSpeaking}
            isPaused={tts.isPaused}
            disabled={!tts.supported || audioSettings.muted}
            disabledTitle={
              !tts.supported
                ? 'Text-to-speech is not supported in this browser'
                : 'Unmute AI voice to replay this question'
            }
            onPlay={() => handlePlayQuestion(question, index)}
            onPause={tts.pause}
            onResume={tts.resume}
            onStop={tts.stop}
          />
        </div>

        {/* Question Text */}
        <div className="mt-4 rounded-xl bg-slate-50 p-4 sm:p-5">
          <p className="text-base leading-relaxed text-gray-800">
            {question.question_text}
          </p>
        </div>

        {/* Voice Recording Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleToggleRecording(questionId)}
              disabled={isSubmittingThis || !stt.supported || !stt.isSecure}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                isRecordingThis
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isRecordingThis ? (
                <>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                  Stop Recording
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                    <line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                  {currentAnswer.trim() ? 'Record More' : 'Answer with Mic'}
                </>
              )}
            </button>

            {isRecordingThis && (
              <span className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                Recording... {formatDuration(stt.elapsedSeconds)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleFormatAnswer(questionId)}
              disabled={!currentAnswer.trim() || isSubmittingThis || isRecordingThis}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              title="Clean up punctuation, capitalization, and technical terms"
            >
              Format Sentences
            </button>
            <button
              type="button"
              onClick={() => handleClearAnswer(questionId)}
              disabled={!currentAnswer || isSubmittingThis}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Live Interim Speech Preview */}
        {isRecordingThis && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-800">
            <span className="font-semibold">Listening: </span>
            <span className="italic">
              {stt.interimTranscript || 'Speak clearly into your microphone...'}
            </span>
          </div>
        )}

        {/* Editable Transcript Box */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor={`answer-${questionId}`}
              className="text-xs font-semibold uppercase tracking-wide text-gray-500"
            >
              Your Answer Transcript (Editable)
            </label>
            <span className="text-xs text-gray-400">
              {currentAnswer.trim()
                ? `${currentAnswer.trim().split(/\s+/).length} words`
                : 'Speak or type your answer'}
            </span>
          </div>
          <textarea
            id={`answer-${questionId}`}
            value={currentAnswer}
            onChange={(e) => handleAnswerChange(questionId, e.target.value)}
            placeholder="Click 'Answer with Mic' to speak your answer, or type it here as a fallback. You can review and edit the formatted transcript before submitting."
            rows={6}
            className="w-full rounded-xl border border-gray-300 p-4 text-sm leading-relaxed text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <p className="mt-1.5 text-xs text-gray-500">
            Review your formatted sentences above before submitting. Answers are
            never submitted automatically.
          </p>
        </div>

        {/* Submit Action */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleSubmitAnswer(question)}
            disabled={isSubmittingThis || !currentAnswer.trim() || isUnchangedEvaluated}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmittingThis ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Evaluating with Gemini...
              </>
            ) : isUnchangedEvaluated ? (
              'Submitted & Evaluated'
            ) : evaluation ? (
              'Re-evaluate Answer'
            ) : (
              'Submit Answer'
            )}
          </button>

          {isUnchangedEvaluated && (
            <span className="text-xs text-gray-500">
              Edit your transcript above if you want to submit a revised answer.
            </span>
          )}
        </div>

        {/* Evaluation Feedback Section */}
        {evaluation && (
          <div
            className={`mt-6 rounded-xl border p-5 transition-colors ${
              isSpeakingFeedback
                ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-100'
                : 'border-emerald-200 bg-emerald-50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h4 className="text-base font-bold text-emerald-900">
                  AI Evaluation
                </h4>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ring-1 ${getScoreBadgeClass(
                    evaluation.score
                  )}`}
                >
                  Score: {evaluation.score}/10
                </span>
              </div>

              <SpeechPlayerButton
                label="Play Feedback"
                replayLabel="Replay Feedback"
                isActive={tts.activeId === feedbackAudioId}
                isSpeaking={tts.isSpeaking}
                isPaused={tts.isPaused}
                disabled={!tts.supported || audioSettings.muted}
                disabledTitle={
                  !tts.supported
                    ? 'Text-to-speech is not supported in this browser'
                    : 'Unmute AI voice to replay feedback'
                }
                onPlay={() => handlePlayFeedback(question, evaluation)}
                onPause={tts.pause}
                onResume={tts.resume}
                onStop={tts.stop}
              />
            </div>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
              {evaluation.feedback}
            </p>

            {showNextButton && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200 pt-4">
                <p className="text-xs font-medium text-emerald-800">
                  {isSpeakingFeedback
                    ? 'AI interviewer is reading your feedback...'
                    : feedbackFinishedFor === questionId
                      ? isLastQuestion
                        ? 'Feedback complete. You can now view your final interview report.'
                        : 'Feedback complete. Proceed when you are ready for the next question.'
                      : isLastQuestion
                        ? 'Ready to view your final interview report.'
                        : 'Ready for the next question.'}
                </p>

                {isLastQuestion ? (
                  <button
                    type="button"
                    onClick={() => handleNavigate('/interview-results')}
                    className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    View Final Interview Results
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSelectQuestion(index + 1)}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Next Question &rarr;
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="flex items-center gap-3 rounded-xl bg-white px-6 py-4 shadow-sm">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium text-blue-600">
            Loading your mock interview...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white shadow-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold text-blue-600">IntervAI</h1>
            <p className="text-xs text-gray-500">
              AI-Powered Voice Mock Interview
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleNavigate('/interview-results')}
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              View Results
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('/dashboard')}
              className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Dashboard
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        {/* Session Title & View Mode Toggle */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              Two-Way Voice Mock Interview
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {sessionInfo
                ? `${sessionInfo.role} • ${sessionInfo.experience_level}`
                : 'Listen to the AI interviewer, answer by voice, review your formatted transcript, and receive spoken feedback.'}
            </p>
          </div>

          {totalQuestions > 0 && (
            <div className="inline-flex rounded-lg border border-gray-300 bg-white p-1">
              <button
                type="button"
                onClick={() => {
                  handleStopAllAudio()
                  setViewMode('guided')
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'guided'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                Guided Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  handleStopAllAudio()
                  setViewMode('all')
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                All Questions
              </button>
            </div>
          )}
        </div>

        {/* Audio Settings Bar */}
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

        {/* Browser Compatibility / Permission Warnings */}
        {!stt.supported && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="font-semibold">
              Voice input is not supported in this browser.
            </p>
            <p className="mt-1 text-xs">
              For microphone speech-to-text, open IntervAI in Google Chrome or
              Microsoft Edge. You can still type your answers in the text box
              below.
            </p>
          </div>
        )}

        {stt.supported && !stt.isSecure && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="font-semibold">HTTPS Required for Microphone</p>
            <p className="mt-1 text-xs">
              Browsers only allow microphone access on HTTPS or localhost. You
              can still type your answers manually.
            </p>
          </div>
        )}

        {stt.error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div>
              <p className="font-semibold">
                {stt.permissionDenied
                  ? 'Microphone Permission Denied'
                  : 'Microphone Notice'}
              </p>
              <p className="mt-1 text-xs">{stt.error}</p>
            </div>
            <button
              type="button"
              onClick={stt.clearError}
              className="shrink-0 text-xs font-semibold text-red-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="shrink-0 text-xs font-semibold text-red-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {totalQuestions === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="text-gray-600">
              No questions found for this interview session yet.
            </p>
            <button
              type="button"
              onClick={() => handleNavigate('/interview-questions')}
              className="mt-4 inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Generate Questions
            </button>
          </div>
        ) : (
          <>
            {/* Interview Progress Indicator */}
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-gray-600">
                <span>
                  Progress: {answeredCount} of {totalQuestions} answered
                </span>
                <span className="font-semibold text-blue-700">
                  {progressPercent}% Complete
                </span>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {questions.map((q, idx) => {
                  const done = Boolean(evaluations[q.id])
                  const isCurrent = viewMode === 'guided' && idx === currentIndex

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setViewMode('guided')
                        handleSelectQuestion(idx)
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : done
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      Q{idx + 1}
                      {done && <span aria-hidden="true">&#10003;</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Completion Banner */}
            {allCompleted && (
              <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-emerald-900">
                    Interview Completed!
                  </h3>
                  <p className="mt-1 text-sm text-emerald-800">
                    You have answered and evaluated all {totalQuestions}{' '}
                    questions. View your full performance report.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigate('/interview-results')}
                  className="shrink-0 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  View Final Report
                </button>
              </div>
            )}

            {/* Question Area */}
            {viewMode === 'guided' && activeQuestion ? (
              <div className="space-y-4">
                {renderQuestionCard(activeQuestion, currentIndex, true)}

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectQuestion(currentIndex - 1)}
                    disabled={currentIndex === 0}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    &larr; Previous Question
                  </button>

                  {currentIndex < totalQuestions - 1 ? (
                    <button
                      type="button"
                      onClick={() => handleSelectQuestion(currentIndex + 1)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Next Question &rarr;
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleNavigate('/interview-results')}
                      className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                      View Full Interview Results
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {questions.map((question, index) =>
                  renderQuestionCard(question, index, false)
                )}

                <button
                  type="button"
                  onClick={() => handleNavigate('/interview-results')}
                  className="block w-full rounded-lg bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
                >
                  View Full Interview Results
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default InterviewAnswers
