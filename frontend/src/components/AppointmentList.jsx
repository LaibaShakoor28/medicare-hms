import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { EmptyState, StatusBadge } from './ui'
import { fmtDate, fmtTime } from '../utils/format'

/** Compact list of appointments used on the dashboards. `rows` come from /api/reports/dashboard/ */
export default function AppointmentList({ rows, showDate, empty = 'No appointments to show.', who = 'patient' }) {
  if (!rows?.length) return <EmptyState icon={CalendarDays} title={empty} />
  return (
    <ul className="list-plain">
      {rows.map((a) => (
        <li key={a.id} className="row between" style={{ flexWrap: 'nowrap' }}>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 14, minWidth: 0 }}>
            <div className="nowrap strong" style={{ width: showDate ? 92 : 64, color: 'var(--teal-700)' }}>
              {showDate && <div className="small muted">{fmtDate(a.date)}</div>}
              {fmtTime(a.time)}
            </div>
            <div style={{ minWidth: 0 }}>
              <Link to={`/appointments/${a.id}`} className="cell-main">{who === 'doctor' ? a.doctor_name : a.patient_name}</Link>
              <div className="cell-sub" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {who === 'doctor' ? a.department_name : `${a.department_name} - ${a.reason}`}
              </div>
            </div>
          </div>
          <StatusBadge status={a.status} />
        </li>
      ))}
    </ul>
  )
}
