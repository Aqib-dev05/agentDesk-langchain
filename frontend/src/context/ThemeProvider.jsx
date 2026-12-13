import { useCallback, useEffect, useMemo, useState } from 'react'
import { ThemeContext } from './contexts.js'

const STORAGE_KEY = 'agentdesk.theme'

function initialTheme() {
  // index.html already applied the right class before first paint; mirror it.
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export default function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // Preference just won't persist.
      }
      return next
    })
  }, [])

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
