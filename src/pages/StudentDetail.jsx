import { useParams } from 'react-router'
import BackLink from '../components/BackLink.jsx'
import NotFound from './NotFound.jsx'
import { useData } from '../DataContext.jsx'
import { formatMark } from '../lib/markInput.js'

export default function StudentDetail() {
  const { row } = useParams() // the :row part of /students/:row
  const { data } = useData()
  if (!data) return null

  const student = data.students.find((s) => s.row === Number(row))
  if (!student) return <NotFound back="/students" label="Students" />

  return (
    <>
      <BackLink to="/students">Students</BackLink>
      <header className="detail-head">
        <h2>{student.name}</h2>
        <p className="secondary">
          {student.adminNo} · Sec {student.sec || '?'} · {student.orientation}
        </p>
      </header>
      <ul className="list marks">
        {data.sessions.map((session) => (
          <li key={session} className="mark-row">
            <span className="primary">{session}</span>
            <span className="mark">{formatMark(student.marks[session])}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
