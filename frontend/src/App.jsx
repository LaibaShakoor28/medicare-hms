import { Route, Routes } from 'react-router-dom'
import AppLayout from './layouts/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'

import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import Dashboard from './pages/Dashboard'
import Patients from './pages/Patients'
import PatientDetails from './pages/PatientDetails'
import Doctors from './pages/Doctors'
import DoctorDetails from './pages/DoctorDetails'
import Departments from './pages/Departments'
import Appointments from './pages/Appointments'
import AppointmentDetails from './pages/AppointmentDetails'
import MedicalRecords from './pages/MedicalRecords'
import Prescriptions from './pages/Prescriptions'
import PrescriptionView from './pages/PrescriptionView'
import Billing from './pages/Billing'
import Invoice from './pages/Invoice'
import Reports from './pages/Reports'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import Profile from './pages/Profile'
import Users from './pages/Users'

const ADMIN = 'ADMIN'
const DOCTOR = 'DOCTOR'
const RECEPTIONIST = 'RECEPTIONIST'
const PATIENT = 'PATIENT'

/**
 * Route table.
 *  - Public pages: landing page, login, register.
 *  - Everything inside <ProtectedRoute> needs a logged-in user.
 *  - <ProtectedRoute roles={[...]}> additionally limits a group of pages to some roles.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/doctors" element={<Doctors />} />
          <Route path="/doctors/:id" element={<DoctorDetails />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/appointments/:id" element={<AppointmentDetails />} />
          <Route path="/patients/:id" element={<PatientDetails />} />

          <Route element={<ProtectedRoute roles={[ADMIN, RECEPTIONIST, DOCTOR]} />}>
            <Route path="/patients" element={<Patients />} />
          </Route>
          <Route element={<ProtectedRoute roles={[ADMIN, RECEPTIONIST]} />}>
            <Route path="/departments" element={<Departments />} />
          </Route>
          <Route element={<ProtectedRoute roles={[ADMIN, DOCTOR, PATIENT]} />}>
            <Route path="/medical-records" element={<MedicalRecords />} />
            <Route path="/prescriptions" element={<Prescriptions />} />
            <Route path="/prescriptions/:id" element={<PrescriptionView />} />
          </Route>
          <Route element={<ProtectedRoute roles={[ADMIN, RECEPTIONIST, PATIENT]} />}>
            <Route path="/billing" element={<Billing />} />
            <Route path="/billing/:id" element={<Invoice />} />
          </Route>
          <Route element={<ProtectedRoute roles={[ADMIN]} />}>
            <Route path="/reports" element={<Reports />} />
            <Route path="/users" element={<Users />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
