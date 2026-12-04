import { useParams } from 'react-router'
import BackLink from '../components/BackLink.jsx'
import EditBar from '../components/EditBar.jsx'
import EditStatus from '../components/EditStatus.jsx'
import MarkCell from '../components/MarkCell.jsx'
import SearchBar, { useSearchQuery } from '../components/SearchBar.jsx'
import NotFound from './NotFound.jsx'
import { useData } from '../DataContext.jsx'
import { useMarkEditor } from '../hooks/useMarkEditor.js'
import { matchesStudent } from '../lib/search.js'

export default function SessionDetail() {
  const { n } = useParams()
  const { data, save } = useData()
  const [query, setQuery] = useSearchQuery()
  const session = data?.sessions[Number(n) - 1]

  // Every student is editable, not only the ones the search shows, so an edit made
  // before searching for someone else is still saved.
  const entries = session
    ? data.students.map((s) => ({
        key: String(s.row),
        label: `${s.name}, Sec ${s.sec || '?'}`,
        row: s.row,
        adminNo: s.adminNo,
        name: s.name,
        sec: s.sec,
        session,
        value: s.marks[session],
      }))
    : []
  const editor = useMarkEditor(entries, save)

  if (!data) return null
  if (!session) return <NotFound back="/sessions" label="Sessions" />

  const students = data.students.filter((s) => matchesStudent(s, query))
  const marked = data.students.filter((s) => s.marks[session] !== null).length

  return (
    <div className={editor.editing ? 'editing' : undefined}>
      <BackLink to="/sessions">Sessions</BackLink>
      <header className="detail-head">
        <div>
          <h2>{session}</h2>
          <p className="secondary">
            {marked}/{data.students.length} marked
          </p>
        </div>
        <EditBar editor={editor} />
      </header>
      <EditStatus editor={editor} />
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
            <MarkCell editor={editor} entryKey={String(s.row)} value={s.marks[session]} label={`${s.name}, Sec ${s.sec || "?"}`} />
          </li>
        ))}
      </ul>
      {students.length === 0 && <p className="empty">No student matches “{query}”.</p>}
    </div>
  )
}
