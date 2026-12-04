// "← Students" link. Goes back in history when possible (keeps the search text),
// otherwise opens the list (e.g. when the page was opened from a shared link).
import { Link, useNavigate } from 'react-router'

export default function BackLink({ to, children }) {
  const navigate = useNavigate()
  const canGoBack = (window.history.state?.idx ?? 0) > 0
  return (
    <Link
      to={to}
      className="back"
      onClick={(e) => {
        if (canGoBack) {
          e.preventDefault()
          navigate(-1)
        }
      }}
    >
      ← {children}
    </Link>
  )
}
