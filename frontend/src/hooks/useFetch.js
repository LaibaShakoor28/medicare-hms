import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Runs an async loader and tracks  { data, loading, error }.
 *   const { data, loading, error, reload } = useFetch(() => api.patients.get(id), [id])
 * The 2nd argument is the dependency list: when it changes, the data is loaded again.
 */
export function useFetch(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const counter = useRef(0) // ignore answers that arrive late (old requests)

  const run = useCallback(() => {
    const id = ++counter.current
    setState((s) => ({ ...s, loading: true, error: null }))
    loaderRef.current()
      .then((data) => { if (id === counter.current) setState({ data, loading: false, error: null }) })
      .catch((err) => { if (id === counter.current) setState({ data: null, loading: false, error: err.message || 'Failed to load.' }) })
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run() }, deps)

  return { ...state, reload: run }
}
