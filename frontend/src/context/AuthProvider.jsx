import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, hasTokens, setTokens, setUnauthorizedHandler } from '../lib/api.js'
import { AuthContext } from './contexts.js'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // 'loading' only while restoring a saved session on first load.
  const [status, setStatus] = useState(() => (hasTokens() ? 'loading' : 'anonymous'))

  useEffect(() => {
    // The API client calls this when a token can no longer be refreshed.
    setUnauthorizedHandler(() => {
      setUser(null)
      setStatus('anonymous')
    })
    return () => setUnauthorizedHandler(() => {})
  }, [])

  useEffect(() => {
    if (!hasTokens()) return undefined
    let cancelled = false
    api.users.me().then(
      (me) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      },
      (error) => {
        if (cancelled) return
        // Only drop the session if the server rejected it; a network error
        // shouldn't log anyone out.
        if (error.status === 401) setTokens(null)
        setStatus(error.status === 401 ? 'anonymous' : 'unreachable')
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email, password) => {
    await api.auth.login(email, password)
    setUser(await api.users.me())
    setStatus('authenticated')
  }, [])

  const register = useCallback(
    async ({ email, password, displayName }) => {
      await api.auth.register({ email, password, display_name: displayName })
      await login(email, password)
    },
    [login],
  )

  const logout = useCallback(async () => {
    try {
      await api.auth.logout()
    } catch {
      // Tokens are cleared locally either way.
    }
    setUser(null)
    setStatus('anonymous')
  }, [])

  const updateProfile = useCallback(async (displayName) => {
    setUser(await api.users.update({ display_name: displayName }))
  }, [])

  const deleteAccount = useCallback(async () => {
    await api.users.remove()
    setUser(null)
    setStatus('anonymous')
  }, [])

  const retry = useCallback(() => window.location.reload(), [])

  const value = useMemo(
    () => ({ user, status, login, register, logout, updateProfile, deleteAccount, retry }),
    [user, status, login, register, logout, updateProfile, deleteAccount, retry],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
