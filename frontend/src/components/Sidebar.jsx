import { NavLink } from 'react-router-dom'
import Logo from './Logo'
import { NAV } from '../utils/nav'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABEL } from '../utils/format'

export default function Sidebar({ open, onNavigate, unread }) {
  const { user, hospital } = useAuth()
  const items = NAV[user.role] || []
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
      <NavLink to="/dashboard" className="brand" onClick={onNavigate}>
        <Logo size={36} />
        <span>MediCare HMS<small>{hospital?.name || 'Hospital management'}</small></span>
      </NavLink>
      <nav className="nav">
        {items.map(({ to, label, icon: Icon, badge }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon size={19} />
            {label}
            {badge && unread > 0 && <span className="nav-count">{unread > 99 ? '99+' : unread}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-foot">
        <strong>{user.full_name}</strong>
        {ROLE_LABEL[user.role]}
      </div>
    </aside>
  )
}
