import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { api } from '../services/api'
import { ErrorState, LoadingBlock } from '../components/ui'
import AdminDashboard from './dashboards/AdminDashboard'
import DoctorDashboard from './dashboards/DoctorDashboard'
import ReceptionistDashboard from './dashboards/ReceptionistDashboard'
import PatientDashboard from './dashboards/PatientDashboard'

/** Loads the statistics for the logged-in role from the API and shows the right dashboard. */
export default function Dashboard() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useFetch(() => api.reports.dashboard(), [])

  if (loading && !data) return <LoadingBlock text="Loading your dashboard..." />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const props = { data, user, reload }
  switch (user.role) {
    case 'ADMIN': return <AdminDashboard {...props} />
    case 'DOCTOR': return <DoctorDashboard {...props} />
    case 'RECEPTIONIST': return <ReceptionistDashboard {...props} />
    default: return <PatientDashboard {...props} />
  }
}
