import { Link, useParams } from 'react-router-dom'
import { CalendarPlus } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { Avatar, Badge, DetailList, ErrorState, LoadingBlock, PageHeader } from '../components/ui'
import { money } from '../utils/format'

export default function DoctorDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data: d, loading, error, reload } = useFetch(() => api.doctors.get(id), [id])
  if (loading && !d) return <LoadingBlock />
  if (error) return <ErrorState message={error} onRetry={reload} />
  const canBook = ['ADMIN', 'RECEPTIONIST', 'PATIENT'].includes(user.role) && d.is_available

  return (
    <>
      <PageHeader title="Doctor profile" back={{ to: '/doctors', label: 'Back to doctors' }}>
        {canBook && <Link to={`/appointments?new=1&doctor=${d.id}`} className="btn btn-accent"><CalendarPlus size={16} /> Book appointment</Link>}
      </PageHeader>

      <div className="card card-pad">
        <div className="profile-head">
          <Avatar name={`${d.first_name} ${d.last_name}`} large />
          <div className="grow">
            <h2>{d.full_name}</h2>
            <div className="muted">{d.specialization}</div>
            <div className="row mt-1">
              <Badge tone="teal">{d.department_name}</Badge>
              <Badge tone={d.is_available ? 'ok' : 'neutral'}>{d.is_available ? 'Accepting appointments' : 'Not available'}</Badge>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="small muted">Consultation fee</div>
            <div className="stat-value">{money(d.consultation_fee)}</div>
          </div>
        </div>
      </div>

      <div className="grid-main mt-2">
        <section className="card">
          <div className="card-head"><h3>Details</h3></div>
          <div className="card-body">
            <DetailList items={[
              ['Qualification', d.qualification],
              ['Experience', `${d.experience_years} years`],
              ['Department', d.department_name],
              ['Phone', d.phone],
              ['Email', d.email],
              ['Working days', d.available_days_list.join(', ')],
              ['Working hours', `${d.available_from.slice(0, 5)} - ${d.available_to.slice(0, 5)}`],
            ]} />
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h3>About</h3></div>
          <div className="card-body"><p className="muted">{d.bio || 'No biography has been added yet.'}</p></div>
        </section>
      </div>
    </>
  )
}
