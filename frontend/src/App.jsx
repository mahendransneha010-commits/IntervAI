
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Dashboard from './pages/Dashboard.jsx'
import InterviewSetup from './pages/InterviewSetup.jsx'
import InterviewQuestions from './pages/InterviewQuestions.jsx'
import InterviewAnswers from './pages/InterviewAnswers.jsx'
import InterviewResults from './pages/InterviewResults.jsx'

function App() {
  const currentPath = window.location.pathname

  if (currentPath === '/register') {
    return <Register />
  }

  if (currentPath === '/dashboard') {
    return <Dashboard />
  }

  if (currentPath === '/interview-setup') {
    return <InterviewSetup />
  }

  if (currentPath === '/interview-questions') {
    return <InterviewQuestions />
  }

  if (currentPath === '/interview-answers') {
    return <InterviewAnswers />
  }

  if (currentPath === '/interview-results') {
    return <InterviewResults />
  }

  return <Login />
}

export default App
