import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Minimal data-fetching hook.
 *
 * `key` identifies the request (use a string built from its inputs). Whenever
 * it changes, `fetcher` runs again. While refetching, the previous data stays
 * available so lists don't flash empty.
 *
 * Returns { data, error, loading, reload, setData }.
 */
export function useQuery(fetcher, key) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ id: null, data: undefined, error: null })
  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const id = `${key}#${version}`

  useEffect(() => {
    let cancelled = false
    fetcherRef.current().then(
      (data) => {
        if (!cancelled) setState({ id, data, error: null })
      },
      (error) => {
        if (!cancelled) setState((previous) => ({ id, data: previous.data, error }))
      },
    )
    return () => {
      cancelled = true
    }
  }, [id])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  // Apply a local change (e.g. after a successful edit) without refetching.
  const setData = useCallback(
    (update) =>
      setState((previous) => ({
        ...previous,
        data: typeof update === 'function' ? update(previous.data) : update,
      })),
    [],
  )

  return {
    data: state.data,
    error: state.id === id ? state.error : null,
    loading: state.id !== id,
    reload,
    setData,
  }
}
