import { BLOOD_GROUPS, GENDERS } from './format'
import { validators } from './validators'

/** Field definitions shared by the "register patient" and "edit patient" forms. */
export const patientFields = [
  { name: 'full_name', label: 'Full name', required: true, span: 2 },
  { name: 'date_of_birth', label: 'Date of birth', type: 'date', required: true, validate: validators.pastDate },
  { name: 'gender', label: 'Gender', type: 'select', required: true, options: GENDERS },
  { name: 'email', label: 'Email', type: 'email', help: 'Optional. Must be unique.' },
  { name: 'phone', label: 'Phone', type: 'tel', required: true, placeholder: '0300-1234567' },
  { name: 'blood_group', label: 'Blood group', type: 'select', options: BLOOD_GROUPS.map((b) => ({ value: b, label: b })), placeholder: 'Unknown' },
  { name: 'address', label: 'Address', required: true, span: 2 },
  { name: 'emergency_contact_name', label: 'Emergency contact name', required: true },
  { name: 'emergency_contact_phone', label: 'Emergency contact phone', type: 'tel', required: true },
]

export const emptyPatient = {
  full_name: '', date_of_birth: '', gender: '', email: '', phone: '', blood_group: '',
  address: '', emergency_contact_name: '', emergency_contact_phone: '',
}

// Which roles may open which areas (mirrors the server rules).
export const CAN = {
  seeClinical: ['ADMIN', 'DOCTOR', 'PATIENT'],
  seeBilling: ['ADMIN', 'RECEPTIONIST', 'PATIENT'],
  editPatients: ['ADMIN', 'RECEPTIONIST'],
  staff: ['ADMIN', 'RECEPTIONIST'],
}
