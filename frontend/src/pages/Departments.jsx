import { useState } from 'react'
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { DataTable, EmptyState, IconAction, PageHeader, Pagination, SearchBar } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'

const fields = [
  { name: 'name', label: 'Department name', required: true, span: 2, placeholder: 'e.g. Orthopedics' },
  { name: 'description', label: 'Description', type: 'textarea', span: 2, help: 'What does this department treat?' },
]

export default function Departments() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [modal, setModal] = useState(null)
  const list = usePagedList(api.departments.list)
  const isAdmin = user.role === 'ADMIN'

  const save = async (values) => {
    if (modal.mode === 'create') { await api.departments.create(values); toast.success('Department added.') }
    else { await api.departments.patch(modal.dept.id, values); toast.success('Department updated.') }
    setModal(null)
    list.reload()
  }

  const remove = async (d) => {
    const ok = await confirm({ title: `Delete ${d.name}?`, message: 'A department can only be deleted when no doctors are assigned to it and it has no appointment history.', confirmLabel: 'Delete department' })
    if (!ok) return
    try { await api.departments.remove(d.id); toast.success('Department deleted.'); list.reload() } catch (e) { toast.error(e.message) }
  }

  const columns = [
    { header: 'Department', render: (d) => <span className="cell-main">{d.name}</span> },
    { header: 'Description', render: (d) => <span className="muted">{d.description || '-'}</span> },
    { header: 'Doctors', render: (d) => d.doctor_count === 0 ? <span className="faint">None assigned</span> : (
      <div><span className="strong">{d.doctor_count}</span> <span className="cell-sub">{d.doctors.map((x) => x.full_name).join(', ')}</span></div>
    ) },
    ...(isAdmin ? [{ header: '', className: 'right', render: (d) => (
      <div className="actions">
        <IconAction icon={Pencil} label="Edit" onClick={() => setModal({ mode: 'edit', dept: d })} />
        <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(d)} />
      </div>
    ) }] : []),
  ]

  return (
    <>
      <PageHeader title="Departments" subtitle="Hospital departments and the doctors assigned to them.">
        {isAdmin && <button className="btn" onClick={() => setModal({ mode: 'create' })}><Plus size={17} /> Add department</button>}
      </PageHeader>
      <div className="card">
        <div className="toolbar"><SearchBar value={list.search} onChange={list.setSearch} placeholder="Search departments" /></div>
        <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
          empty={<EmptyState icon={Building2} title="No departments found" text="Add a department to start assigning doctors." />} />
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>
      {modal && (
        <Modal size="sm" title={modal.mode === 'create' ? 'Add department' : 'Edit department'} onClose={() => setModal(null)}>
          <Form columns={1} fields={fields} initial={modal.mode === 'create' ? { name: '', description: '' } : { name: modal.dept.name, description: modal.dept.description }}
            submitLabel={modal.mode === 'create' ? 'Add department' : 'Save changes'} onSubmit={save} onCancel={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
