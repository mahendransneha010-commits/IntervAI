
import { useState } from 'react'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()

    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        'http://127.0.0.1:8000/api/auth/login/',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim(),
            password: password,
          }),
        }
      )

      const data = await response.json()

      // Check the login response without displaying tokens
      console.log('Login response status:', response.status)
      console.log('Access token received:', !!data.access)
      console.log('Refresh token received:', !!data.refresh)

      if (!response.ok) {
        throw new Error(
          data.detail || 'Invalid email or password'
        )
      }

      // Verify that Django returned both tokens
      if (!data.access || !data.refresh) {
        throw new Error('Login successful, but JWT tokens were not received.')
      }

      // Store JWT tokens in session storage
      sessionStorage.setItem('access', data.access)
      sessionStorage.setItem('refresh', data.refresh)

      // Verify that tokens were stored
      console.log(
        'Access token stored:',
        !!sessionStorage.getItem('access')
      )

      console.log(
        'Refresh token stored:',
        !!sessionStorage.getItem('refresh')
      )

      // Navigate to dashboard
      window.location.assign('/dashboard')

    } catch (err) {
      console.error('Login error:', err)
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">

        <h1 className="text-center text-3xl font-bold text-blue-600">
          IntervAI
        </h1>

        <p className="mt-2 text-center text-gray-500">
          AI-Powered Mock Interview Platform
        </p>

        <h2 className="mt-8 text-2xl font-semibold text-gray-800">
          Welcome Back!
        </h2>

        <p className="mt-2 text-gray-500">
          Sign in to continue your interview preparation.
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>

        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Don't have an account?

          <a
            href="/register"
            className="ml-1 font-semibold text-blue-600 hover:underline"
          >
            Register
          </a>
        </p>

      </div>
    </div>
  )
}

export default Login
