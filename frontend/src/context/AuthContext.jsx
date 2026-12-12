import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from '../services/api'
import { setCurrency } from '../utils/format'

const AuthContext = createContext(null)

/**
 * Holds the logged-in user, the hospital settings and the login / logout functions.
 * Any component can call  const { user, login, logout } = useAuth()
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [hospital, setHospital] = useState(null)
  const [loading, setLoading] = useState(!!tokenStore.get()) // only "loading" if a token exists

  const loadHospital = useCallback(async () => {
    try {
      const s = await api.settings.get()
      setHospital(s)
      setCurrency(s.currency)
    } catch { /* settings are optional for rendering */ }
  }, [])

  const clearSession = useCallback(() => {
    tokenStore.clear()
    setUser(null)
  }, [])

  useEffect(() => { setUnauthorizedHandler(clearSession) }, [clearSession])

  // On page refresh: if a token is stored, ask the server who we are.
  useEffect(() => {
    if (!tokenStore.get()) return
    api.auth.me()
      .then((u) => { setUser(u); return loadHospital() })
      .catch(() => clearSession())
      .finally(() => setLoading(false))
  }, [clearSession, loadHospital])

  const login = async (email, password) => {
    const data = await api.auth.login({ email, password })
    tokenStore.set(data.token)
    setUser(data.user)
    await loadHospital()
    return data.user
  }

  const register = async (payload) => {
    const data = await api.auth.register(payload)
    tokenStore.set(data.token)
    setUser(data.user)
    await loadHospital()
    return data.user
  }

  const logout = async () => {
    try { await api.auth.logout() } catch { /* token may already be invalid */ }
    clearSession()
  }

  const value = useMemo(
    () => ({ user, hospital, loading, login, register, logout, setUser, setHospital, refreshUser: () => api.auth.me().then(setUser) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, hospital, loading],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
