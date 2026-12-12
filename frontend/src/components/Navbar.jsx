import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, CalendarClock, CalendarX2, CheckCheck, ChevronDown, LogOut, Menu, Search, Settings, UserPlus, UserRound, CalendarCheck } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useClickOutside } from '../hooks/useClickOutside'
import { Avatar } from './ui'
import { ROLE_LABEL, timeAgo } from '../utils/format'

export const NOTIF_ICON = {
  APPOINTMENT_BOOKED: CalendarClock,
  APPOINTMENT_CONFIRMED: CalendarCheck,
  APPOINTMENT_CANCELLED: CalendarX2,
  APPOINTMENT_REMINDER: Bell,
  PATIENT_REGISTERED: UserPlus,
  GENERAL: Bell,
}

function NotificationBell({ unread, refreshUnread }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close)

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (next) {
      setLoading(true)
      try { setItems((await api.notifications.list({ page_size: 6 })).results) } finally { setLoading(false) }
    }
  }

  const openItem = async (n) => {
    if (!n.is_read) { await api.notifications.read(n.id).catch(() => {}); refreshUnread() }
    setOpen(false)
    if (n.link) navigate(n.link)
  }

  const markAll = async () => {
    await api.notifications.readAll()
    setItems((list) => list.map((n) => ({ ...n, is_read: true })))
    refreshUnread()
  }

  return (
    <div className="rel" ref={ref}>
      <button className="btn-icon" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        <Bell size={21} />
        {unread > 0 && <span className="bell-dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="dropdown wide">
          <div className="dropdown-head">
            <h3>Notifications</h3>
            {unread > 0 && <button className="btn btn-ghost btn-sm" onClick={markAll}><CheckCheck size={15} /> Mark all read</button>}
          </div>
          <div className="notif-list">
            {loading && <div className="loading-block" style={{ padding: 28 }}><div className="spinner" /></div>}
            {!loading && items.length === 0 && <div className="empty" style={{ padding: 28 }}><p>You have no notifications yet.</p></div>}
            {!loading && items.map((n) => {
              const Icon = NOTIF_ICON[n.type] || Bell
              return (
                <button key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`} onClick={() => openItem(n)}>
                  <span className={`dot ${n.is_read ? 'read' : ''}`} />
                  <Icon size={18} style={{ color: 'var(--navy-700)', flex: 'none', marginTop: 2 }} />
                  <span>
                    <span className="strong" style={{ display: 'block' }}>{n.title}</span>
                    <span className="small muted" style={{ display: 'block' }}>{n.message}</span>
                    <span className="small faint">{timeAgo(n.created_at)}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <Link to="/notifications" onClick={close} style={{ justifyContent: 'center', fontWeight: 600, color: 'var(--teal-700)' }}>View all notifications</Link>
        </div>
      )}
    </div>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close)

  const out = async () => {
    await logout()
    navigate('/login')
  }
  return (
    <div className="rel" ref={ref}>
      <button className="user-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">
        <Avatar name={user.full_name} />
        <span className="meta"><b>{user.full_name}</b><span>{ROLE_LABEL[user.role]}</span></span>
        <ChevronDown size={16} className="muted" />
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown-head" style={{ display: 'block' }}>
            <div className="strong">{user.full_name}</div>
            <div className="small muted">{user.email}</div>
          </div>
          <Link to="/profile" onClick={close} role="menuitem"><UserRound size={17} /> My profile</Link>
          <Link to="/settings" onClick={close} role="menuitem"><Settings size={17} /> Settings</Link>
          <div className="divider" />
          <button className="item" onClick={out} role="menuitem" style={{ color: 'var(--danger)' }}><LogOut size={17} /> Log out</button>
        </div>
      )}
    </div>
  )
}

export default function Navbar({ onMenu, unread, refreshUnread }) {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const navigate = useNavigate()

  // The search box looks for patients (staff / doctors) or appointments (patients).
  const target = user.role === 'PATIENT' ? '/appointments' : '/patients'
  const placeholder = user.role === 'PATIENT' ? 'Search my appointments' : 'Search patients by name, ID or phone'
  const submit = (e) => {
    e.preventDefault()
    if (q.trim()) navigate(`${target}?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <header className="topbar">
      <button className="btn-icon menu-btn" onClick={onMenu} aria-label="Open menu"><Menu size={22} /></button>
      <form className="global-search" onSubmit={submit} role="search">
        <Search size={18} />
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      </form>
      <div className="topbar-right">
        <NotificationBell unread={unread} refreshUnread={refreshUnread} />
        <UserMenu />
      </div>
    </header>
  )
}

export function useUnreadCount() {
  const [count, setCount] = useState(0)
  const refresh = useCallback(() => {
    api.notifications.unreadCount().then((d) => setCount(d.count)).catch(() => {})
  }, [])
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 30000) // check again every 30 seconds
    return () => clearInterval(t)
  }, [refresh])
  return [count, refresh]
}
