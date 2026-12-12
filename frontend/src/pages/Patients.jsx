import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { Avatar, DataTable, EmptyState, IconAction, PageHeader, Pagination, SearchBar } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'
import { BLOOD_GROUPS, GENDERS, fmtDate } from '../utils/format'
import { CAN, emptyPatient, patientFields } from '../utils/forms'

export default function Patients() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [modal, setModal] = useState(params.get('new') ? { mode: 'create' } : null)
  const list = usePagedList(api.patients.list, { gender: '', blood_group: '', registered_from: '', registered_to: '' }, {}, 10, params.get('q') || '')

  const canEdit = CAN.editPatients.includes(user.role)
  const isAdmin = user.role === 'ADMIN'

  const save = async (values) => {
    if (modal.mode === 'create') {
      const p = await api.patients.create(values)
      toast.success(`Patient registered with ID ${p.patient_id}.`)
    } else {
      await api.patients.patch(modal.patient.id, values)
      toast.success('Patient details updated.')
    }
    setModal(null)
    list.reload()
  }

  const remove = async (p) => {
    const ok = await confirm({
      title: `Delete ${p.full_name}?`,
      message: 'This permanently deletes the patient together with their appointments, medical records, prescriptions and bills. This cannot be undone.',
      confirmLabel: 'Delete patient',
    })
    if (!ok) return
    try {
      await api.patients.remove(p.id)
      toast.success('Patient deleted.')
      list.reload()
    } catch (e) { toast.error(e.message) }
  }

  const columns = [
    { header: 'Patient', render: (p) => (
      <div className="row" style={{ flexWrap: 'nowrap', gap: 12 }}>
        <Avatar name={p.full_name} />
        <div><div className="cell-main">{p.full_name}</div><div className="cell-sub">{p.patient_id}</div></div>
      </div>
    ) },
    { header: 'Age / gender', render: (p) => `${p.age} yrs, ${p.gender_display}` },
    { header: 'Phone', render: (p) => <span className="nowrap">{p.phone}</span> },
    { header: 'Blood', render: (p) => p.blood_group || '-' },
    { header: 'Registered', render: (p) => <span className="nowrap">{fmtDate(p.registration_date)}</span> },
    { header: '', className: 'right', render: (p) => (
      <div className="actions">
        <IconAction icon={Eye} label="View profile" to={`/patients/${p.id}`} />
        {canEdit && <IconAction icon={Pencil} label="Edit" onClick={() => setModal({ mode: 'edit', patient: p })} />}
        {isAdmin && <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(p)} />}
      </div>
    ) },
  ]

  return (
    <>
      <PageHeader title={user.role === 'DOCTOR' ? 'My patients' : 'Patients'}
        subtitle={user.role === 'DOCTOR' ? 'Patients you have appointments or records with.' : 'Register, search and manage patient records.'}>
        {canEdit && <button className="btn" onClick={() => setModal({ mode: 'create' })}><Plus size={17} /> Register patient</button>}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by name, ID, phone or email" />
          <select className="select" value={list.filters.gender} onChange={(e) => list.setFilter('gender', e.target.value)} aria-label="Filter by gender">
            <option value="">All genders</option>
            {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
          <select className="select" value={list.filters.blood_group} onChange={(e) => list.setFilter('blood_group', e.target.value)} aria-label="Filter by blood group">
            <option value="">All blood groups</option>
            {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <label className="small muted row" style={{ gap: 6 }}>Registered from
            <input className="input date" type="date" value={list.filters.registered_from} onChange={(e) => list.setFilter('registered_from', e.target.value)} />
          </label>
          <label className="small muted row" style={{ gap: 6 }}>to
            <input className="input date" type="date" value={list.filters.registered_to} onChange={(e) => list.setFilter('registered_to', e.target.value)} />
          </label>
        </div>
        <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
          onRowClick={(p) => navigate(`/patients/${p.id}`)}
          empty={<EmptyState icon={Users} title="No patients found"
            text={list.search || list.filters.gender || list.filters.blood_group ? 'Try a different search or clear the filters.' : 'Registered patients will appear here.'}
            action={canEdit && !list.search ? <button className="btn" onClick={() => setModal({ mode: 'create' })}><Plus size={16} /> Register the first patient</button> : null} />} />
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>

      {modal && (
        <Modal title={modal.mode === 'create' ? 'Register patient' : `Edit ${modal.patient.full_name}`} onClose={() => setModal(null)}>
          <Form fields={patientFields} initial={modal.mode === 'create' ? emptyPatient : { ...emptyPatient, ...modal.patient, email: modal.patient.email || '' }}
            submitLabel={modal.mode === 'create' ? 'Register patient' : 'Save changes'} onSubmit={save} onCancel={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
