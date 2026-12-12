import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarClock, CalendarDays, Plus, Receipt, Stethoscope, UserPlus, Users } from 'lucide-react'
import AppointmentList from '../../components/AppointmentList'
import AppointmentActions from '../../components/AppointmentActions'
import { EmptyState, PageHeader, StatCard } from '../../components/ui'
import { timeAgo } from '../../utils/format'

export default function ReceptionistDashboard({ data, user, reload }) {
  const s = data.stats
  return (
    <div className="section-gap">
      <PageHeader title={`Hello, ${user.first_name}`} subtitle="Front desk overview for today.">
        <Link to="/patients?new=1" className="btn btn-outline"><UserPlus size={16} /> Register patient</Link>
        <Link to="/appointments?new=1" className="btn"><Plus size={16} /> Book appointment</Link>
      </PageHeader>

      <div className="stat-grid">
        <StatCard icon={CalendarCheck} label="Appointments today" value={s.today_appointments} />
        <StatCard icon={CalendarClock} label="Pending approval" value={s.pending_appointments} tone="warn" />
        <StatCard icon={Users} label="Patients" value={s.total_patients} tone="navy" />
        <StatCard icon={UserPlus} label="New this month" value={s.new_patients_this_month} />
        <StatCard icon={Stethoscope} label="Doctors" value={s.total_doctors} tone="info" />
        <StatCard icon={Receipt} label="Unpaid or partly paid bills" value={s.unpaid_bills} tone="danger" />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Today's appointments</h3><Link to="/appointments" className="small strong">View all</Link></div>
          <div className="card-body"><AppointmentList rows={data.today_list} empty="No appointments scheduled for today." /></div>
        </section>
        <section className="card">
          <div className="card-head"><h3>Waiting for approval</h3></div>
          <div className="card-body">
            {data.pending_list.length === 0 ? <EmptyState icon={CalendarDays} title="All caught up" text="There are no requests waiting." /> : (
              <ul className="list-plain">
                {data.pending_list.map((a) => (
                  <li key={a.id}>
                    <AppointmentList rows={[a]} showDate />
                    <div className="mt-1"><AppointmentActions appt={a} onChanged={reload} /></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3>Recent activity</h3></div>
        <div className="card-body">
          <ul className="list-plain">
            {data.recent_activities.map((a, i) => (
              <li key={i} className="row between"><Link to={a.link} style={{ color: 'var(--ink)' }}>{a.text}</Link><span className="small faint">{timeAgo(a.time)}</span></li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
