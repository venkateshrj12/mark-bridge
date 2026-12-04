import { Link } from 'react-router'
import SearchBar, { useSearchQuery } from '../components/SearchBar.jsx'
import { useData } from '../DataContext.jsx'
import { matchesSession } from '../lib/search.js'

export default function SessionList() {
  const { data } = useData()
  const [query, setQuery] = useSearchQuery()
  if (!data) return null

  const total = data.students.length
  const sessions = data.sessions
    .map((name, i) => ({
      name,
      n: i + 1, // URL number: /sessions/1 is the first session column
      marked: data.students.filter((s) => s.marks[name] !== null).length,
    }))
    .filter((s) => matchesSession(s.name, query))

  return (
    <>
      <SearchBar value={query} onChange={setQuery} placeholder="Search session, e.g. 3" />
      <ul className="list">
        {sessions.map((s) => (
          <li key={s.name}>
            <Link to={`/sessions/${s.n}`} className="list-row">
              <span className="primary">{s.name}</span>
              <span className="secondary">
                {s.marked}/{total} marked
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {sessions.length === 0 && <p className="empty">No session matches “{query}”.</p>}
    </>
  )
}
