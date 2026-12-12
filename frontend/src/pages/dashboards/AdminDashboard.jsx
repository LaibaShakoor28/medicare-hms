import { Link } from 'react-router-dom'
import { Building2, CalendarCheck, CalendarClock, CalendarDays, FileText, Receipt, Stethoscope, UserPlus, Users, Wallet } from 'lucide-react'
import { BarsChart, COLORS, ChartCard, TrendChart } from '../../components/Charts'
import AppointmentList from '../../components/AppointmentList'
import { EmptyState, PageHeader, StatCard } from '../../components/ui'
import { money, timeAgo } from '../../utils/format'

const ACTIVITY_ICON = { appointment: CalendarDays, patient: UserPlus, bill: Receipt, record: FileText }

export default function AdminDashboard({ data, user }) {
  const s = data.stats
  const r = data.revenue
  return (
    <div className="section-gap">
      <PageHeader title={`Welcome back, ${user.first_name}`} subtitle="Here is what is happening across the hospital." />

      <div className="stat-grid">
        <StatCard icon={Users} label="Registered patients" value={s.total_patients} />
        <StatCard icon={Stethoscope} label="Doctors" value={s.total_doctors} tone="navy" />
        <StatCard icon={CalendarDays} label="Total appointments" value={s.total_appointments} tone="info" />
        <StatCard icon={CalendarCheck} label="Appointments today" value={s.today_appointments} />
        <StatCard icon={Building2} label="Departments" value={s.total_departments} tone="navy" />
        <StatCard icon={CalendarClock} label="Pending approval" value={s.pending_appointments} tone="warn" />
      </div>

      <div className="grid-3">
        <div className="stat-card"><div className="stat-icon navy"><Receipt size={22} /></div><div><div className="stat-value">{money(r.billed)}</div><div className="stat-label">Total billed</div></div></div>
        <div className="stat-card"><div className="stat-icon"><Wallet size={22} /></div><div><div className="stat-value">{money(r.collected)}</div><div className="stat-label">Payments received</div></div></div>
        <div className="stat-card"><div className="stat-icon danger"><Receipt size={22} /></div><div><div className="stat-value">{money(r.outstanding)}</div><div className="stat-label">Outstanding balance</div></div></div>
      </div>

      <div className="grid-main">
        <ChartCard title="Appointment overview" subtitle="Last 6 months">
          <BarsChart
            data={data.appointments_chart}
            series={[
              { key: 'completed', name: 'Completed', color: COLORS.teal },
              { key: 'total', name: 'All appointments', color: COLORS.navy },
              { key: 'cancelled', name: 'Cancelled / rejected', color: COLORS.grey },
            ]}
          />
        </ChartCard>
        <ChartCard title="Patient registrations" subtitle="New patients per month">
          <TrendChart data={data.patients_chart} series={[{ key: 'count', name: 'New patients', color: COLORS.teal }]} />
        </ChartCard>
      </div>

      <ChartCard title="Revenue" subtitle="Amount billed and amount received per month">
        <TrendChart money data={data.revenue_chart} series={[
          { key: 'billed', name: 'Billed', color: COLORS.navy },
          { key: 'collected', name: 'Received', color: COLORS.teal },
        ]} />
      </ChartCard>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Today's appointments</h3><Link to="/appointments" className="small strong">View all</Link></div>
          <div className="card-body"><AppointmentList rows={data.today_list} empty="No appointments scheduled for today." /></div>
        </section>
        <section className="card">
          <div className="card-head"><h3>Recent activity</h3></div>
          <div className="card-body">
            {data.recent_activities.length === 0 ? <EmptyState title="No activity yet" /> : (
              <ul className="list-plain">
                {data.recent_activities.map((a, i) => {
                  const Icon = ACTIVITY_ICON[a.type] || CalendarDays
                  return (
                    <li key={i} className="activity">
                      <div className={`a-icon ${a.type}`}><Icon size={17} /></div>
                      <div>
                        <Link to={a.link} style={{ color: 'var(--ink)' }}>{a.text}</Link>
                        <div className="small faint">{timeAgo(a.time)}</div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
