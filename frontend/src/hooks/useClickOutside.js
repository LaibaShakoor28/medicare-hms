import { useEffect } from 'react'

/** Calls `handler` when the user clicks outside the element held by `ref` (used by dropdown menus). */
export function useClickOutside(ref, handler) {
  useEffect(() => {
    const listener = (e) => { if (ref.current && !ref.current.contains(e.target)) handler() }
    document.addEventListener('mousedown', listener)
    return () => document.removeEventListener('mousedown', listener)
  }, [ref, handler])
}
