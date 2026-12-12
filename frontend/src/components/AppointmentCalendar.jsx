import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { api } from '../services/api'
import { useFetch } from '../hooks/useFetch'
import { LoadingBlock } from './ui'
import { fmtTime, todayISO, toISO } from '../utils/format'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Month calendar. Each appointment is a small coloured chip; click it to open the appointment. */
export default function AppointmentCalendar({ filters, onPickDay }) {
  const navigate = useNavigate()
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })

  // Build the 6-week grid (weeks start on Monday).
  const cells = useMemo(() => {
    const first = new Date(cursor)
    const offset = (first.getDay() + 6) % 7
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset)
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  }, [cursor])

  const from = toISO(cells[0])
  const to = toISO(cells[41])
  const { data, loading, error } = useFetch(
    () => api.appointments.list({ ...filters, date_from: from, date_to: to, page_size: 200, ordering: 'time' }),
    [from, JSON.stringify(filters)],
  )

  const byDay = useMemo(() => {
    const map = {}
    ;(data?.results || []).forEach((a) => { (map[a.date] ||= []).push(a) })
    return map
  }, [data])

  const today = todayISO()
  const title = cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const shift = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))

  return (
    <div>
      <div className="cal-head">
        <h3>{title}</h3>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn-outline btn-sm" onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)) }}>Today</button>
          <button className="btn-icon" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={20} /></button>
          <button className="btn-icon" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={20} /></button>
        </div>
      </div>
      {error && <div className="alert alert-error" style={{ margin: 16 }}>{error}</div>}
      {loading && !data ? <LoadingBlock /> : (
        <div className="cal-grid" style={{ opacity: loading ? 0.6 : 1 }}>
          {DOW.map((d) => <div key={d} className="cal-dow">{d}</div>)}
          {cells.map((d) => {
            const iso = toISO(d)
            const events = byDay[iso] || []
            return (
              <div key={iso} className={`cal-cell ${d.getMonth() !== cursor.getMonth() ? 'out' : ''} ${iso === today ? 'today' : ''}`}>
                <span className="cal-day">{d.getDate()}</span>
                {events.slice(0, 3).map((a) => (
                  <button key={a.id} className={`cal-evt ${a.status}`} onClick={() => navigate(`/appointments/${a.id}`)} title={`${fmtTime(a.time)} - ${a.patient_name} with ${a.doctor_name} (${a.status_display})`}>
                    <span className="t">{a.time.slice(0, 5)} </span>{a.patient_name}
                  </button>
                ))}
                {events.length > 3 && <button className="cal-more" style={{ border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left' }} onClick={() => onPickDay(iso)}>+{events.length - 3} more</button>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
