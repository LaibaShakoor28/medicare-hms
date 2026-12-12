/** Fields of the "add / edit doctor" form. `departments` comes from the API for the dropdown. */
export function doctorFields(departments, isNew) {
  return [
    { name: 'first_name', label: 'First name', required: true },
    { name: 'last_name', label: 'Last name', required: true },
    { name: 'email', label: 'Login email', type: 'email', required: true },
    { name: 'password', label: isNew ? 'Password' : 'New password', type: 'password', required: isNew, checkStrength: true,
      help: isNew ? 'At least 8 characters with letters and numbers.' : 'Leave empty to keep the current password.', autoComplete: 'new-password' },
    { name: 'department', label: 'Department', type: 'select', required: true, options: departments.map((d) => ({ value: d.id, label: d.name })) },
    { name: 'specialization', label: 'Specialization', required: true, placeholder: 'e.g. Consultant Cardiologist' },
    { name: 'qualification', label: 'Qualification', placeholder: 'e.g. MBBS, FCPS' },
    { name: 'experience_years', label: 'Experience (years)', type: 'number', min: 0, required: true },
    { name: 'phone', label: 'Phone', type: 'tel', required: true },
    { name: 'consultation_fee', label: 'Consultation fee', type: 'number', min: 0, step: '0.01', required: true },
    { name: 'available_days', label: 'Working days', type: 'weekdays', span: 2 },
    { name: 'available_from', label: 'Starts at', type: 'time', required: true },
    { name: 'available_to', label: 'Ends at', type: 'time', required: true,
      validate: (v, all) => (all.available_from && v <= all.available_from ? 'End time must be after the start time.' : null) },
    { name: 'is_available', label: 'Accepting appointments', type: 'checkbox', checkboxLabel: 'Accepting new appointments', span: 2 },
    { name: 'bio', label: 'About', type: 'textarea', span: 2 },
  ]
}

export const emptyDoctor = {
  first_name: '', last_name: '', email: '', password: '', department: '', specialization: '', qualification: '',
  experience_years: 0, phone: '', consultation_fee: '', available_days: 'Mon,Tue,Wed,Thu,Fri',
  available_from: '09:00', available_to: '17:00', is_available: true, bio: '',
}

/** Convert a doctor returned by the API into form values (times arrive as HH:MM:SS). */
export function doctorToForm(d) {
  return { ...emptyDoctor, ...d, password: '', available_from: d.available_from.slice(0, 5), available_to: d.available_to.slice(0, 5) }
}
