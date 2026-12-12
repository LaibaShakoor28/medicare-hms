/**
 * Centralised API service layer.
 * Every page talks to Django ONLY through this file, using the browser's Fetch API.
 *
 *  - request()     : one function that adds the auth token, sends JSON, and turns
 *                    error responses into a friendly ApiError.
 *  - crud(name)    : builds list / get / create / update / patch / remove for a resource.
 *  - api.*         : all endpoints of the backend grouped by module.
 */

const BASE = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'medicare_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(message, status = 0, errors = {}) {
    super(message)
    this.status = status
    this.errors = errors // { fieldName: ["message", ...] }
  }
}

// AuthContext registers a function here so a 401 (expired token) logs the user out.
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

function buildUrl(path, params) {
  const qs = new URLSearchParams()
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.append(k, v)
  })
  const q = qs.toString()
  return `${BASE}${path}${q ? `?${q}` : ''}`
}

export async function request(path, { method = 'GET', body, params } = {}) {
  const headers = { Accept: 'application/json' }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Token ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check that the backend is running on port 8000.')
  }

  if (res.status === 204) return null
  const data = await res.json().catch(() => null)

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized()
    const message =
      data?.detail ||
      (res.status === 404 ? 'The requested item was not found.' : null) ||
      (res.status >= 500 ? 'Something went wrong on the server. Please try again.' : 'The request failed.')
    throw new ApiError(message, res.status, data?.errors || {})
  }
  return data
}

const crud = (name) => ({
  list: (params) => request(`/${name}/`, { params }),
  get: (id) => request(`/${name}/${id}/`),
  create: (body) => request(`/${name}/`, { method: 'POST', body }),
  update: (id, body) => request(`/${name}/${id}/`, { method: 'PUT', body }),
  patch: (id, body) => request(`/${name}/${id}/`, { method: 'PATCH', body }),
  remove: (id) => request(`/${name}/${id}/`, { method: 'DELETE' }),
})

const post = (path, body) => request(path, { method: 'POST', body })

export const api = {
  auth: {
    login: (body) => post('/auth/login/', body),
    register: (body) => post('/auth/register/', body),
    logout: () => post('/auth/logout/'),
    me: () => request('/auth/me/'),
    updateMe: (body) => request('/auth/me/', { method: 'PATCH', body }),
    changePassword: (body) => post('/auth/change-password/', body),
  },
  users: crud('users'),
  settings: {
    get: () => request('/settings/'),
    update: (body) => request('/settings/', { method: 'PUT', body }),
  },
  patients: crud('patients'),
  doctors: crud('doctors'),
  departments: crud('departments'),
  appointments: {
    ...crud('appointments'),
    slots: (doctor, date) => request('/appointments/available-slots/', { params: { doctor, date } }),
    confirm: (id) => post(`/appointments/${id}/confirm/`),
    reject: (id) => post(`/appointments/${id}/reject/`),
    cancel: (id) => post(`/appointments/${id}/cancel/`),
    complete: (id) => post(`/appointments/${id}/complete/`),
  },
  records: crud('medical-records'),
  prescriptions: crud('prescriptions'),
  bills: {
    ...crud('bills'),
    markPaid: (id) => post(`/bills/${id}/mark-paid/`),
    markUnpaid: (id) => post(`/bills/${id}/mark-unpaid/`),
    recordPayment: (id, amount) => post(`/bills/${id}/record-payment/`, { amount }),
  },
  notifications: {
    list: (params) => request('/notifications/', { params }),
    unreadCount: () => request('/notifications/unread-count/'),
    read: (id) => post(`/notifications/${id}/read/`),
    readAll: () => post('/notifications/mark-all-read/'),
    remove: (id) => request(`/notifications/${id}/`, { method: 'DELETE' }),
  },
  reports: {
    dashboard: () => request('/reports/dashboard/'),
    analytics: (months) => request('/reports/analytics/', { params: { months } }),
  },
}

/** Load EVERY row of a list endpoint (used to fill dropdowns). */
export const listAll = (resource, params) => resource.list({ ...params, page_size: 200 }).then((d) => d.results)
