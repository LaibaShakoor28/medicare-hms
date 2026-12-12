import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api, ApiError, listAll } from '../services/api'
import { useFetch } from '../hooks/useFetch'
import { Field } from './Form'
import { LoadingBlock } from './ui'
import { money } from '../utils/format'

const blank = () => ({ description: '', quantity: 1, unit_price: '' })
const lineTotal = (it) => (Number(it.quantity) || 0) * (Number(it.unit_price) || 0)

/**
 * Invoice form: patient + a list of charges. The total is calculated live,
 * and calculated again by the server when the bill is saved.
 *   fixed : { patient, patient_name, appointment, fee, doctor_name }  (from an appointment)
 *   bill  : existing bill when editing
 */
export default function BillForm({ fixed, bill, onDone, onCancel }) {
  const needPatients = !fixed && !bill
  const { data: patients, loading } = useFetch(() => (needPatients ? listAll(api.patients) : Promise.resolve([])), [])

  const [form, setForm] = useState(() => ({
    patient: bill?.patient ?? fixed?.patient ?? '',
    notes: bill?.notes ?? '',
    items: bill ? bill.items.map((i) => ({ description: i.description, quantity: i.quantity, unit_price: i.unit_price }))
      : fixed ? [{ description: `Consultation fee${fixed.doctor_name ? ` - ${fixed.doctor_name}` : ''}`, quantity: 1, unit_price: fixed.fee }]
      : [{ description: 'Consultation fee', quantity: 1, unit_price: '' }],
  }))
  const [errors, setErrors] = useState({})
  const [itemErrors, setItemErrors] = useState({})
  const [topError, setTopError] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading) return <LoadingBlock />

  const total = form.items.reduce((s, it) => s + lineTotal(it), 0)
  const setItem = (i, k, v) => {
    setForm((f) => ({ ...f, items: f.items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)) }))
    setItemErrors((e) => ({ ...e, [`${i}.${k}`]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    const itemFound = {}
    if (!form.patient) found.patient = 'Select a patient.'
    form.items.forEach((it, i) => {
      if (!it.description.trim()) itemFound[`${i}.description`] = 'Required'
      if (!Number.isInteger(Number(it.quantity)) || Number(it.quantity) < 1) itemFound[`${i}.quantity`] = 'At least 1'
      if (it.unit_price === '' || Number.isNaN(Number(it.unit_price))) itemFound[`${i}.unit_price`] = 'Enter amount'
      else if (Number(it.unit_price) < 0) itemFound[`${i}.unit_price`] = 'Cannot be negative'
    })
    setErrors(found); setItemErrors(itemFound); setTopError('')
    if (Object.keys(found).length || Object.keys(itemFound).length) { setTopError('Please correct the highlighted fields.'); return }

    setBusy(true)
    try {
      const body = {
        patient: Number(form.patient), notes: form.notes,
        items: form.items.map((it) => ({ description: it.description.trim(), quantity: Number(it.quantity), unit_price: Number(it.unit_price).toFixed(2) })),
      }
      if (fixed?.appointment) body.appointment = fixed.appointment
      if (bill) await api.bills.patch(bill.id, body)
      else await api.bills.create(body)
      onDone()
    } catch (err) {
      if (err instanceof ApiError) {
        const mapped = {}
        Object.entries(err.errors || {}).forEach(([k, v]) => { mapped[k] = Array.isArray(v) ? v.join(' ') : JSON.stringify(v) })
        setErrors(mapped)
        setTopError(mapped.items || mapped.appointment || err.message)
      } else setTopError('Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }

  const patientOptions = fixed ? [{ id: fixed.patient, label: fixed.patient_name }]
    : bill ? [{ id: bill.patient, label: `${bill.patient_name} (${bill.patient_code})` }]
    : (patients || []).map((p) => ({ id: p.id, label: `${p.full_name} (${p.patient_id})` }))

  return (
    <form onSubmit={submit} noValidate>
      {topError && <div className="alert alert-error mb-2" role="alert">{topError}</div>}
      <Field label="Patient" name="patient" required error={errors.patient}>
        <select id="patient" className="select" value={form.patient} disabled={!!fixed || !!bill}
          onChange={(e) => { setForm((f) => ({ ...f, patient: e.target.value })); setErrors({}) }}>
          <option value="">Select a patient...</option>
          {patientOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </Field>

      <div className="row between mt-2 mb-2"><h3>Charges</h3>
        <button type="button" className="btn btn-sm btn-outline" onClick={() => setForm((f) => ({ ...f, items: [...f.items, blank()] }))}><Plus size={15} /> Add charge</button>
      </div>
      {form.items.map((it, i) => (
        <div className="repeater-row" key={i}>
          <div className="repeater-grid bill">
            <Field label="Description" name={`d${i}`} required error={itemErrors[`${i}.description`]}>
              <input id={`d${i}`} className="input" value={it.description} onChange={(e) => setItem(i, 'description', e.target.value)} placeholder="e.g. Blood test" />
            </Field>
            <Field label="Qty" name={`q${i}`} required error={itemErrors[`${i}.quantity`]}>
              <input id={`q${i}`} className="input" type="number" min="1" step="1" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} />
            </Field>
            <Field label="Unit price" name={`p${i}`} required error={itemErrors[`${i}.unit_price`]}>
              <input id={`p${i}`} className="input" type="number" min="0" step="0.01" value={it.unit_price} onChange={(e) => setItem(i, 'unit_price', e.target.value)} />
            </Field>
            <div className="field"><label>Amount</label><div className="strong" style={{ height: 42, display: 'flex', alignItems: 'center' }}>{money(lineTotal(it))}</div></div>
            {form.items.length > 1
              ? <button type="button" className="btn-icon danger" aria-label="Remove charge" onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }))}><Trash2 size={18} /></button>
              : <span />}
          </div>
        </div>
      ))}

      <div className="total-box"><span>Total amount</span><b>{money(total)}</b></div>
      <div className="mt-2">
        <Field label="Notes" name="notes"><input id="notes" className="input" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional" /></Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : bill ? 'Save changes' : 'Create invoice'}</button>
      </div>
    </form>
  )
}
