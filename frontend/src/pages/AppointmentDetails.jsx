import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FilePlus2, Pill, Receipt } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import { useFetch } from '../hooks/useFetch'
import { DetailList, ErrorState, LoadingBlock, PageHeader, StatusBadge } from '../components/ui'
import AppointmentActions from '../components/AppointmentActions'
import Modal from '../components/Modal'
import RecordForm from '../components/RecordForm'
import PrescriptionForm from '../components/PrescriptionForm'
import BillForm from '../components/BillForm'
import { fmtDate, fmtTime, money } from '../utils/format'

export default function AppointmentDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const [modal, setModal] = useState(null)
  const { data: a, loading, error, reload } = useFetch(() => api.appointments.get(id), [id])
  // Medical records written for this appointment (only roles that may read them)
  const clinical = ['ADMIN', 'DOCTOR', 'PATIENT'].includes(user.role)
  const { data: records, reload: reloadRecords } = useFetch(() => (clinical ? api.records.list({ appointment: id }) : Promise.resolve(null)), [id])
  const { data: bills, reload: reloadBills } = useFetch(
    () => (['ADMIN', 'RECEPTIONIST', 'PATIENT'].includes(user.role) ? api.bills.list({ appointment: id }) : Promise.resolve(null)), [id])

  if (loading && !a) return <LoadingBlock />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const canWriteClinical = ['ADMIN', 'DOCTOR'].includes(user.role) && ['CONFIRMED', 'COMPLETED'].includes(a.status)
  const canBill = ['ADMIN', 'RECEPTIONIST'].includes(user.role) && a.status !== 'REJECTED' && a.status !== 'CANCELLED' && !a.has_bill
  const bill = bills?.results?.[0]
  const rec = records?.results?.[0]

  const done = (msg) => { toast.success(msg); setModal(null); reload(); reloadRecords(); reloadBills() }

  return (
    <>
      <PageHeader title="Appointment details" back={{ to: '/appointments', label: 'Back to appointments' }}>
        <AppointmentActions appt={a} onChanged={reload} size="" />
      </PageHeader>

      <div className="card card-pad">
        <div className="row between" style={{ marginBottom: 20 }}>
          <div>
            <h2>{fmtDate(a.date)} at {fmtTime(a.time)}</h2>
            <div className="muted">Booked on {fmtDate(a.created_at)}</div>
          </div>
          <StatusBadge status={a.status} />
        </div>
        <DetailList items={[
          ['Patient', user.role === 'PATIENT' ? a.patient_name : <Link to={`/patients/${a.patient}`}>{a.patient_name} ({a.patient_code})</Link>],
          ['Doctor', <Link to={`/doctors/${a.doctor}`}>{a.doctor_name}</Link>],
          ['Department', a.department_name],
          ['Consultation fee', money(a.consultation_fee)],
          ['Reason for visit', a.reason],
        ]} />
      </div>

      {(canWriteClinical || canBill || rec || bill) && (
        <div className="grid-2 mt-2">
          {clinical && (
            <section className="card">
              <div className="card-head"><h3>Consultation</h3></div>
              <div className="card-body">
                {rec ? (
                  <div className="stack">
                    <div><div className="small muted">Diagnosis</div><div className="strong">{rec.diagnosis}</div></div>
                    <div><div className="small muted">Treatment</div><div>{rec.treatment}</div></div>
                    <Link to="/medical-records" className="strong small">Open medical records</Link>
                  </div>
                ) : <p className="muted">No medical record has been written for this visit yet.</p>}
                {canWriteClinical && (
                  <div className="row mt-2">
                    {!rec && <button className="btn btn-sm" onClick={() => setModal('record')}><FilePlus2 size={15} /> Write medical record</button>}
                    <button className="btn btn-sm btn-outline" onClick={() => setModal('prescription')}><Pill size={15} /> Write prescription</button>
                  </div>
                )}
              </div>
            </section>
          )}
          {['ADMIN', 'RECEPTIONIST', 'PATIENT'].includes(user.role) && (
            <section className="card">
              <div className="card-head"><h3>Billing</h3></div>
              <div className="card-body">
                {bill ? (
                  <div className="row between">
                    <div>
                      <Link to={`/billing/${bill.id}`} className="cell-main">{bill.bill_number}</Link>
                      <div className="small muted">{money(bill.total_amount)} total, {money(bill.balance)} due</div>
                    </div>
                    <StatusBadge status={bill.status} />
                  </div>
                ) : <p className="muted">No invoice has been issued for this appointment.</p>}
                {canBill && <button className="btn btn-sm mt-2" onClick={() => setModal('bill')}><Receipt size={15} /> Create invoice</button>}
              </div>
            </section>
          )}
        </div>
      )}

      {modal === 'record' && (
        <Modal size="lg" title="Write medical record" onClose={() => setModal(null)}>
          <RecordForm fixed={{ patient: a.patient, patient_name: a.patient_name, doctor: a.doctor, appointment: a.id, date: a.date }} onCancel={() => setModal(null)} onDone={() => done('Medical record saved.')} />
        </Modal>
      )}
      {modal === 'prescription' && (
        <Modal size="lg" title="Write prescription" onClose={() => setModal(null)}>
          <PrescriptionForm fixed={{ patient: a.patient, patient_name: a.patient_name, doctor: a.doctor, medical_record: rec?.id || null }} onCancel={() => setModal(null)} onDone={() => done('Prescription saved.')} />
        </Modal>
      )}
      {modal === 'bill' && (
        <Modal size="lg" title="Create invoice" onClose={() => setModal(null)}>
          <BillForm fixed={{ patient: a.patient, patient_name: a.patient_name, appointment: a.id, fee: a.consultation_fee, doctor_name: a.doctor_name }} onCancel={() => setModal(null)} onDone={() => done('Invoice created.')} />
        </Modal>
      )}
    </>
  )
}
