import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Droplet, Mail, MapPin, Pencil, Phone } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import { useFetch } from '../hooks/useFetch'
import { Avatar, Badge, DataTable, DetailList, ErrorState, LoadingBlock, PageHeader, StatusBadge, Tabs } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'
import { fmtDate, fmtTime, money } from '../utils/format'
import { CAN, emptyPatient, patientFields } from '../utils/forms'

/** Small tab that loads one related list for this patient. */
function RelatedTable({ loader, columns, emptyText }) {
  const { data, loading, error, reload } = useFetch(loader, [])
  return <DataTable columns={columns} rows={data?.results || []} loading={loading} error={error} onRetry={reload}
    empty={<div className="empty"><p>{emptyText}</p></div>} />
}

export default function PatientDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('overview')
  const [editing, setEditing] = useState(false)
  const { data: p, loading, error, reload } = useFetch(() => api.patients.get(id), [id])

  if (loading && !p) return <LoadingBlock />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const canEdit = CAN.editPatients.includes(user.role) || user.role === 'PATIENT'
  const clinical = CAN.seeClinical.includes(user.role)
  const billing = CAN.seeBilling.includes(user.role)
  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'appointments', label: 'Appointments' },
    ...(clinical ? [{ key: 'records', label: 'Medical history' }, { key: 'prescriptions', label: 'Prescriptions' }] : []),
    ...(billing ? [{ key: 'bills', label: 'Bills' }] : []),
  ]
  const q = { patient: id, page_size: 50 }

  return (
    <>
      <PageHeader title="Patient profile" back={user.role !== 'PATIENT' ? { to: '/patients', label: 'Back to patients' } : { to: '/dashboard', label: 'Back to dashboard' }}>
        {canEdit && <button className="btn btn-outline" onClick={() => setEditing(true)}><Pencil size={16} /> Edit details</button>}
      </PageHeader>

      <div className="card card-pad">
        <div className="profile-head">
          <Avatar name={p.full_name} large />
          <div className="grow">
            <h2>{p.full_name}</h2>
            <div className="muted">{p.patient_id} - {p.age} years - {p.gender_display}</div>
            <div className="row mt-1" style={{ gap: 18 }}>
              <span className="small muted row" style={{ gap: 6 }}><Phone size={15} /> {p.phone}</span>
              {p.email && <span className="small muted row" style={{ gap: 6 }}><Mail size={15} /> {p.email}</span>}
              <span className="small muted row" style={{ gap: 6 }}><MapPin size={15} /> {p.address}</span>
            </div>
          </div>
          {p.blood_group && <Badge tone="danger"><Droplet size={13} /> {p.blood_group}</Badge>}
        </div>
      </div>

      <div className="card mt-2">
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
        {tab === 'overview' && (
          <div className="card-body" style={{ paddingTop: 22 }}>
            <DetailList items={[
              ['Patient ID', p.patient_id],
              ['Date of birth', fmtDate(p.date_of_birth)],
              ['Age', `${p.age} years`],
              ['Gender', p.gender_display],
              ['Blood group', p.blood_group],
              ['Email', p.email],
              ['Phone', p.phone],
              ['Address', p.address],
              ['Emergency contact', p.emergency_contact_name],
              ['Emergency phone', p.emergency_contact_phone],
              ['Registered on', fmtDate(p.registration_date)],
              ['Online account', p.has_account ? 'Yes' : 'No'],
            ]} />
          </div>
        )}
        {tab === 'appointments' && (
          <RelatedTable emptyText="No appointments for this patient yet." loader={() => api.appointments.list(q)}
            columns={[
              { header: 'Date', render: (a) => <Link to={`/appointments/${a.id}`} className="cell-main nowrap">{fmtDate(a.date)}, {fmtTime(a.time)}</Link> },
              { header: 'Doctor', render: (a) => <><div>{a.doctor_name}</div><div className="cell-sub">{a.department_name}</div></> },
              { header: 'Reason', render: (a) => a.reason },
              { header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            ]} />
        )}
        {tab === 'records' && (
          <RelatedTable emptyText="No medical records yet." loader={() => api.records.list(q)}
            columns={[
              { header: 'Date', render: (r) => <span className="nowrap">{fmtDate(r.consultation_date)}</span> },
              { header: 'Doctor', render: (r) => r.doctor_name },
              { header: 'Symptoms', render: (r) => r.symptoms },
              { header: 'Diagnosis', render: (r) => <span className="cell-main">{r.diagnosis}</span> },
              { header: 'Treatment', render: (r) => r.treatment },
            ]} />
        )}
        {tab === 'prescriptions' && (
          <RelatedTable emptyText="No prescriptions yet." loader={() => api.prescriptions.list(q)}
            columns={[
              { header: 'Date', render: (x) => <Link to={`/prescriptions/${x.id}`} className="cell-main nowrap">{fmtDate(x.prescription_date)}</Link> },
              { header: 'Doctor', render: (x) => x.doctor_name },
              { header: 'Medicines', render: (x) => x.items.map((i) => i.medicine_name).join(', ') },
            ]} />
        )}
        {tab === 'bills' && (
          <RelatedTable emptyText="No bills for this patient." loader={() => api.bills.list(q)}
            columns={[
              { header: 'Invoice', render: (b) => <Link to={`/billing/${b.id}`} className="cell-main">{b.bill_number}</Link> },
              { header: 'Date', render: (b) => fmtDate(b.issued_date) },
              { header: 'Total', render: (b) => money(b.total_amount) },
              { header: 'Balance', render: (b) => money(b.balance) },
              { header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
            ]} />
        )}
      </div>

      {editing && (
        <Modal title="Edit patient details" onClose={() => setEditing(false)}>
          <Form fields={patientFields} initial={{ ...emptyPatient, ...p, email: p.email || '' }} submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={async (v) => { await api.patients.patch(p.id, v); toast.success('Details updated.'); setEditing(false); reload() }} />
        </Modal>
      )}
    </>
  )
}
