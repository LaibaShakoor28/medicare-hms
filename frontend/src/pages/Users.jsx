import { useState } from 'react'
import { Pencil, Plus, Trash2, UserCog } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { Avatar, Badge, DataTable, EmptyState, IconAction, PageHeader, Pagination, SearchBar } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'
import { ROLE_LABEL, fmtDate } from '../utils/format'

export default function Users() {
  const { user: me } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [modal, setModal] = useState(null)
  const list = usePagedList(api.users.list, { role: '', is_active: '' })

  const remove = async (u) => {
    const ok = await confirm({ title: `Delete ${u.full_name}?`, message: 'This account will be permanently removed.', confirmLabel: 'Delete user' })
    if (!ok) return
    try { await api.users.remove(u.id); toast.success('User deleted.'); list.reload() } catch (e) { toast.error(e.message) }
  }

  const fields = (isNew) => [
    { name: 'first_name', label: 'First name', required: true },
    { name: 'last_name', label: 'Last name', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'phone', label: 'Phone', type: 'tel' },
    ...(isNew ? [{ name: 'role', label: 'Role', type: 'select', required: true, options: [{ value: 'RECEPTIONIST', label: 'Receptionist' }, { value: 'ADMIN', label: 'Administrator' }],
      help: 'Doctors are added on the Doctors page; patients register themselves or are added by reception.' }] : []),
    { name: 'password', label: isNew ? 'Password' : 'Reset password', type: 'password', required: isNew, checkStrength: true, help: isNew ? 'At least 8 characters with letters and numbers.' : 'Leave empty to keep the current password.', autoComplete: 'new-password' },
    { name: 'is_active', label: 'Active', type: 'checkbox', checkboxLabel: 'Account is active (can log in)', span: 2 },
  ]

  const columns = [
    { header: 'User', render: (u) => (
      <div className="row" style={{ flexWrap: 'nowrap', gap: 12 }}><Avatar name={u.full_name} />
        <div><div className="cell-main">{u.full_name}{u.id === me.id && <span className="faint small"> (you)</span>}</div><div className="cell-sub">{u.email}</div></div></div>
    ) },
    { header: 'Role', render: (u) => <Badge tone={u.role === 'ADMIN' ? 'info' : u.role === 'DOCTOR' ? 'teal' : 'neutral'}>{ROLE_LABEL[u.role]}</Badge> },
    { header: 'Phone', render: (u) => u.phone || '-' },
    { header: 'Status', render: (u) => <Badge tone={u.is_active ? 'ok' : 'danger'}>{u.is_active ? 'Active' : 'Deactivated'}</Badge> },
    { header: 'Created', render: (u) => <span className="nowrap">{fmtDate(u.created_at)}</span> },
    { header: '', className: 'right', render: (u) => (
      <div className="actions">
        <IconAction icon={Pencil} label="Edit" onClick={() => setModal({ mode: 'edit', user: u })} />
        {['ADMIN', 'RECEPTIONIST'].includes(u.role) && u.id !== me.id && <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(u)} />}
      </div>
    ) },
  ]

  return (
    <>
      <PageHeader title="Users" subtitle="Everyone who can log in to MediCare HMS.">
        <button className="btn" onClick={() => setModal({ mode: 'create' })}><Plus size={17} /> Add user</button>
      </PageHeader>
      <div className="card">
        <div className="toolbar">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by name or email" />
          <select className="select" value={list.filters.role} onChange={(e) => list.setFilter('role', e.target.value)} aria-label="Filter by role">
            <option value="">All roles</option>
            {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="select" value={list.filters.is_active} onChange={(e) => list.setFilter('is_active', e.target.value)} aria-label="Filter by status">
            <option value="">Any status</option><option value="true">Active</option><option value="false">Deactivated</option>
          </select>
        </div>
        <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
          empty={<EmptyState icon={UserCog} title="No users found" text="Try a different search or filter." />} />
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>
      {modal && (
        <Modal title={modal.mode === 'create' ? 'Add user' : `Edit ${modal.user.full_name}`} onClose={() => setModal(null)}>
          <Form fields={fields(modal.mode === 'create')} submitLabel={modal.mode === 'create' ? 'Create user' : 'Save changes'} onCancel={() => setModal(null)}
            initial={modal.mode === 'create' ? { first_name: '', last_name: '', email: '', phone: '', role: 'RECEPTIONIST', password: '', is_active: true }
              : { first_name: modal.user.first_name, last_name: modal.user.last_name, email: modal.user.email, phone: modal.user.phone, password: '', is_active: modal.user.is_active }}
            onSubmit={async (v) => {
              const body = { ...v }
              if (!body.password) delete body.password
              if (modal.mode === 'create') { await api.users.create(body); toast.success('User created.') }
              else { body.role = modal.user.role; await api.users.patch(modal.user.id, body); toast.success('User updated.') }
              setModal(null); list.reload()
            }} />
        </Modal>
      )}
    </>
  )
}
