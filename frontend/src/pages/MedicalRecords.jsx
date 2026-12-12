import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { DataTable, DetailList, EmptyState, IconAction, PageHeader, Pagination, SearchBar } from '../components/ui'
import Modal from '../components/Modal'
import RecordForm from '../components/RecordForm'
import { fmtDate } from '../utils/format'

export default function MedicalRecords() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [modal, setModal] = useState(null)
  const list = usePagedList(api.records.list)
  const isPatient = user.role === 'PATIENT'
  const canWrite = ['ADMIN', 'DOCTOR'].includes(user.role)

  const remove = async (r) => {
    const ok = await confirm({ title: 'Delete this medical record?', message: `The record of ${r.patient_name} from ${fmtDate(r.consultation_date)} will be permanently removed.`, confirmLabel: 'Delete record' })
    if (!ok) return
    try { await api.records.remove(r.id); toast.success('Record deleted.'); list.reload() } catch (e) { toast.error(e.message) }
  }
  // doctors may edit only the records they wrote; admin may edit all
  const canEdit = (r) => user.role === 'ADMIN' || (user.role === 'DOCTOR' && r.doctor_name === `Dr. ${user.full_name}`)

  const columns = [
    { header: 'Date', render: (r) => <span className="nowrap cell-main">{fmtDate(r.consultation_date)}</span> },
    ...(!isPatient ? [{ header: 'Patient', render: (r) => <><Link to={`/patients/${r.patient}`} className="cell-main">{r.patient_name}</Link><div className="cell-sub">{r.patient_code}</div></> }] : []),
    { header: 'Doctor', render: (r) => <><div>{r.doctor_name}</div><div className="cell-sub">{r.department_name}</div></> },
    { header: 'Diagnosis', render: (r) => <span style={{ display: 'block', maxWidth: 280 }}>{r.diagnosis}</span> },
    { header: '', className: 'right', render: (r) => (
      <div className="actions">
        <IconAction icon={Eye} label="View record" onClick={() => setModal({ mode: 'view', record: r })} />
        {canEdit(r) && <IconAction icon={Pencil} label="Edit" onClick={() => setModal({ mode: 'edit', record: r })} />}
        {user.role === 'ADMIN' && <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(r)} />}
      </div>
    ) },
  ]

  return (
    <>
      <PageHeader title="Medical records" subtitle={isPatient ? 'Your consultation history.' : 'Symptoms, diagnosis and treatment from consultations.'}>
        {canWrite && <button className="btn" onClick={() => setModal({ mode: 'create' })}><Plus size={17} /> New record</button>}
      </PageHeader>
      <div className="card">
        <div className="toolbar"><SearchBar value={list.search} onChange={list.setSearch} placeholder={isPatient ? 'Search diagnosis or symptoms' : 'Search by patient, diagnosis or symptoms'} /></div>
        <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
          onRowClick={(r) => setModal({ mode: 'view', record: r })}
          empty={<EmptyState icon={FileText} title="No medical records" text={isPatient ? 'Records written by your doctors will appear here.' : 'Create a record after a consultation.'} />} />
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>

      {modal?.mode === 'view' && (
        <Modal title="Medical record" onClose={() => setModal(null)}>
          <DetailList items={[
            ['Patient', `${modal.record.patient_name} (${modal.record.patient_code})`],
            ['Doctor', modal.record.doctor_name],
            ['Consultation date', fmtDate(modal.record.consultation_date)],
            ['Department', modal.record.department_name],
          ]} />
          <div className="stack mt-3">
            {[['Symptoms', modal.record.symptoms], ['Diagnosis', modal.record.diagnosis], ['Treatment', modal.record.treatment], ['Notes', modal.record.notes]].map(([label, text]) => (
              <div key={label}><div className="small muted">{label}</div><div style={{ whiteSpace: 'pre-wrap' }}>{text || '-'}</div></div>
            ))}
          </div>
        </Modal>
      )}
      {(modal?.mode === 'create' || modal?.mode === 'edit') && (
        <Modal size="lg" title={modal.mode === 'create' ? 'New medical record' : 'Edit medical record'} onClose={() => setModal(null)}>
          <RecordForm record={modal.record} onCancel={() => setModal(null)}
            onDone={() => { toast.success(modal.mode === 'create' ? 'Medical record saved.' : 'Record updated.'); setModal(null); list.reload() }} />
        </Modal>
      )}
    </>
  )
}
