// React Context lets every screen read the same marks data without passing it
// down through props. The data is loaded once here and shared by all pages.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { fetchMarks, saveMarks } from './api.js'

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const [data, setData] = useState(null) // { sessions, students } once loaded
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // useCallback keeps the same function between renders, so it is safe to use in useEffect.
  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await fetchMarks())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  // useEffect with [refresh] runs once after the first render: load the data.
  useEffect(() => {
    refresh()
  }, [refresh])

  // Saving returns fresh data from the sheet, so every screen updates right away.
  // Errors are thrown to the caller (the edit screen), which keeps the user's edits.
  const save = useCallback(
    async (updates) => {
      const result = await saveMarks(updates)
      if (result.students) setData(result)
      else await refresh() // saved, but the server could not send fresh data: load it now
    },
    [refresh],
  )

  return <DataContext.Provider value={{ data, loading, error, refresh, save }}>{children}</DataContext.Provider>
}

/** Custom hook: `const { data, loading } = useData()` in any component. */
export function useData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used inside <DataProvider>')
  return value
}
