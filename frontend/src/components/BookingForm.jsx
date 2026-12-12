import { useEffect, useMemo, useState } from 'react'
import { api, ApiError, listAll } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { Field } from './Form'
import { Spinner } from './ui'
import { money, todayISO } from '../utils/format'

/**
 * Book-an-appointment form.
 *  Step 1  choose (patient,) department, doctor
 *  Step 2  choose a date -> the server returns the free / taken time slots
 *  Step 3  click a free slot, describe the reason, submit
 * The backend checks everything again (working days, past dates, double booking).
 */
export default function BookingForm({ presetDoctor, onDone, onCancel }) {
  const { user } = useAuth()
  const isPatient = user.role === 'PATIENT'
  const { data: patients } = useFetch(() => (isPatient ? Promise.resolve([]) : listAll(api.patients)), [])
  const { data: departments } = useFetch(() => listAll(api.departments), [])
  const { data: doctors } = useFetch(() => listAll(api.doctors, { is_available: true }), [])

  const [form, setForm] = useState({ patient: '', department: '', doctor: presetDoctor || '', date: '', time: '', reason: '' })
  const [errors, setErrors] = useState({})
  const [topError, setTopError] = useState('')
  const [busy, setBusy] = useState(false)
  const [slots, setSlots] = useState(null) // null = nothing loaded yet
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotMessage, setSlotMessage] = useState('')

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })) }

  const visibleDoctors = useMemo(
    () => (doctors || []).filter((d) => !form.department || String(d.department) === String(form.department)),
    [doctors, form.department],
  )
  const doctor = (doctors || []).find((d) => String(d.id) === String(form.doctor))

  // If a doctor was preselected from the directory, also select their department.
  useEffect(() => {
    if (doctor && !form.department) setForm((f) => ({ ...f, department: String(doctor.department) }))
  }, [doctor]) // eslint-disable-line react-hooks/exhaustive-deps

  // Load the time slots whenever doctor or date changes.
  useEffect(() => {
    setSlots(null); setSlotMessage('')
    setForm((f) => ({ ...f, time: '' }))
    if (!form.doctor || !form.date) return
    let cancelled = false
    setSlotsLoading(true)
    api.appointments.slots(form.doctor, form.date)
      .then((d) => { if (!cancelled) { setSlots(d.slots); setSlotMessage(d.detail || '') } })
      .catch((e) => { if (!cancelled) setSlotMessage(e.message) })
      .finally(() => { if (!cancelled) setSlotsLoading(false) })
    return () => { cancelled = true }
  }, [form.doctor, form.date])

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (!isPatient && !form.patient) found.patient = 'Select a patient.'
    if (!form.doctor) found.doctor = 'Select a doctor.'
    if (!form.date) found.date = 'Choose a date.'
    else if (form.date < todayISO()) found.date = 'The date cannot be in the past.'
    if (!form.time && form.date && form.doctor) found.time = 'Pick one of the free time slots.'
    if (form.reason.trim().length < 3) found.reason = 'Please describe the reason for the visit.'
    setErrors(found)
    setTopError('')
    if (Object.keys(found).length) { setTopError('Please correct the highlighted fields.'); return }

    setBusy(true)
    try {
      const body = { doctor: Number(form.doctor), department: doctor ? doctor.department : undefined, date: form.date, time: form.time, reason: form.reason }
      if (!isPatient) body.patient = Number(form.patient)
      const appt = await api.appointments.create(body)
      onDone(appt)
    } catch (err) {
      if (err instanceof ApiError) {
        const mapped = {}
        Object.entries(err.errors || {}).forEach(([k, v]) => { mapped[k] = Array.isArray(v) ? v.join(' ') : String(v) })
        setErrors(mapped)
        setTopError(err.message)
        // the chosen slot may have just been taken: reload the slots
        if (mapped.time && form.doctor && form.date) {
          api.appointments.slots(form.doctor, form.date).then((d) => { setSlots(d.slots); setForm((f) => ({ ...f, time: '' })) }).catch(() => {})
        }
      } else setTopError('Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} noValidate>
      {topError && <div className="alert alert-error mb-2" role="alert">{topError}</div>}
      <div className="form-grid">
        {!isPatient && (
          <Field label="Patient" name="patient" required error={errors.patient} span={2}>
            <select id="patient" className="select" value={form.patient} onChange={(e) => set('patient', e.target.value)}>
              <option value="">Select a patient...</option>
              {(patients || []).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_id})</option>)}
            </select>
          </Field>
        )}
        <Field label="Department" name="department" help="Optional: narrows the list of doctors.">
          <select id="department" className="select" value={form.department} onChange={(e) => { set('department', e.target.value); set('doctor', '') }}>
            <option value="">All departments</option>
            {(departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Doctor" name="doctor" required error={errors.doctor}>
          <select id="doctor" className="select" value={form.doctor} onChange={(e) => set('doctor', e.target.value)}>
            <option value="">Select a doctor...</option>
            {visibleDoctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} - {d.specialization}</option>)}
          </select>
        </Field>
        {doctor && (
          <div className="alert alert-info span-2" style={{ gridColumn: 'span 2' }}>
            <span>{doctor.full_name} works {doctor.available_days_list.join(', ')} from {doctor.available_from.slice(0, 5)} to {doctor.available_to.slice(0, 5)}. Consultation fee: <b>{money(doctor.consultation_fee)}</b>.</span>
          </div>
        )}
        <Field label="Date" name="date" required error={errors.date} span={2}>
          <input id="date" type="date" className="input" min={todayISO()} value={form.date} onChange={(e) => set('date', e.target.value)} />
        </Field>

        <div className="span-2" style={{ gridColumn: 'span 2' }}>
          <Field label="Time slot" name="time" required error={errors.time}>
            {!form.doctor || !form.date ? <span className="field-help">Choose a doctor and a date to see the free slots.</span>
              : slotsLoading ? <div className="row"><Spinner /> <span className="muted">Checking availability...</span></div>
              : slots && slots.length > 0 ? (
                <div className="slot-grid" role="radiogroup" aria-label="Time slots">
                  {slots.map((s) => (
                    <button type="button" key={s.time} disabled={!s.available} role="radio" aria-checked={form.time === s.time}
                      className={`slot ${form.time === s.time ? 'selected' : ''}`} onClick={() => set('time', s.time)}>{s.time}</button>
                  ))}
                </div>
              ) : <div className="alert alert-warn">{slotMessage || 'No slots are available on this day. Try another date.'}</div>}
          </Field>
          {slots && slots.length > 0 && slots.every((s) => !s.available) && <div className="alert alert-warn mt-1">All slots are taken on this day. Try another date.</div>}
        </div>

        <Field label="Reason for visit" name="reason" required error={errors.reason} span={2}>
          <textarea id="reason" className="textarea" rows={3} value={form.reason} onChange={(e) => set('reason', e.target.value)} placeholder="Describe the symptoms or purpose of the visit" />
        </Field>
      </div>
      {isPatient && <p className="small muted mt-2">Your request will be sent as pending until the clinic approves it.</p>}
      <div className="form-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Booking...' : isPatient ? 'Request appointment' : 'Book appointment'}</button>
      </div>
    </form>
  )
}
