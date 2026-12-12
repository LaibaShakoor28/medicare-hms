import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, Eye, List, Plus } from 'lucide-react'
import { api, listAll } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import { useFetch } from '../hooks/useFetch'
import { usePagedList } from '../hooks/usePagedList'
import { DataTable, EmptyState, IconAction, PageHeader, Pagination, SearchBar, StatusBadge } from '../components/ui'
import Modal from '../components/Modal'
import BookingForm from '../components/BookingForm'
import AppointmentActions from '../components/AppointmentActions'
import AppointmentCalendar from '../components/AppointmentCalendar'
import { fmtDate, fmtTime, STATUS_LABEL } from '../utils/format'

export default function Appointments() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [view, setView] = useState('list')
  const [booking, setBooking] = useState(params.get('new') ? { doctor: params.get('doctor') || '' } : null)
  const list = usePagedList(api.appointments.list, { status: params.get('status') || '', doctor: '', date_from: '', date_to: '' }, {}, 10, params.get('q') || '')
  const { data: doctors } = useFetch(() => (user.role === 'DOCTOR' ? Promise.resolve([]) : listAll(api.doctors)), [])

  const canBook = ['ADMIN', 'RECEPTIONIST', 'PATIENT'].includes(user.role)
  const isPatient = user.role === 'PATIENT'
  const isDoctor = user.role === 'DOCTOR'

  const columns = [
    { header: 'Date and time', render: (a) => (
      <div className="nowrap"><div className="cell-main">{fmtDate(a.date)}</div><div className="cell-sub">{fmtTime(a.time)}</div></div>
    ) },
    ...(!isPatient ? [{ header: 'Patient', render: (a) => <><Link to={`/patients/${a.patient}`} onClick={(e) => e.stopPropagation()} className="cell-main">{a.patient_name}</Link><div className="cell-sub">{a.patient_code}</div></> }] : []),
    ...(!isDoctor ? [{ header: 'Doctor', render: (a) => <><div>{a.doctor_name}</div><div className="cell-sub">{a.department_name}</div></> }] : []),
    { header: 'Reason', render: (a) => <span style={{ display: 'block', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.reason}</span> },
    { header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
    { header: '', className: 'right', render: (a) => (
      <div className="row" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
        <AppointmentActions appt={a} onChanged={list.reload} />
        <IconAction icon={Eye} label="View details" to={`/appointments/${a.id}`} />
      </div>
    ) },
  ]

  const calendarFilters = { status: list.filters.status, doctor: list.filters.doctor, search: list.search }
  const pickDay = (iso) => { list.setFilter('date_from', iso); list.setFilter('date_to', iso); setView('list') }
  const filtered = list.search || list.filters.status || list.filters.doctor || list.filters.date_from || list.filters.date_to

  return (
    <>
      <PageHeader title={isPatient ? 'My appointments' : isDoctor ? 'My appointments' : 'Appointments'}
        subtitle={isPatient ? 'Request a visit and follow its status.' : 'Book, approve and track appointments.'}>
        <div className="view-toggle" role="group" aria-label="View">
          <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><List size={16} /> List</button>
          <button className={view === 'calendar' ? 'active' : ''} onClick={() => setView('calendar')}><CalendarDays size={16} /> Calendar</button>
        </div>
        {canBook && <button className="btn" onClick={() => setBooking({ doctor: '' })}><Plus size={17} /> {isPatient ? 'Request appointment' : 'Book appointment'}</button>}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder={isPatient ? 'Search by doctor or reason' : 'Search by patient, doctor or reason'} />
          <select className="select" value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABEL).slice(0, 5).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {!isDoctor && (
            <select className="select" value={list.filters.doctor} onChange={(e) => list.setFilter('doctor', e.target.value)} aria-label="Filter by doctor">
              <option value="">All doctors</option>
              {(doctors || []).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </select>
          )}
          {view === 'list' && (
            <>
              <label className="small muted row" style={{ gap: 6 }}>From
                <input className="input date" type="date" value={list.filters.date_from} onChange={(e) => list.setFilter('date_from', e.target.value)} />
              </label>
              <label className="small muted row" style={{ gap: 6 }}>To
                <input className="input date" type="date" value={list.filters.date_to} onChange={(e) => list.setFilter('date_to', e.target.value)} />
              </label>
            </>
          )}
          {filtered && <button className="btn btn-ghost btn-sm" onClick={() => { list.setSearch(''); ['status', 'doctor', 'date_from', 'date_to'].forEach((k) => list.setFilter(k, '')) }}>Clear filters</button>}
        </div>

        {view === 'list' ? (
          <>
            <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
              onRowClick={(a) => navigate(`/appointments/${a.id}`)}
              empty={<EmptyState icon={CalendarDays} title="No appointments found"
                text={filtered ? 'No appointment matches these filters.' : isDoctor ? 'Appointments booked with you will appear here.' : 'Appointments you book will appear here.'}
                action={canBook && !filtered ? <button className="btn" onClick={() => setBooking({ doctor: '' })}><Plus size={16} /> {isPatient ? 'Request your first appointment' : 'Book an appointment'}</button> : null} />} />
            <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
          </>
        ) : <AppointmentCalendar filters={calendarFilters} onPickDay={pickDay} />}
      </div>

      {booking && (
        <Modal size="lg" title={isPatient ? 'Request an appointment' : 'Book an appointment'} onClose={() => setBooking(null)}>
          <BookingForm presetDoctor={booking.doctor} onCancel={() => setBooking(null)}
            onDone={(a) => {
              toast.success(a.status === 'PENDING' ? 'Request sent. You will be notified when it is confirmed.' : 'Appointment booked and confirmed.')
              setBooking(null); list.reload()
            }} />
        </Modal>
      )}
    </>
  )
}
