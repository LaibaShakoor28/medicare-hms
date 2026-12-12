import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, Eye, Plus, Receipt, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { DataTable, EmptyState, IconAction, PageHeader, Pagination, SearchBar, StatusBadge } from '../components/ui'
import Modal from '../components/Modal'
import BillForm from '../components/BillForm'
import { fmtDate, money } from '../utils/format'

export default function Billing() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const list = usePagedList(api.bills.list, { status: '' })
  const isPatient = user.role === 'PATIENT'
  const isAdmin = user.role === 'ADMIN'

  const markPaid = async (b) => {
    try { await api.bills.markPaid(b.id); toast.success(`${b.bill_number} marked as paid.`); list.reload() } catch (e) { toast.error(e.message) }
  }
  const remove = async (b) => {
    const ok = await confirm({ title: `Delete invoice ${b.bill_number}?`, message: 'The invoice and its payment history will be permanently removed.', confirmLabel: 'Delete invoice' })
    if (!ok) return
    try { await api.bills.remove(b.id); toast.success('Invoice deleted.'); list.reload() } catch (e) { toast.error(e.message) }
  }

  const columns = [
    { header: 'Invoice', render: (b) => <><Link to={`/billing/${b.id}`} onClick={(e) => e.stopPropagation()} className="cell-main">{b.bill_number}</Link><div className="cell-sub">{fmtDate(b.issued_date)}</div></> },
    ...(!isPatient ? [{ header: 'Patient', render: (b) => <><div>{b.patient_name}</div><div className="cell-sub">{b.patient_code}</div></> }] : []),
    { header: 'Total', className: 'right', render: (b) => <span className="strong nowrap">{money(b.total_amount)}</span> },
    { header: 'Paid', className: 'right', render: (b) => <span className="nowrap">{money(b.amount_paid)}</span> },
    { header: 'Balance', className: 'right', render: (b) => <span className="nowrap">{money(b.balance)}</span> },
    { header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    { header: '', className: 'right', render: (b) => (
      <div className="actions">
        {!isPatient && b.status !== 'PAID' && <IconAction icon={BadgeCheck} label="Mark as paid" onClick={() => markPaid(b)} />}
        <IconAction icon={Eye} label="View invoice" to={`/billing/${b.id}`} />
        {isAdmin && <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(b)} />}
      </div>
    ) },
  ]

  return (
    <>
      <PageHeader title={isPatient ? 'My bills' : 'Billing'} subtitle={isPatient ? 'Invoices issued to you and what is still due.' : 'Invoices, payments and outstanding balances.'}>
        {!isPatient && <button className="btn" onClick={() => setCreating(true)}><Plus size={17} /> Create invoice</button>}
      </PageHeader>
      <div className="card">
        <div className="toolbar">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder={isPatient ? 'Search by invoice number' : 'Search by invoice number or patient'} />
          <select className="select" value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label="Filter by payment status">
            <option value="">All payment statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIAL">Partially paid</option>
            <option value="PAID">Paid</option>
          </select>
        </div>
        <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
          onRowClick={(b) => navigate(`/billing/${b.id}`)}
          empty={<EmptyState icon={Receipt} title="No invoices found" text={isPatient ? 'Your invoices will appear here.' : 'Create an invoice after a consultation or service.'} />} />
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>

      {creating && (
        <Modal size="lg" title="Create invoice" onClose={() => setCreating(false)}>
          <BillForm onCancel={() => setCreating(false)} onDone={() => { toast.success('Invoice created.'); setCreating(false); list.reload() }} />
        </Modal>
      )}
    </>
  )
}
