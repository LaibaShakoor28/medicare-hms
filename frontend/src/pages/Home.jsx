import { Link } from 'react-router-dom'
import { Building2, CalendarDays, ChartColumn, FileText, Pill, Receipt, Stethoscope, Users } from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

const MODULES = [
  { icon: Users, title: 'Patient records', text: 'Register patients once, get a unique ID, and see their full history on one profile.' },
  { icon: CalendarDays, title: 'Appointments', text: 'Book by doctor, date and time slot. A slot that is taken cannot be booked twice.' },
  { icon: FileText, title: 'Medical records', text: 'Doctors record symptoms, diagnosis and treatment after every consultation.' },
  { icon: Pill, title: 'Prescriptions', text: 'Add several medicines with dosage and duration, then print a clean prescription.' },
  { icon: Receipt, title: 'Billing', text: 'Itemised invoices, partial payments and a clear paid, unpaid or partly paid status.' },
  { icon: Stethoscope, title: 'Doctors and departments', text: 'A directory with specialisation, working days and consultation fee.' },
  { icon: ChartColumn, title: 'Reports', text: 'Monthly registrations, appointments, doctor activity and revenue from live data.' },
  { icon: Building2, title: 'Notifications', text: 'Everyone is told when an appointment is booked, confirmed or cancelled.' },
]

const ROLES = [
  { name: 'Administrators', points: ['Manage users, doctors and departments', 'See hospital-wide reports and revenue', 'Control hospital settings'] },
  { name: 'Doctors', points: ['See their own appointments', 'Write medical records and prescriptions', 'Confirm or complete visits'] },
  { name: 'Receptionists', points: ['Register patients at the front desk', 'Book and manage appointments', 'Create invoices and record payments'] },
  { name: 'Patients', points: ['Request appointments online', 'Read their prescriptions and records', 'Check what they owe'] },
]

const FLOW = [
  ['Register', 'Patient details are saved once.'],
  ['Book', 'Pick a doctor and a free slot.'],
  ['Consult', 'The doctor records the visit.'],
  ['Prescribe', 'Medicines are printed or viewed online.'],
  ['Bill', 'An invoice is issued and paid.'],
]

export default function Home() {
  const { user } = useAuth()
  return (
    <div>
      <header className="land-nav">
        <Link to="/" className="brand"><Logo size={36} /><span>MediCare HMS</span></Link>
        <nav className="land-links" aria-label="Page sections">
          <a href="#modules">Features</a>
          <a href="#roles">Who uses it</a>
          <a href="#flow">How a visit works</a>
        </nav>
        <div className="row" style={{ gap: 8 }}>
          {user ? (
            <Link to="/dashboard" className="btn">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Log in</Link>
              <Link to="/register" className="btn">Register</Link>
            </>
          )}
        </div>
      </header>

      <section className="hero">
        <div>
          <h1>Run the whole hospital from one clear screen.</h1>
          <p className="lead">
            MediCare HMS connects patients, doctors, appointments, prescriptions and billing, so the front desk, the clinic and the accounts office always see the same facts.
          </p>
          <div className="cta">
            <Link to={user ? '/dashboard' : '/register'} className="btn btn-accent">{user ? 'Open dashboard' : 'Create a patient account'}</Link>
            {!user && <Link to="/login" className="btn btn-outline">Log in</Link>}
          </div>
          <p className="hero-note">Staff accounts are created by the hospital administrator.</p>
        </div>

        {/* A drawn preview of the application (shapes only, no real data) */}
        <div className="preview" aria-hidden="true">
          <div className="preview-bar"><i /><i /><i /></div>
          <div className="preview-body">
            <div className="pv-stats">
              {[0, 1, 2].map((i) => <div key={i} className="pv-stat"><b /><span /></div>)}
            </div>
            <div className="pv-bars">
              {[38, 56, 44, 72, 60, 84].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}
            </div>
            {[0, 1, 2].map((i) => (
              <div key={i} className="pv-row">
                <div className="pv-dot" />
                <div className="pv-lines"><i /><i /></div>
                <span className={`badge ${['badge-teal', 'badge-warn', 'badge-ok'][i]}`}>{['Confirmed', 'Pending', 'Completed'][i]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="land-section" id="modules">
        <h2>Everything a hospital desk needs, nothing it does not</h2>
        <p className="sub">Eight connected modules share one database, so a change made in one place shows up everywhere.</p>
        <div className="module-grid">
          {MODULES.map(({ icon: Icon, title, text }) => (
            <article className="module" key={title}>
              <div className="m-icon"><Icon size={22} /></div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="land-section alt" id="roles">
        <h2>Each person sees only what their job needs</h2>
        <p className="sub">Permissions are enforced by the server, not just hidden in the menu.</p>
        <div className="role-grid">
          {ROLES.map((r) => (
            <article className="role-card" key={r.name}>
              <h3>{r.name}</h3>
              <ul>{r.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>

      <section className="land-section" id="flow">
        <h2>From first visit to final invoice</h2>
        <ol className="flow" style={{ padding: 0 }}>
          {FLOW.map(([title, text]) => (
            <li key={title}><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </section>

      <footer className="land-foot">
        <span>MediCare HMS - Hospital Management System</span>
        <span>Built with React, Django REST Framework and SQLite</span>
      </footer>
    </div>
  )
}
