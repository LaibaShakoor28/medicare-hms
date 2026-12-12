import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarDays, FileText, Pill, Plus, Receipt, Wallet } from 'lucide-react'
import AppointmentList from '../../components/AppointmentList'
import { PageHeader, StatCard } from '../../components/ui'
import { money } from '../../utils/format'

export default function PatientDashboard({ data, user }) {
  const s = data.stats
  return (
    <div className="section-gap">
      <PageHeader title={`Hello, ${user.first_name}`} subtitle="Your health information in one place.">
        <Link to="/appointments?new=1" className="btn"><Plus size={16} /> Request appointment</Link>
      </PageHeader>

      <div className="stat-grid">
        <StatCard icon={CalendarDays} label="Upcoming appointments" value={s.upcoming_appointments} />
        <StatCard icon={CalendarCheck} label="Completed visits" value={s.completed_visits} tone="navy" />
        <StatCard icon={FileText} label="Medical records" value={s.medical_records} tone="info" />
        <StatCard icon={Pill} label="Prescriptions" value={s.prescriptions} />
        <StatCard icon={Receipt} label="Unpaid bills" value={s.unpaid_bills} tone="warn" />
        <StatCard icon={Wallet} label="Amount due" value={money(s.outstanding_balance)} tone="danger" />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Upcoming appointments</h3><Link to="/appointments" className="small strong">View all</Link></div>
          <div className="card-body"><AppointmentList showDate who="doctor" rows={data.upcoming_list} empty="No upcoming appointments. Request one when you need it." /></div>
        </section>
        <section className="card">
          <div className="card-head"><h3>Recent visits and requests</h3></div>
          <div className="card-body"><AppointmentList showDate who="doctor" rows={data.recent_list} empty="Nothing here yet." /></div>
        </section>
      </div>
    </div>
  )
}
