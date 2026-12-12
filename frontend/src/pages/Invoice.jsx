import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { BadgeCheck, Banknote, Pencil, Printer, RotateCcw } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { useFetch } from '../hooks/useFetch'
import { ErrorState, LoadingBlock, PageHeader } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'
import BillForm from '../components/BillForm'
import { STATUS_LABEL, fmtDate, money } from '../utils/format'

export default function Invoice() {
  const { id } = useParams()
  const { user, hospital } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [modal, setModal] = useState(null)
  const { data: b, loading, error, reload } = useFetch(() => api.bills.get(id), [id])
  if (loading && !b) return <LoadingBlock />
  if (error) return <ErrorState message={error} onRetry={reload} />
  const staff = ['ADMIN', 'RECEPTIONIST'].includes(user.role)

  const run = async (fn, msg) => {
    try { await fn(); toast.success(msg); reload() } catch (e) { toast.error(e.message) }
  }
  const markUnpaid = async () => {
    const ok = await confirm({ title: 'Mark as unpaid?', message: 'All recorded payments on this invoice will be cleared and the full amount becomes due again.', confirmLabel: 'Mark as unpaid', danger: false })
    if (ok) run(() => api.bills.markUnpaid(b.id), 'Invoice marked as unpaid.')
  }

  return (
    <>
      <div className="no-print">
        <PageHeader title={`Invoice ${b.bill_number}`} back={{ to: '/billing', label: user.role === 'PATIENT' ? 'Back to my bills' : 'Back to billing' }}>
          {staff && b.status !== 'PAID' && <button className="btn btn-accent" onClick={() => run(() => api.bills.markPaid(b.id), 'Invoice marked as paid.')}><BadgeCheck size={16} /> Mark as paid</button>}
          {staff && b.status !== 'PAID' && <button className="btn btn-outline" onClick={() => setModal('payment')}><Banknote size={16} /> Record payment</button>}
          {staff && b.amount_paid > 0 && <button className="btn btn-outline" onClick={markUnpaid}><RotateCcw size={16} /> Mark as unpaid</button>}
          {staff && <button className="btn btn-outline" onClick={() => setModal('edit')}><Pencil size={16} /> Edit</button>}
          <button className="btn" onClick={() => window.print()}><Printer size={16} /> Print invoice</button>
        </PageHeader>
      </div>

      <article className="paper">
        <div className="paper-head">
          <div>
            <h2>{hospital?.name || 'MediCare Hospital'}</h2>
            <div className="small muted">{hospital?.address}</div>
            <div className="small muted">{hospital?.phone} - {hospital?.email}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h2>INVOICE</h2>
            <div className="strong">{b.bill_number}</div>
            <div className="small muted">Issued {fmtDate(b.issued_date)}</div>
          </div>
        </div>

        <div className="row between" style={{ alignItems: 'flex-start', marginBottom: 22 }}>
          <div>
            <div className="small muted">Billed to</div>
            <div className="strong">{b.patient_name}</div>
            <div className="small muted">Patient ID {b.patient_code}</div>
            {b.doctor_name && <div className="small muted">Consultant: {b.doctor_name}</div>}
          </div>
          <span className={`stamp ${b.status}`}>{STATUS_LABEL[b.status]}</span>
        </div>

        <table>
          <thead><tr><th>Description</th><th className="right">Qty</th><th className="right">Unit price</th><th className="right">Amount</th></tr></thead>
          <tbody>
            {b.items.map((i) => (
              <tr key={i.id}><td>{i.description}</td><td className="right">{i.quantity}</td><td className="right">{money(i.unit_price)}</td><td className="right strong">{money(i.line_total)}</td></tr>
            ))}
          </tbody>
        </table>

        <div className="totals">
          <div><span>Total</span><span>{money(b.total_amount)}</span></div>
          <div><span>Paid</span><span>{money(b.amount_paid)}</span></div>
          <div className="grand"><span>Balance due</span><span>{money(b.balance)}</span></div>
        </div>
        {b.notes && <p className="small muted" style={{ marginTop: 20 }}>Note: {b.notes}</p>}
        <p className="small faint" style={{ marginTop: 28 }}>Thank you for choosing {hospital?.name || 'our hospital'}. This is a computer generated invoice.</p>
      </article>

      {modal === 'payment' && (
        <Modal size="sm" title="Record a payment" onClose={() => setModal(null)}>
          <p className="muted mb-2">Outstanding balance: <b>{money(b.balance)}</b></p>
          <Form columns={1} submitLabel="Record payment" initial={{ amount: '' }} onCancel={() => setModal(null)}
            fields={[{ name: 'amount', label: 'Amount received', type: 'number', min: 0.01, step: '0.01', required: true,
              validate: (v) => (Number(v) <= 0 ? 'Enter an amount greater than zero.' : Number(v) > Number(b.balance) ? `Cannot be more than the balance (${money(b.balance)}).` : null) }]}
            onSubmit={async (v) => { await api.bills.recordPayment(b.id, v.amount); toast.success('Payment recorded.'); setModal(null); reload() }} />
        </Modal>
      )}
      {modal === 'edit' && (
        <Modal size="lg" title="Edit invoice" onClose={() => setModal(null)}>
          <BillForm bill={b} onCancel={() => setModal(null)} onDone={() => { toast.success('Invoice updated.'); setModal(null); reload() }} />
        </Modal>
      )}
    </>
  )
}
