import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api, ApiError, listAll } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { Field } from './Form'
import { LoadingBlock } from './ui'
import { todayISO } from '../utils/format'

const blankItem = () => ({ medicine_name: '', dosage: '', frequency: '', duration: '', instructions: '' })

/** Prescription with a repeating list of medicines. `fixed` / `prescription` work like in RecordForm. */
export default function PrescriptionForm({ fixed, prescription, onDone, onCancel }) {
  const { user } = useAuth()
  const isAdmin = user.role === 'ADMIN'
  const needPatients = !fixed && !prescription
  const { data: patients, loading: l1 } = useFetch(() => (needPatients ? listAll(api.patients) : Promise.resolve([])), [])
  const { data: doctors, loading: l2 } = useFetch(() => (isAdmin && needPatients ? listAll(api.doctors) : Promise.resolve([])), [])

  const [form, setForm] = useState(() => ({
    patient: prescription?.patient ?? fixed?.patient ?? '',
    doctor: '',
    prescription_date: prescription?.prescription_date ?? todayISO(),
    notes: prescription?.notes ?? '',
    items: prescription ? prescription.items.map(({ id: _id, ...rest }) => rest) : [blankItem()],
  }))
  const [errors, setErrors] = useState({})
  const [itemErrors, setItemErrors] = useState({})
  const [topError, setTopError] = useState('')
  const [busy, setBusy] = useState(false)

  if (l1 || l2) return <LoadingBlock />

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })) }
  const setItem = (i, k, v) => {
    setForm((f) => ({ ...f, items: f.items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)) }))
    setItemErrors((e) => ({ ...e, [`${i}.${k}`]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    const itemFound = {}
    if (!form.patient) found.patient = 'Select a patient.'
    if (isAdmin && needPatients && !form.doctor) found.doctor = 'Select a doctor.'
    if (!form.prescription_date) found.prescription_date = 'Date is required.'
    else if (form.prescription_date > todayISO()) found.prescription_date = 'The date cannot be in the future.'
    form.items.forEach((it, i) => {
      ;['medicine_name', 'dosage', 'frequency', 'duration'].forEach((k) => { if (!it[k].trim()) itemFound[`${i}.${k}`] = 'Required' })
    })
    setErrors(found); setItemErrors(itemFound); setTopError('')
    if (Object.keys(found).length || Object.keys(itemFound).length) { setTopError('Please complete the highlighted fields.'); return }

    setBusy(true)
    try {
      const body = { patient: Number(form.patient), prescription_date: form.prescription_date, notes: form.notes, items: form.items }
      if (form.doctor) body.doctor = Number(form.doctor)
      if (fixed?.medical_record) body.medical_record = fixed.medical_record
      if (prescription) await api.prescriptions.patch(prescription.id, body)
      else await api.prescriptions.create(body)
      onDone()
    } catch (err) {
      if (err instanceof ApiError) {
        const mapped = {}
        Object.entries(err.errors || {}).forEach(([k, v]) => { mapped[k] = Array.isArray(v) ? v.join(' ') : JSON.stringify(v) })
        setErrors(mapped)
        setTopError(err.message)
      } else setTopError('Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }

  const patientOptions = fixed ? [{ id: fixed.patient, label: fixed.patient_name }]
    : prescription ? [{ id: prescription.patient, label: `${prescription.patient_name} (${prescription.patient_code})` }]
    : (patients || []).map((p) => ({ id: p.id, label: `${p.full_name} (${p.patient_id})` }))

  return (
    <form onSubmit={submit} noValidate>
      {topError && <div className="alert alert-error mb-2" role="alert">{topError}</div>}
      <div className="form-grid">
        <Field label="Patient" name="patient" required error={errors.patient}>
          <select id="patient" className="select" value={form.patient} disabled={!!fixed || !!prescription} onChange={(e) => set('patient', e.target.value)}>
            <option value="">Select a patient...</option>
            {patientOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Prescription date" name="prescription_date" required error={errors.prescription_date}>
          <input id="prescription_date" type="date" className="input" max={todayISO()} value={form.prescription_date} onChange={(e) => set('prescription_date', e.target.value)} />
        </Field>
        {isAdmin && needPatients && (
          <Field label="Doctor" name="doctor" required error={errors.doctor} span={2}>
            <select id="doctor" className="select" value={form.doctor} onChange={(e) => set('doctor', e.target.value)}>
              <option value="">Select a doctor...</option>
              {(doctors || []).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </select>
          </Field>
        )}
      </div>

      <div className="row between mt-2 mb-2"><h3>Medicines</h3>
        <button type="button" className="btn btn-sm btn-outline" onClick={() => setForm((f) => ({ ...f, items: [...f.items, blankItem()] }))}><Plus size={15} /> Add medicine</button>
      </div>
      {errors.items && <div className="alert alert-error mb-2">{errors.items}</div>}
      {form.items.map((it, i) => (
        <div className="repeater-row" key={i}>
          <div className="repeater-grid">
            <Field label="Medicine" name={`m${i}`} required error={itemErrors[`${i}.medicine_name`]}>
              <input id={`m${i}`} className="input" value={it.medicine_name} onChange={(e) => setItem(i, 'medicine_name', e.target.value)} placeholder="e.g. Paracetamol" />
            </Field>
            <Field label="Dosage" name={`d${i}`} required error={itemErrors[`${i}.dosage`]}>
              <input id={`d${i}`} className="input" value={it.dosage} onChange={(e) => setItem(i, 'dosage', e.target.value)} placeholder="500 mg" />
            </Field>
            <Field label="Frequency" name={`f${i}`} required error={itemErrors[`${i}.frequency`]}>
              <input id={`f${i}`} className="input" value={it.frequency} onChange={(e) => setItem(i, 'frequency', e.target.value)} placeholder="Twice daily" />
            </Field>
            <Field label="Duration" name={`u${i}`} required error={itemErrors[`${i}.duration`]}>
              <input id={`u${i}`} className="input" value={it.duration} onChange={(e) => setItem(i, 'duration', e.target.value)} placeholder="5 days" />
            </Field>
          </div>
          <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-end' }}>
            <div className="grow"><Field label="Instructions" name={`i${i}`}>
              <input id={`i${i}`} className="input" value={it.instructions} onChange={(e) => setItem(i, 'instructions', e.target.value)} placeholder="e.g. Take after meals" />
            </Field></div>
            {form.items.length > 1 && <button type="button" className="btn-icon danger" aria-label="Remove medicine" onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }))}><Trash2 size={18} /></button>}
          </div>
        </div>
      ))}

      <div className="mt-2">
        <Field label="Notes for the patient" name="notes">
          <textarea id="notes" className="textarea" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : prescription ? 'Save changes' : 'Save prescription'}</button>
      </div>
    </form>
  )
}
