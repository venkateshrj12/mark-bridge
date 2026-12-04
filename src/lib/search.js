// Search helpers used by the search bars. Case-insensitive "contains" matching.

function normalise(text) {
  return String(text ?? '').trim().toLowerCase()
}

/** Does this student match what was typed? Matches name or admission number. */
export function matchesStudent(student, query) {
  const q = normalise(query)
  if (!q) return true
  return normalise(student.name).includes(q) || normalise(student.adminNo).includes(q)
}

/** Does this session name match what was typed? "3" finds Session 3 and Session 13. */
export function matchesSession(sessionName, query) {
  const q = normalise(query)
  return !q || normalise(sessionName).includes(q)
}
