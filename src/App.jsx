// The app shell: header, the two menu tabs, and the routes (which page shows for which URL).
import { Navigate, NavLink, Route, Routes } from 'react-router'
import StatusBanner from './components/StatusBanner.jsx'
import { useData } from './DataContext.jsx'
import NotFound from './pages/NotFound.jsx'
import SessionDetail from './pages/SessionDetail.jsx'
import SessionList from './pages/SessionList.jsx'
import StudentDetail from './pages/StudentDetail.jsx'
import StudentList from './pages/StudentList.jsx'

export default function App() {
  const { loading, error, refresh } = useData()

  return (
    <div className="app">
      <header className="top">
        <div className="top-bar">
          <h1>MarkBridge</h1>
          <button type="button" className="ghost" onClick={refresh} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
        <nav className="tabs">
          {/* NavLink adds class "active" when its URL is the current one */}
          <NavLink to="/students">Students</NavLink>
          <NavLink to="/sessions">Sessions</NavLink>
        </nav>
      </header>

      <main>
        <StatusBanner kind="error">{error && `Could not load marks: ${error}`}</StatusBanner>
        <Routes>
          <Route path="/" element={<Navigate to="/students" replace />} />
          <Route path="/students" element={<StudentList />} />
          <Route path="/students/:row" element={<StudentDetail />} />
          <Route path="/sessions" element={<SessionList />} />
          <Route path="/sessions/:n" element={<SessionDetail />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}
