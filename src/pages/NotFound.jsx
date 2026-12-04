import { Link } from 'react-router'

export default function NotFound({ back = '/students', label = 'Students' }) {
  return (
    <div className="empty">
      <p>Not found.</p>
      <Link to={back}>← Back to {label}</Link>
    </div>
  )
}
