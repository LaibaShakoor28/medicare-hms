import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import { useFetch } from '../hooks/useFetch'
import { Avatar, Badge, DetailList, PageHeader } from '../components/ui'
import Modal from '../components/Modal'
import Form from '../components/Form'
import { ROLE_LABEL, fmtDate, money } from '../utils/format'
import { doctorToForm } from '../utils/doctorForm'

/** "My profile": account details + the patient or doctor profile that belongs to this login. */
export default function Profile() {
  const { user } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const { data: patient } = useFetch(() => (user.patient_pk ? api.patients.get(user.patient_pk) : Promise.resolve(null)), [user.patient_pk])
  const { data: doctor, reload: reloadDoctor } = useFetch(() => (user.doctor_pk ? api.doctors.get(user.doctor_pk) : Promise.resolve(null)), [user.doctor_pk])

  return (
    <>
      <PageHeader title="My profile">
        {doctor && <button className="btn btn-outline" onClick={() => setEditing(true)}><Pencil size={16} /> Update availability</button>}
        <Link to="/settings" className="btn btn-outline">Account settings</Link>
      </PageHeader>

      <div className="card card-pad">
        <div className="profile-head">
          <Avatar name={user.full_name} large />
          <div>
            <h2>{user.full_name}</h2>
            <div className="muted">{user.email}</div>
            <div className="mt-1"><Badge tone="teal">{ROLE_LABEL[user.role]}</Badge></div>
          </div>
        </div>
      </div>

      {patient && (
        <section className="card mt-2">
          <div className="card-head"><h3>Patient information</h3><Link to={`/patients/${patient.id}`} className="small strong">Open full profile</Link></div>
          <div className="card-body">
            <DetailList items={[
              ['Patient ID', patient.patient_id], ['Date of birth', fmtDate(patient.date_of_birth)], ['Age', `${patient.age} years`],
              ['Gender', patient.gender_display], ['Blood group', patient.blood_group], ['Phone', patient.phone],
              ['Address', patient.address], ['Emergency contact', `${patient.emergency_contact_name} (${patient.emergency_contact_phone})`],
            ]} />
          </div>
        </section>
      )}

      {doctor && (
        <section className="card mt-2">
          <div className="card-head"><h3>Professional information</h3></div>
          <div className="card-body">
            <DetailList items={[
              ['Specialization', doctor.specialization], ['Department', doctor.department_name], ['Qualification', doctor.qualification],
              ['Experience', `${doctor.experience_years} years`], ['Consultation fee', money(doctor.consultation_fee)],
              ['Working days', doctor.available_days_list.join(', ')], ['Working hours', `${doctor.available_from.slice(0, 5)} - ${doctor.available_to.slice(0, 5)}`],
              ['Accepting appointments', doctor.is_available ? 'Yes' : 'No'],
            ]} />
          </div>
        </section>
      )}

      {editing && doctor && (
        <Modal title="Update availability" onClose={() => setEditing(false)}>
          <Form submitLabel="Save changes" initial={doctorToForm(doctor)} onCancel={() => setEditing(false)}
            fields={[
              { name: 'available_days', label: 'Working days', type: 'weekdays', span: 2 },
              { name: 'available_from', label: 'Starts at', type: 'time', required: true },
              { name: 'available_to', label: 'Ends at', type: 'time', required: true, validate: (v, all) => (v <= all.available_from ? 'End time must be after the start time.' : null) },
              { name: 'is_available', label: 'Accepting appointments', type: 'checkbox', checkboxLabel: 'Accepting new appointments', span: 2 },
              { name: 'bio', label: 'About', type: 'textarea', span: 2 },
            ]}
            onSubmit={async (v) => {
              await api.doctors.patch(doctor.id, { available_days: v.available_days, available_from: v.available_from, available_to: v.available_to, is_available: v.is_available, bio: v.bio })
              toast.success('Availability updated.'); setEditing(false); reloadDoctor()
            }} />
        </Modal>
      )}
    </>
  )
}
