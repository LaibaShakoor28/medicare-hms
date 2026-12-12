import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Pill, Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { DataTable, EmptyState, IconAction, PageHeader, Pagination, SearchBar } from '../components/ui'
import Modal from '../components/Modal'
import PrescriptionForm from '../components/PrescriptionForm'
import { fmtDate } from '../utils/format'

export default function Prescriptions() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [modal, setModal] = useState(null)
  const list = usePagedList(api.prescriptions.list)
  const isPatient = user.role === 'PATIENT'
  const canWrite = ['ADMIN', 'DOCTOR'].includes(user.role)
  const canEdit = (x) => user.role === 'ADMIN' || (user.role === 'DOCTOR' && x.doctor_name === `Dr. ${user.full_name}`)

  const remove = async (x) => {
    const ok = await confirm({ title: 'Delete this prescription?', message: `The prescription for ${x.patient_name} dated ${fmtDate(x.prescription_date)} will be permanently removed.`, confirmLabel: 'Delete prescription' })
    if (!ok) return
    try { await api.prescriptions.remove(x.id); toast.success('Prescription deleted.'); list.reload() } catch (e) { toast.error(e.message) }
  }

  const columns = [
    { header: 'Date', render: (x) => <span className="nowrap cell-main">{fmtDate(x.prescription_date)}</span> },
    ...(!isPatient ? [{ header: 'Patient', render: (x) => <><Link to={`/patients/${x.patient}`} onClick={(e) => e.stopPropagation()} className="cell-main">{x.patient_name}</Link><div className="cell-sub">{x.patient_code}</div></> }] : []),
    { header: 'Doctor', render: (x) => x.doctor_name },
    { header: 'Medicines', render: (x) => <span style={{ display: 'block', maxWidth: 320 }}>{x.items.map((i) => `${i.medicine_name} ${i.dosage}`).join(', ')}</span> },
    { header: '', className: 'right', render: (x) => (
      <div className="actions">
        <IconAction icon={Eye} label="View and print" to={`/prescriptions/${x.id}`} />
        {canEdit(x) && <IconAction icon={Pencil} label="Edit" onClick={() => setModal({ mode: 'edit', prescription: x })} />}
        {user.role === 'ADMIN' && <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(x)} />}
      </div>
    ) },
  ]

  return (
    <>
      <PageHeader title="Prescriptions" subtitle={isPatient ? 'Medicines prescribed to you.' : 'Write, review and print prescriptions.'}>
        {canWrite && <button className="btn" onClick={() => setModal({ mode: 'create' })}><Plus size={17} /> New prescription</button>}
      </PageHeader>
      <div className="card">
        <div className="toolbar"><SearchBar value={list.search} onChange={list.setSearch} placeholder={isPatient ? 'Search by medicine name' : 'Search by patient or medicine'} /></div>
        <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
          onRowClick={(x) => navigate(`/prescriptions/${x.id}`)}
          empty={<EmptyState icon={Pill} title="No prescriptions yet" text={isPatient ? 'Prescriptions from your doctors will appear here.' : 'Create the first prescription after a consultation.'} />} />
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>

      {modal && (
        <Modal size="lg" title={modal.mode === 'create' ? 'New prescription' : 'Edit prescription'} onClose={() => setModal(null)}>
          <PrescriptionForm prescription={modal.prescription} onCancel={() => setModal(null)}
            onDone={() => { toast.success(modal.mode === 'create' ? 'Prescription saved.' : 'Prescription updated.'); setModal(null); list.reload() }} />
        </Modal>
      )}
    </>
  )
}
