import { api, listAll } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import Form from './Form'
import { LoadingBlock } from './ui'
import { todayISO } from '../utils/format'
import { validators } from '../utils/validators'

/**
 * Create / edit a medical record.
 *  fixed  : { patient, patient_name, doctor, appointment, date }  -> opened from an appointment
 *  record : existing record when editing
 */
export default function RecordForm({ fixed, record, onDone, onCancel }) {
  const { user } = useAuth()
  const isAdmin = user.role === 'ADMIN'
  const needPatients = !fixed && !record
  const { data: patients, loading: l1 } = useFetch(() => (needPatients ? listAll(api.patients) : Promise.resolve([])), [])
  const { data: doctors, loading: l2 } = useFetch(() => (isAdmin && needPatients ? listAll(api.doctors) : Promise.resolve([])), [])
  if (l1 || l2) return <LoadingBlock />

  const patientOptions = fixed
    ? [{ value: fixed.patient, label: fixed.patient_name }]
    : record ? [{ value: record.patient, label: `${record.patient_name} (${record.patient_code})` }]
    : (patients || []).map((p) => ({ value: p.id, label: `${p.full_name} (${p.patient_id})` }))

  const fields = [
    { name: 'patient', label: 'Patient', type: 'select', required: true, options: patientOptions, disabled: !!fixed || !!record,
      help: !fixed && !record && !isAdmin ? 'Only patients you have an appointment with are listed.' : undefined },
    ...(isAdmin && needPatients ? [{ name: 'doctor', label: 'Doctor', type: 'select', required: true, options: (doctors || []).map((d) => ({ value: d.id, label: d.full_name })) }] : []),
    { name: 'consultation_date', label: 'Consultation date', type: 'date', required: true, max: todayISO(), validate: validators.pastDate },
    { name: 'symptoms', label: 'Symptoms', type: 'textarea', required: true, span: 2 },
    { name: 'diagnosis', label: 'Diagnosis', type: 'textarea', required: true, span: 2 },
    { name: 'treatment', label: 'Treatment', type: 'textarea', required: true, span: 2 },
    { name: 'notes', label: 'Notes', type: 'textarea', span: 2, help: 'Optional follow-up advice or remarks.' },
  ]

  const initial = record
    ? { patient: record.patient, consultation_date: record.consultation_date, symptoms: record.symptoms, diagnosis: record.diagnosis, treatment: record.treatment, notes: record.notes }
    : { patient: fixed?.patient ?? '', doctor: '', consultation_date: fixed?.date && fixed.date <= todayISO() ? fixed.date : todayISO(), symptoms: '', diagnosis: '', treatment: '', notes: '' }

  const submit = async (v) => {
    const body = { ...v, patient: Number(v.patient) }
    if (v.doctor) body.doctor = Number(v.doctor); else delete body.doctor
    if (fixed?.appointment) body.appointment = fixed.appointment
    if (record) await api.records.patch(record.id, body)
    else await api.records.create(body)
    onDone()
  }

  return <Form fields={fields} initial={initial} submitLabel={record ? 'Save changes' : 'Save record'} onSubmit={submit} onCancel={onCancel} />
}
