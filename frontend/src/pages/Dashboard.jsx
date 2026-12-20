import { useEffect, useState } from 'react'
import {
  authFetch,
  clearAuthSession,
  getAccessToken,
  setSessionId,
} from '../utils/authFetch.js'

function Dashboard() {
  const [profile, setProfile] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    const loadDashboard = async () => {
      const token = getAccessToken()
      if (!token) {
        window.location.assign('/')
        return
      }

      try {
        const profileResponse = await authFetch('/api/auth/profile/')

        if (profileResponse.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const profileData = await profileResponse.json().catch(() => ({}))

        if (!profileResponse.ok) {
          if (active) {
            setError(
              profileData.detail ||
                `Unable to load your profile (HTTP ${profileResponse.status}).`
            )
          }
          return
        }

        if (active) {
          setProfile(profileData)
        }

        const sessionsResponse = await authFetch('/api/interviews/sessions/list/')

        if (sessionsResponse.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }

        const sessionsData = await sessionsResponse.json().catch(() => [])

        if (!sessionsResponse.ok) {
          if (active) {
            setError(
              sessionsData.detail ||
                `Unable to load interview sessions (HTTP ${sessionsResponse.status}).`
            )
          }
          return
        }

        if (active) {
          setSessions(Array.isArray(sessionsData) ? sessionsData : [])
        }
      } catch (err) {
        if (err.status === 401) {
          clearAuthSession()
          window.location.assign('/')
          return
        }
        if (active) {
          setError(
            err.message ||
              'Unable to connect to the server. Please make sure the backend is running.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [reloadKey])

  const handleRetry = () => {
    setError('')
    setLoading(true)
    setReloadKey((previous) => previous + 1)
  }

  const handleLogout = () => {
    clearAuthSession()
    window.location.assign('/')
  }

  const handleOpenSession = (sessionId, targetPath) => {
    setSessionId(sessionId)
    window.location.assign(targetPath)
  }

  const displayName =
    profile?.first_name || profile?.last_name
      ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
      : profile?.email || 'Candidate'

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <p className="text-base font-medium text-blue-600">
          Loading your dashboard...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold text-blue-600">IntervAI</h1>
            <p className="text-xs text-gray-500">
              AI-Powered Mock Interview Platform
            </p>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/interview-setup"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Start New Interview
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {error && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center">
            <span>{error}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        {profile && (
          <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-semibold text-gray-800">
                  Welcome back, {displayName}!
                </h2>
                <p className="mt-1 text-sm text-gray-500">{profile.email}</p>
              </div>

              <div className="rounded-xl bg-blue-50 px-5 py-3 text-center">
                <p className="text-2xl font-bold text-blue-600">
                  {sessions.length}
                </p>
                <p className="text-xs font-medium text-blue-700">
                  Interview Sessions
                </p>
              </div>
            </div>
          </section>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-gray-800">
              Your Interview Sessions
            </h3>
            <a
              href="/interview-setup"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              + New Session
            </a>
          </div>

          {sessions.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 bg-slate-50 p-8 text-center">
              <p className="text-gray-600">
                You haven&apos;t created any interview sessions yet.
              </p>
              <a
                href="/interview-setup"
                className="mt-4 inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Set Up Your First Interview
              </a>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-gray-200 bg-slate-50 p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <h4 className="font-semibold text-gray-800">
                      {session.role}
                    </h4>
                    <p className="mt-1 text-sm text-gray-500">
                      Level: {session.experience_level} &bull; Status:{' '}
                      <span className="capitalize">{session.status}</span>
                      {session.created_at && (
                        <>
                          {' '}
                          &bull;{' '}
                          {new Date(session.created_at).toLocaleDateString()}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenSession(session.id, '/interview-questions')
                      }
                      className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                    >
                      Questions
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenSession(session.id, '/interview-answers')
                      }
                      className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Answer
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenSession(session.id, '/interview-results')
                      }
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Results
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default Dashboard
