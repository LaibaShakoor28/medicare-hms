import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import Form from '../components/Form'
import { AuthSide } from './Login'
import { BLOOD_GROUPS, GENDERS } from '../utils/format'
import { validators } from '../utils/validators'

export default function Register() {
  const { user, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (v) => {
    await register({ ...v, email: v.email.trim() })
    toast.success('Your account is ready. Welcome to MediCare.')
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className="auth">
      <AuthSide />
      <main className="auth-main">
        <div className="auth-card wide">
          <h1>Create a patient account</h1>
          <p className="muted mb-2" style={{ marginTop: 6 }}>
            Register once to request appointments and see your prescriptions and bills. Already registered? <Link to="/login" className="strong">Log in</Link>
          </p>
          <Form
            submitLabel="Create account"
            onSubmit={submit}
            initial={{ first_name: '', last_name: '', email: '', phone: '', date_of_birth: '', gender: '', blood_group: '', address: '', emergency_contact_name: '', emergency_contact_phone: '', password: '', confirm_password: '' }}
            fields={[
              { name: 'first_name', label: 'First name', required: true },
              { name: 'last_name', label: 'Last name', required: true },
              { name: 'email', label: 'Email address', type: 'email', required: true, span: 2 },
              { name: 'phone', label: 'Phone', type: 'tel', required: true, placeholder: '0300-1234567' },
              { name: 'date_of_birth', label: 'Date of birth', type: 'date', required: true, validate: validators.pastDate },
              { name: 'gender', label: 'Gender', type: 'select', required: true, options: GENDERS },
              { name: 'blood_group', label: 'Blood group', type: 'select', options: BLOOD_GROUPS.map((b) => ({ value: b, label: b })), placeholder: 'Not sure' },
              { name: 'address', label: 'Address', required: true, span: 2 },
              { name: 'emergency_contact_name', label: 'Emergency contact name', required: true },
              { name: 'emergency_contact_phone', label: 'Emergency contact phone', type: 'tel', required: true },
              { name: 'password', label: 'Password', type: 'password', required: true, checkStrength: true, help: 'At least 8 characters with letters and numbers.', autoComplete: 'new-password' },
              { name: 'confirm_password', label: 'Confirm password', type: 'password', required: true, autoComplete: 'new-password',
                validate: (v, all) => (v !== all.password ? 'Passwords do not match.' : null) },
            ]}
          />
        </div>
      </main>
    </div>
  )
}
