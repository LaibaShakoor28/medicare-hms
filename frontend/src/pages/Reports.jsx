import { useState } from 'react'
import { CalendarCheck, CalendarDays, Printer, Receipt, UserPlus, Users, Wallet } from 'lucide-react'
import { api } from '../services/api'
import { useFetch } from '../hooks/useFetch'
import { BarsChart, COLORS, ChartCard, DonutChart, TrendChart } from '../components/Charts'
import { ErrorState, LoadingBlock, PageHeader, StatCard } from '../components/ui'
import { money } from '../utils/format'

const STATUS_COLORS = [COLORS.amber, COLORS.teal, COLORS.navy, COLORS.grey, COLORS.red]

function SimpleTable({ columns, rows }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{columns.map((c) => <th key={c.header} className={c.right ? 'right' : ''}>{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.header} className={c.right ? 'right' : ''}>{c.render(r)}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}

export default function Reports() {
  const [months, setMonths] = useState(6)
  const { data, loading, error, reload } = useFetch(() => api.reports.analytics(months), [months])

  return (
    <>
      <div className="no-print">
        <PageHeader title="Reports and analytics" subtitle="Live figures calculated from the hospital database.">
          <select className="select" style={{ width: 'auto' }} value={months} onChange={(e) => setMonths(Number(e.target.value))} aria-label="Report period">
            <option value={3}>Last 3 months</option>
            <option value={6}>Last 6 months</option>
            <option value={12}>Last 12 months</option>
          </select>
          <button className="btn btn-outline" onClick={() => window.print()}><Printer size={16} /> Print report</button>
        </PageHeader>
      </div>

      {loading && !data ? <LoadingBlock text="Calculating reports..." /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="section-gap" style={{ opacity: loading ? 0.6 : 1 }}>
          <div className="stat-grid">
            <StatCard icon={Users} label="Total patients" value={data.summary.patients} tone="navy" />
            <StatCard icon={UserPlus} label={`New patients (${months} months)`} value={data.summary.new_patients} />
            <StatCard icon={CalendarDays} label="Appointments" value={data.summary.appointments} tone="info" />
            <StatCard icon={CalendarCheck} label="Completed" value={data.summary.completed_appointments} />
            <StatCard icon={Receipt} label="Total billed" value={money(data.summary.billed)} tone="navy" />
            <StatCard icon={Wallet} label="Outstanding" value={money(data.summary.outstanding)} tone="danger" />
          </div>

          <div className="grid-2">
            <ChartCard title="Patient registration report" subtitle="New patients each month">
              <BarsChart data={data.patient_registrations} series={[{ key: 'count', name: 'New patients', color: COLORS.teal }]} />
            </ChartCard>
            <ChartCard title="Appointment report" subtitle="Appointments by month and outcome">
              <BarsChart stacked data={data.appointments_monthly} series={[
                { key: 'completed', name: 'Completed', color: COLORS.teal },
                { key: 'confirmed', name: 'Confirmed', color: COLORS.navy },
                { key: 'cancelled', name: 'Cancelled / rejected', color: COLORS.grey },
              ]} />
            </ChartCard>
          </div>

          <div className="grid-main">
            <ChartCard title="Revenue report" subtitle="Billed and received per month">
              <TrendChart money data={data.revenue_monthly} series={[
                { key: 'billed', name: 'Billed', color: COLORS.navy }, { key: 'collected', name: 'Received', color: COLORS.teal }]} />
            </ChartCard>
            <ChartCard title="Appointment status" subtitle={`Last ${months} months`}>
              <DonutChart data={data.appointment_status} colors={STATUS_COLORS} />
            </ChartCard>
          </div>

          <section className="card">
            <div className="card-head"><h3>Doctor activity</h3></div>
            <div className="card-body" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <SimpleTable rows={data.doctor_activity} columns={[
                { header: 'Doctor', render: (d) => <span className="cell-main">{d.doctor_name}</span> },
                { header: 'Department', render: (d) => d.department },
                { header: 'Appointments', right: true, render: (d) => d.appointments },
                { header: 'Completed', right: true, render: (d) => d.completed },
                { header: 'Patients seen', right: true, render: (d) => d.patients },
                { header: 'Billed revenue', right: true, render: (d) => money(d.revenue) },
              ]} />
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Department statistics</h3></div>
            <div className="card-body" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <SimpleTable rows={data.department_stats} columns={[
                { header: 'Department', render: (d) => <span className="cell-main">{d.department}</span> },
                { header: 'Doctors', right: true, render: (d) => d.doctors },
                { header: 'Appointments', right: true, render: (d) => d.appointments },
                { header: 'Billed revenue', right: true, render: (d) => money(d.revenue) },
              ]} />
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Monthly statistics</h3></div>
            <div className="card-body" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <SimpleTable rows={data.revenue_monthly.map((m, i) => ({ ...m, patients: data.patient_registrations[i].count, appt: data.appointments_monthly[i] }))} columns={[
                { header: 'Month', render: (m) => <span className="cell-main">{m.label}</span> },
                { header: 'New patients', right: true, render: (m) => m.patients },
                { header: 'Appointments', right: true, render: (m) => m.appt.total },
                { header: 'Completed', right: true, render: (m) => m.appt.completed },
                { header: 'Billed', right: true, render: (m) => money(m.billed) },
                { header: 'Received', right: true, render: (m) => money(m.collected) },
              ]} />
            </div>
          </section>
        </div>
      )}
    </>
  )
}
