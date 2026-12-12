import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Clock, Pencil, Plus, Stethoscope, Trash2 } from 'lucide-react'
import { api, listAll } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { useFetch } from '../hooks/useFetch'
import { usePagedList } from '../hooks/usePagedList'
import { Avatar, Badge, EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination, SearchBar } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'
import { money } from '../utils/format'
import { doctorFields, doctorToForm, emptyDoctor } from '../utils/doctorForm'

export default function Doctors() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [modal, setModal] = useState(null)
  const list = usePagedList(api.doctors.list, { department: '', is_available: '' }, {}, 9)
  const { data: departments } = useFetch(() => listAll(api.departments), [])
  const isAdmin = user.role === 'ADMIN'
  const canBook = ['ADMIN', 'RECEPTIONIST', 'PATIENT'].includes(user.role)

  const save = async (values) => {
    const body = { ...values }
    if (!body.password) delete body.password // empty = keep old password when editing
    if (modal.mode === 'create') {
      await api.doctors.create(body)
      toast.success('Doctor added. They can now log in with the email and password you set.')
    } else {
      await api.doctors.patch(modal.doctor.id, body)
      toast.success('Doctor profile updated.')
    }
    setModal(null)
    list.reload()
  }

  const remove = async (d) => {
    const ok = await confirm({ title: `Delete ${d.full_name}?`, message: 'The doctor and their login account will be removed. Doctors with appointments or records cannot be deleted.', confirmLabel: 'Delete doctor' })
    if (!ok) return
    try { await api.doctors.remove(d.id); toast.success('Doctor deleted.'); list.reload() } catch (e) { toast.error(e.message) }
  }

  return (
    <>
      <PageHeader title="Doctors" subtitle="Browse specialists, their working days and consultation fees.">
        {isAdmin && <button className="btn" onClick={() => setModal({ mode: 'create' })} disabled={!departments?.length}><Plus size={17} /> Add doctor</button>}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by name, specialization or department" />
          <select className="select" value={list.filters.department} onChange={(e) => list.setFilter('department', e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {(departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select className="select" value={list.filters.is_available} onChange={(e) => list.setFilter('is_available', e.target.value)} aria-label="Filter by availability">
            <option value="">Any availability</option>
            <option value="true">Accepting appointments</option>
            <option value="false">Not available</option>
          </select>
        </div>

        {list.loading && list.rows.length === 0 ? <LoadingBlock /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> :
          list.rows.length === 0 ? <EmptyState icon={Stethoscope} title="No doctors found" text="Try a different search or filter." /> : (
            <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
              {list.rows.map((d) => (
                <article key={d.id} className="card card-pad" style={{ boxShadow: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="row" style={{ flexWrap: 'nowrap', gap: 12 }}>
                    <Avatar name={`${d.first_name} ${d.last_name}`} />
                    <div className="grow">
                      <Link to={`/doctors/${d.id}`} className="cell-main">{d.full_name}</Link>
                      <div className="cell-sub">{d.specialization}</div>
                    </div>
                    <Badge tone={d.is_available ? 'ok' : 'neutral'}>{d.is_available ? 'Available' : 'Unavailable'}</Badge>
                  </div>
                  <div className="small muted">
                    <div>{d.department_name}</div>
                    <div className="row" style={{ gap: 6, marginTop: 4 }}><Clock size={14} /> {d.available_days_list.join(', ')} - {d.available_from.slice(0, 5)} to {d.available_to.slice(0, 5)}</div>
                  </div>
                  <div className="row between" style={{ marginTop: 'auto' }}>
                    <span className="strong">{money(d.consultation_fee)}</span>
                    <div className="row" style={{ gap: 4 }}>
                      {canBook && d.is_available && <Link to={`/appointments?new=1&doctor=${d.id}`} className="btn btn-sm btn-accent"><CalendarPlus size={15} /> Book</Link>}
                      {isAdmin && <button className="btn-icon" aria-label="Edit doctor" onClick={() => setModal({ mode: 'edit', doctor: d })}><Pencil size={17} /></button>}
                      {isAdmin && <button className="btn-icon danger" aria-label="Delete doctor" onClick={() => remove(d)}><Trash2 size={17} /></button>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>

      {modal && (
        <Modal size="lg" title={modal.mode === 'create' ? 'Add doctor' : `Edit ${modal.doctor.full_name}`} onClose={() => setModal(null)}>
          <Form fields={doctorFields(departments || [], modal.mode === 'create')} initial={modal.mode === 'create' ? emptyDoctor : doctorToForm(modal.doctor)}
            submitLabel={modal.mode === 'create' ? 'Add doctor' : 'Save changes'} onSubmit={save} onCancel={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
