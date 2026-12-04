import { useParams } from 'react-router'
import BackLink from '../components/BackLink.jsx'
import EditBar from '../components/EditBar.jsx'
import EditStatus from '../components/EditStatus.jsx'
import MarkCell from '../components/MarkCell.jsx'
import NotFound from './NotFound.jsx'
import { useData } from '../DataContext.jsx'
import { useMarkEditor } from '../hooks/useMarkEditor.js'

export default function StudentDetail() {
  const { row } = useParams() // the :row part of /students/:row
  const { data, save } = useData()
  const student = data?.students.find((s) => s.row === Number(row))

  // One editable cell per session for this student.
  const entries = student
    ? data.sessions.map((session) => ({
        key: session,
        label: session,
        row: student.row,
        adminNo: student.adminNo,
        name: student.name,
        sec: student.sec,
        session,
        value: student.marks[session],
      }))
    : []
  // Hooks must run on every render in the same order, so this sits above the early returns.
  const editor = useMarkEditor(entries, save)

  if (!data) return null
  if (!student) return <NotFound back="/students" label="Students" />

  return (
    <div className={editor.editing ? 'editing' : undefined}>
      <BackLink to="/students">Students</BackLink>
      <header className="detail-head">
        <div>
          <h2>{student.name}</h2>
          <p className="secondary">
            {student.adminNo} · Sec {student.sec || '?'} · {student.orientation}
          </p>
        </div>
        <EditBar editor={editor} />
      </header>
      <EditStatus editor={editor} />
      <ul className="list marks">
        {data.sessions.map((session) => (
          <li key={session} className="mark-row">
            <span className="primary">{session}</span>
            <MarkCell editor={editor} entryKey={session} value={student.marks[session]} label={session} />
          </li>
        ))}
      </ul>
    </div>
  )
}
