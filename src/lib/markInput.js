// Turning what the user types into a mark, and a mark into display text.

const NUMBER = /^(\d+(\.\d*)?|\.\d+)$/ // 7, 6.5, .5 — no signs, letters or exponents

/**
 * '' → { ok: true, value: null } (clears the mark)
 * '6.5' → { ok: true, value: 6.5 }
 * 'abc' / '-1' → { ok: false, error }
 */
export function parseMarkInput(text) {
  const trimmed = String(text ?? '').trim()
  if (trimmed === '') return { ok: true, value: null }
  if (!NUMBER.test(trimmed)) return { ok: false, error: 'Enter a number (0 or more), or leave empty' }
  return { ok: true, value: Number(trimmed) }
}

/** null → '–' so empty marks are visible; numbers as-is. */
export function formatMark(value) {
  return value === null || value === undefined ? '–' : String(value)
}
