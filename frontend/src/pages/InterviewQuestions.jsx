import { useEffect, useRef, useState } from 'react'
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
  const hasLoadedRef = useRef(false)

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

          <a
            href="/dashboard"
            className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to Dashboard
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-10">
        <h2 className="text-2xl font-bold text-gray-800">
          Your AI-Generated Interview Questions
        </h2>

        <p className="mt-2 text-gray-500">
          Answer each question carefully to improve your interview skills.
        </p>

        {loading && <p className="mt-8 text-blue-600">{statusMessage}</p>}

        {error && (
          <p className="mt-8 rounded-lg bg-red-50 p-4 text-red-700">{error}</p>
        )}

        {!loading && !error && (
          <>
            <div className="mt-8 space-y-5">
              {questions.map((question, index) => (
                <div
                  key={question.id}
                  className="rounded-xl bg-white p-6 shadow-sm"
                >
                  <p className="font-semibold text-gray-800">
                    Question {index + 1}
                  </p>

                  <p className="mt-3 text-gray-700">{question.question_text}</p>
                </div>
              ))}
            </div>

            {questions.length > 0 && (
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a
                  href="/interview-answers"
                  className="flex-1 rounded-lg bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Proceed to Answer Questions
                </a>
                <a
                  href="/dashboard"
                  className="flex-1 rounded-lg border border-gray-300 bg-white py-3 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Back to Dashboard
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default InterviewQuestions
