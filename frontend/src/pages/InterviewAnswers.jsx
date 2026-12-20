import { useEffect, useState } from 'react'
import {
  authFetch,
  clearAuthSession,
  getAccessToken,
  getSessionId,
} from '../utils/authFetch.js'

function InterviewAnswers() {
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [evaluations, setEvaluations] = useState({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchQuestions = async () => {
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
        const response = await authFetch(
          `/api/interviews/sessions/${sessionId}/questions/`
        )

        if (response.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const data = await response.json().catch(() => [])

        if (!response.ok) {
          throw new Error(data.detail || 'Unable to load questions')
        }

        setQuestions(Array.isArray(data) ? data : [])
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

    fetchQuestions()
  }, [])

  const handleAnswerChange = (questionId, value) => {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: value,
    }))
  }

  const handleSubmitAnswer = async (questionId) => {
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

    if (!answers[questionId]?.trim()) {
      setError('Please enter an answer before submitting.')
      return
    }

    setError('')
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
            answer_text: answers[questionId],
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-base font-medium text-blue-600">
          Loading questions...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold text-blue-600">IntervAI</h1>
            <p className="text-xs text-gray-500">
              AI-Powered Mock Interview Platform
            </p>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/interview-results"
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              View Results
            </a>
            <a
              href="/dashboard"
              className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Back to Dashboard
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-10">
        <h2 className="text-2xl font-bold text-gray-800">
          Answer Your Interview Questions
        </h2>

        <p className="mt-2 text-gray-500">
          Submit your answers and receive AI-powered feedback.
        </p>

        {error && (
          <p className="mt-5 rounded-lg bg-red-100 p-3 text-red-700">{error}</p>
        )}

        {questions.length === 0 ? (
          <div className="mt-8 rounded-xl bg-white p-8 text-center shadow-sm">
            <p className="text-gray-600">
              No questions found for this interview session yet.
            </p>
            <a
              href="/interview-questions"
              className="mt-4 inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Generate Questions
            </a>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {questions.map((question, index) => (
              <div
                key={question.id}
                className="rounded-xl bg-white p-6 shadow-sm"
              >
                <h3 className="font-semibold text-gray-800">
                  Question {index + 1}
                </h3>

                <p className="mt-3 text-gray-700">{question.question_text}</p>

                <textarea
                  value={answers[question.id] || ''}
                  onChange={(e) =>
                    handleAnswerChange(question.id, e.target.value)
                  }
                  placeholder="Write your answer here..."
                  rows={5}
                  className="mt-5 w-full rounded-lg border border-gray-300 p-4 outline-none focus:border-blue-500"
                />

                <button
                  type="button"
                  onClick={() => handleSubmitAnswer(question.id)}
                  disabled={submitting[question.id]}
                  className="mt-4 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting[question.id] ? 'Evaluating...' : 'Submit Answer'}
                </button>

                {evaluations[question.id] && (
                  <div className="mt-5 rounded-lg bg-green-50 p-5">
                    <h4 className="font-bold text-green-800">AI Evaluation</h4>

                    <p className="mt-2 font-semibold text-gray-800">
                      Score: {evaluations[question.id].score}/10
                    </p>

                    <p className="mt-2 whitespace-pre-wrap text-gray-700">
                      {evaluations[question.id].feedback}
                    </p>
                  </div>
                )}
              </div>
            ))}

            <div className="pt-2">
              <a
                href="/interview-results"
                className="block w-full rounded-lg bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
              >
                View Full Interview Results
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default InterviewAnswers
