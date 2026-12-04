// A search box whose text lives in the URL (?q=...). Keeping it in the URL means the
// phone's back button brings you back to the same filtered list.
import { useSearchParams } from 'react-router'

export function useSearchQuery() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const setQuery = (text) => setParams(text ? { q: text } : {}, { replace: true }) // replace: no history entry per keystroke
  return [query, setQuery]
}

export default function SearchBar({ value, onChange, placeholder }) {
  return (
    <div className="search">
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)} // "controlled input": React state is the source of truth
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        enterKeyHint="search"
      />
    </div>
  )
}
