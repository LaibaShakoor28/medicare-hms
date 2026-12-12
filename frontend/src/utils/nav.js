import {
  LayoutDashboard, Users, Stethoscope, Building2, CalendarDays, FileText, Pill, Receipt,
  BarChart3, Settings, Bell, UserCog, UserRound,
} from 'lucide-react'

// What each role sees in the sidebar. (The server enforces the same rules again.)
const dash = { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }
const notif = { to: '/notifications', label: 'Notifications', icon: Bell, badge: true }

export const NAV = {
  ADMIN: [
    dash,
    { to: '/patients', label: 'Patients', icon: Users },
    { to: '/doctors', label: 'Doctors', icon: Stethoscope },
    { to: '/departments', label: 'Departments', icon: Building2 },
    { to: '/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/medical-records', label: 'Medical records', icon: FileText },
    { to: '/prescriptions', label: 'Prescriptions', icon: Pill },
    { to: '/billing', label: 'Billing', icon: Receipt },
    { to: '/reports', label: 'Reports', icon: BarChart3 },
    { to: '/users', label: 'Users', icon: UserCog },
    notif,
    { to: '/settings', label: 'Settings', icon: Settings },
  ],
  DOCTOR: [
    dash,
    { to: '/appointments', label: 'My appointments', icon: CalendarDays },
    { to: '/patients', label: 'My patients', icon: Users },
    { to: '/medical-records', label: 'Medical records', icon: FileText },
    { to: '/prescriptions', label: 'Prescriptions', icon: Pill },
    { to: '/doctors', label: 'Doctor directory', icon: Stethoscope },
    notif,
    { to: '/profile', label: 'My profile', icon: UserRound },
  ],
  RECEPTIONIST: [
    dash,
    { to: '/patients', label: 'Patients', icon: Users },
    { to: '/doctors', label: 'Doctors', icon: Stethoscope },
    { to: '/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/billing', label: 'Billing', icon: Receipt },
    notif,
    { to: '/profile', label: 'My profile', icon: UserRound },
  ],
  PATIENT: [
    dash,
    { to: '/appointments', label: 'My appointments', icon: CalendarDays },
    { to: '/doctors', label: 'Find a doctor', icon: Stethoscope },
    { to: '/medical-records', label: 'Medical records', icon: FileText },
    { to: '/prescriptions', label: 'Prescriptions', icon: Pill },
    { to: '/billing', label: 'My bills', icon: Receipt },
    notif,
    { to: '/profile', label: 'My profile', icon: UserRound },
  ],
}
