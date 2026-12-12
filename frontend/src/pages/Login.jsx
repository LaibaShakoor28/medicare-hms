import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { CalendarCheck, Pill, Receipt, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import Logo from '../components/Logo'
import Form from '../components/Form'

// Demo accounts created by `python manage.py seed_demo` (fictional data).
const DEMO = [
  ['Admin', 'admin@medicare.test', 'Admin@12345'],
  ['Doctor', 'dr.fatima@medicare.test', 'Doctor@12345'],
  ['Receptionist', 'reception@medicare.test', 'Reception@123'],
  ['Patient', 'patient1@medicare.test', 'Patient@12345'],
]

export function AuthSide() {
  return (
    <aside className="auth-side">
      <Link to="/" className="brand"><Logo size={38} /><span>MediCare HMS</span></Link>
      <div>
        <h2>One calm place for every part of hospital care.</h2>
        <p>Patients, doctors, appointments, prescriptions and billing are connected, so nobody has to ask for the same detail twice.</p>
        <ul>
          <li><span><CalendarCheck size={17} /></span> Appointments that cannot be double booked</li>
          <li><span><Pill size={17} /></span> Prescriptions you can print in one click</li>
          <li><span><Receipt size={17} /></span> Invoices with clear payment status</li>
          <li><span><ShieldCheck size={17} /></span> Access limited by role, checked on the server</li>
        </ul>
      </div>
      <small style={{ color: '#7f97b6' }}>Course project - Web Application Development</small>
    </aside>
  )
}

export default function Login() {
  const { user, login } = useAuth()
  const toast = useToast()
  const location = useLocation()
  const [fill, setFill] = useState({ email: '', password: '' })
  const [formKey, setFormKey] = useState(0)

  // Once logged in, go back to the page the user originally asked for (or the dashboard).
  if (user) return <Navigate to={location.state?.from || '/dashboard'} replace />

  const submit = async (v) => {
    const u = await login(v.email.trim(), v.password)
    toast.success(`Welcome back, ${u.first_name || u.full_name}.`)
  }

  return (
    <div className="auth">
      <AuthSide />
      <main className="auth-main">
        <div className="auth-card">
          <h1>Log in to your account</h1>
          <p className="muted mb-2" style={{ marginTop: 6 }}>Enter the email and password you registered with.</p>
          <Form
            key={formKey}
            columns={1}
            initial={fill}
            submitLabel="Log in"
            onSubmit={submit}
            fields={[
              { name: 'email', label: 'Email address', type: 'email', required: true, autoComplete: 'username' },
              { name: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password' },
            ]}
          />
          <p className="small muted mt-2 center">New patient? <Link to="/register" className="strong">Create an account</Link></p>

          <div className="demo-box">
            <div className="small strong" style={{ marginBottom: 8 }}>Demo accounts (fill the form)</div>
            <div className="row" style={{ gap: 8 }}>
              {DEMO.map(([label, email, password]) => (
                <button key={label} type="button" onClick={() => { setFill({ email, password }); setFormKey((k) => k + 1) }}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
