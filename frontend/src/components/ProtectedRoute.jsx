import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LoadingBlock, EmptyState } from './ui'

/**
 * Guards a group of routes.
 *  - not logged in            -> redirected to /login (and sent back afterwards)
 *  - logged in, wrong role    -> "no access" message
 * (The Django API checks the role again, so this is for convenience, not security.)
 */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingBlock text="Checking your session..." />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="You do not have access to this page"
        text="Your role does not include this area. Use the menu to open a page you can access."
        action={<Link className="btn" to="/dashboard">Back to dashboard</Link>}
      />
    )
  }
  return <Outlet />
}
