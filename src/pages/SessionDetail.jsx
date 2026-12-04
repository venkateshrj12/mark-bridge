import { useParams } from 'react-router'
import BackLink from '../components/BackLink.jsx'
import SearchBar, { useSearchQuery } from '../components/SearchBar.jsx'
import NotFound from './NotFound.jsx'
import { useData } from '../DataContext.jsx'
import { formatMark } from '../lib/markInput.js'
import { matchesStudent } from '../lib/search.js'

export default function SessionDetail() {
  const { n } = useParams()
  const { data } = useData()
  const [query, setQuery] = useSearchQuery()
  if (!data) return null

  const session = data.sessions[Number(n) - 1]
  if (!session) return <NotFound back="/sessions" label="Sessions" />

  const students = data.students.filter((s) => matchesStudent(s, query))
  const marked = data.students.filter((s) => s.marks[session] !== null).length

  return (
    <>
      <BackLink to="/sessions">Sessions</BackLink>
      <header className="detail-head">
        <h2>{session}</h2>
        <p className="secondary">
          {marked}/{data.students.length} marked
        </p>
      </header>
      <SearchBar value={query} onChange={setQuery} placeholder="Find a student in this session" />
      <ul className="list marks">
        {students.map((s) => (
          <li key={s.row} className="mark-row">
            <span className="sl">{s.sl ?? ''}</span>
            <span className="who">
              <span className="primary">{s.name}</span>
              <span className="secondary">
                {s.adminNo} · Sec {s.sec || '?'}
              </span>
            </span>
            <span className="mark">{formatMark(s.marks[session])}</span>
          </li>
        ))}
      </ul>
      {students.length === 0 && <p className="empty">No student matches “{query}”.</p>}
    </>
  )
}
