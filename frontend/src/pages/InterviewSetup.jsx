import { useState } from 'react'
import {
  authFetch,
  clearAuthSession,
  getAccessToken,
  setSessionId,
} from '../utils/authFetch.js'

const SUGGESTED_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Scientist',
  'DevOps Engineer',
]

const EXPERIENCE_LEVELS = [
  { value: 'Intern', label: 'Intern (0–1 years)' },
  { value: 'Junior', label: 'Junior (1–2 years)' },
  { value: 'Mid-Level', label: 'Mid-Level (2–5 years)' },
  { value: 'Senior', label: 'Senior (5+ years)' },
  { value: 'Lead', label: 'Lead / Principal' },
]

function InterviewSetup() {
  const [role, setRole] = useState('')
  const [experienceLevel, setExperienceLevel] = useState('Junior')
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState(() =>
    sessionStorage.getItem('access')
      ? ''
      : 'Please log in to set up an interview.'
  )
  const [loading, setLoading] = useState(false)
  const [createdSession, setCreatedSession] = useState(null)
  const [questions, setQuestions] = useState([])

  const handleSetupSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setStatusMessage('')

    const token = getAccessToken()
    if (!token) {
      setError('Please log in to set up an interview.')
      return
    }

    const trimmedRole = role.trim()
    if (!trimmedRole) {
      setError('Please enter or select a target job role.')
      return
    }

    setLoading(true)
    try {
      let activeSession = createdSession

      if (!activeSession) {
        setStatusMessage('Creating interview session...')

        const sessionResponse = await authFetch('/api/interviews/sessions/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            role: trimmedRole,
            experience_level: experienceLevel,
          }),
        })

        if (sessionResponse.status === 401) {
          clearAuthSession()
          throw new Error('Your session has expired. Please log in again.')
        }

        const sessionData = await sessionResponse.json().catch(() => ({}))

        if (!sessionResponse.ok) {
          throw new Error(
            sessionData.detail || 'Failed to create interview session.'
          )
        }

        activeSession = sessionData
        setCreatedSession(sessionData)
        setSessionId(sessionData.id)
      }

      setStatusMessage('Generating AI interview questions...')

      const questionsResponse = await authFetch(
        `/api/ai/sessions/${activeSession.id}/generate-questions/`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )

      if (questionsResponse.status === 401) {
        clearAuthSession()
        throw new Error('Your session has expired. Please log in again.')
      }

      const questionsData = await questionsResponse.json().catch(() => ({}))

      if (!questionsResponse.ok) {
        throw new Error(
          questionsData.detail ||
            questionsData.error ||
            'Session created, but failed to generate questions.'
        )
      }

      setQuestions(
        Array.isArray(questionsData.questions) ? questionsData.questions : []
      )
      setStatusMessage('Your mock interview is ready!')
    } catch (err) {
      setError(err.message)
      setStatusMessage('')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setCreatedSession(null)
    setQuestions([])
    setStatusMessage('')
    setError('')
    setRole('')
    setExperienceLevel('Junior')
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

          <a
            href="/dashboard"
            className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to Dashboard
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl bg-white p-6 shadow-lg sm:p-8">
          <h2 className="text-2xl font-semibold text-gray-800">
            Interview Setup
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Configure your target role and experience level to generate tailored
            AI mock interview questions.
          </p>

          {error && (
            <div className="mt-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>
              {!sessionStorage.getItem('access') && (
                <a
                  href="/"
                  className="ml-4 font-semibold text-blue-600 hover:underline"
                >
                  Go to Login
                </a>
              )}
            </div>
          )}

          {!createdSession || questions.length === 0 ? (
            <form onSubmit={handleSetupSubmit} className="mt-6 space-y-6">
              <div>
                <label
                  htmlFor="setup-role"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Target Job Role
                </label>
                <input
                  id="setup-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Python Backend Developer"
                  required
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  {SUGGESTED_ROLES.map((suggestedRole) => (
                    <button
                      key={suggestedRole}
                      type="button"
                      onClick={() => setRole(suggestedRole)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        role === suggestedRole
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {suggestedRole}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-experience"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Experience Level
                </label>
                <select
                  id="setup-experience"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                >
                  {EXPERIENCE_LEVELS.map((level) => (
                    <option key={level.value} value={level.value}>
                      {level.label}
                    </option>
                  ))}
                </select>
              </div>

              {statusMessage && (
                <p className="text-sm font-medium text-blue-600">
                  {statusMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loading
                  ? 'Setting up interview...'
                  : createdSession
                    ? 'Retry Generating Questions'
                    : 'Create Session & Generate Questions'}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-6">
              <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                <p className="text-sm font-semibold text-green-800">
                  {statusMessage || 'Interview session created!'}
                </p>
                <p className="mt-1 text-sm text-green-700">
                  Role: <span className="font-medium">{createdSession.role}</span>{' '}
                  • Level:{' '}
                  <span className="font-medium">
                    {createdSession.experience_level}
                  </span>{' '}
                  • Session ID:{' '}
                  <span className="font-medium">#{createdSession.id}</span>
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-800">
                  Generated Questions ({questions.length})
                </h3>
                <ol className="mt-3 space-y-3">
                  {questions.map((q, index) => (
                    <li
                      key={q.id}
                      className="rounded-xl border border-gray-200 bg-slate-50 p-4 text-sm text-gray-800"
                    >
                      <span className="mr-2 font-semibold text-blue-600">
                        Q{q.order || index + 1}.
                      </span>
                      {q.question_text}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href="/interview-answers"
                  className="flex-1 rounded-lg bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Answer Questions
                </a>
                <a
                  href="/dashboard"
                  className="flex-1 rounded-lg border border-blue-200 bg-blue-50 py-3 text-center text-sm font-semibold text-blue-700 hover:bg-blue-100"
                >
                  View in Dashboard
                </a>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 rounded-lg border border-gray-300 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Set Up Another Interview
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default InterviewSetup
