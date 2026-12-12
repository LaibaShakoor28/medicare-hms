import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Navbar, { useUnreadCount } from '../components/Navbar'

/** The frame around every logged-in page: sidebar + top bar + the page itself (<Outlet />). */
export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const [unread, refreshUnread] = useUnreadCount()
  const { pathname } = useLocation()

  // close the mobile menu and refresh the bell whenever the page changes
  useEffect(() => { setOpen(false); refreshUnread() }, [pathname, refreshUnread])

  return (
    <div className="app">
      <Sidebar open={open} onNavigate={() => setOpen(false)} unread={unread} />
      <div className={`scrim ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <Navbar onMenu={() => setOpen(true)} unread={unread} refreshUnread={refreshUnread} />
        <main className="content" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
