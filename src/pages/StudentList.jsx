import { Link } from 'react-router'
import SearchBar, { useSearchQuery } from '../components/SearchBar.jsx'
import { useData } from '../DataContext.jsx'
import { matchesStudent } from '../lib/search.js'

export default function StudentList() {
  const { data } = useData()
  const [query, setQuery] = useSearchQuery()
  if (!data) return null

  // Derived data: no need to store the filtered list in state, just compute it each render.
  const students = data.students.filter((s) => matchesStudent(s, query))

  return (
    <>
      <SearchBar value={query} onChange={setQuery} placeholder="Search name or admission no" />
      <p className="count">
        {students.length} of {data.students.length} students
      </p>
      <ul className="list">
        {students.map((s) => (
          // `key` helps React track each row; sheet row numbers are unique even for duplicates.
          <li key={s.row}>
            <Link to={`/students/${s.row}`} className="list-row">
              <span className="primary">{s.name}</span>
              <span className="secondary">
                {s.adminNo} · Sec {s.sec || '?'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {students.length === 0 && <p className="empty">No student matches “{query}”.</p>}
    </>
  )
}
