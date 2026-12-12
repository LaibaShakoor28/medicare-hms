import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarClock, CalendarDays, CheckCheck, FileText, Users } from 'lucide-react'
import { BarsChart, COLORS, ChartCard } from '../../components/Charts'
import AppointmentList from '../../components/AppointmentList'
import AppointmentActions from '../../components/AppointmentActions'
import { EmptyState, PageHeader, StatCard } from '../../components/ui'
import { fmtTime } from '../../utils/format'

export default function DoctorDashboard({ data, user, reload }) {
  const s = data.stats
  return (
    <div className="section-gap">
      <PageHeader title={`Good day, Dr. ${user.last_name}`} subtitle="Your schedule and patients at a glance.">
        <Link to="/medical-records" className="btn btn-outline"><FileText size={16} /> Medical records</Link>
        <Link to="/prescriptions" className="btn"><FileText size={16} /> Prescriptions</Link>
      </PageHeader>

      <div className="stat-grid">
        <StatCard icon={CalendarCheck} label="Today's appointments" value={s.today_appointments} />
        <StatCard icon={CalendarClock} label="Waiting for approval" value={s.pending_appointments} tone="warn" />
        <StatCard icon={CalendarDays} label="Upcoming confirmed" value={s.upcoming_appointments} tone="info" />
        <StatCard icon={CheckCheck} label="Completed visits" value={s.completed_appointments} tone="navy" />
        <StatCard icon={Users} label="My patients" value={s.my_patients} />
        <StatCard icon={FileText} label="Records written" value={s.records_written} tone="navy" />
      </div>

      <div className="grid-main">
        <section className="card">
          <div className="card-head"><h3>Today's schedule</h3></div>
          <div className="card-body">
            {data.today_list.length === 0 ? <EmptyState icon={CalendarDays} title="No appointments today" text="Enjoy the quiet day or check your upcoming appointments." /> : (
              <ul className="list-plain">
                {data.today_list.map((a) => (
                  <li key={a.id} className="row between">
                    <div>
                      <span className="strong" style={{ color: 'var(--teal-700)', marginRight: 12 }}>{fmtTime(a.time)}</span>
                      <Link to={`/appointments/${a.id}`} className="cell-main">{a.patient_name}</Link>
                      <div className="cell-sub">{a.reason}</div>
                    </div>
                    <AppointmentActions appt={a} onChanged={reload} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <ChartCard title="My appointments" subtitle="Last 6 months">
          <BarsChart data={data.appointments_chart} series={[
            { key: 'total', name: 'All', color: COLORS.navy }, { key: 'completed', name: 'Completed', color: COLORS.teal }]} />
        </ChartCard>
      </div>

      <section className="card">
        <div className="card-head"><h3>Requests waiting for your approval</h3><Link to="/appointments?status=PENDING" className="small strong">View all</Link></div>
        <div className="card-body">
          {data.pending_list.length === 0 ? <EmptyState title="No pending requests" /> : (
            <ul className="list-plain">
              {data.pending_list.map((a) => (
                <li key={a.id} className="row between">
                  <AppointmentList rows={[a]} showDate />
                  <AppointmentActions appt={a} onChanged={reload} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
