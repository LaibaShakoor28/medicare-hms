import { useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { ErrorState, LoadingBlock, PageHeader } from '../components/ui'
import { fmtDate } from '../utils/format'

/** Printable prescription. The "Print" button opens the browser print dialog (Save as PDF also works). */
export default function PrescriptionView() {
  const { id } = useParams()
  const { hospital } = useAuth()
  const { data: x, loading, error, reload } = useFetch(() => api.prescriptions.get(id), [id])
  if (loading && !x) return <LoadingBlock />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <div className="no-print">
        <PageHeader title="Prescription" back={{ to: '/prescriptions', label: 'Back to prescriptions' }}>
          <button className="btn" onClick={() => window.print()}><Printer size={16} /> Print prescription</button>
        </PageHeader>
      </div>

      <article className="paper">
        <div className="paper-head">
          <div>
            <h2>{hospital?.name || 'MediCare Hospital'}</h2>
            <div className="small muted">{hospital?.address}</div>
            <div className="small muted">{hospital?.phone} - {hospital?.email}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="strong">{x.doctor_name}</div>
            <div className="small muted">{x.doctor_specialization}</div>
            <div className="small muted">{x.department_name}</div>
          </div>
        </div>

        <div className="detail-grid" style={{ marginBottom: 24 }}>
          <div><dt>Patient</dt><dd>{x.patient_name}</dd></div>
          <div><dt>Patient ID</dt><dd>{x.patient_code}</dd></div>
          <div><dt>Age / gender</dt><dd>{x.patient_age} yrs, {x.patient_gender}</dd></div>
          <div><dt>Date</dt><dd>{fmtDate(x.prescription_date)}</dd></div>
        </div>

        <div className="rx-mark">Rx</div>
        <table style={{ marginTop: 8 }}>
          <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead>
          <tbody>
            {x.items.map((i) => (
              <tr key={i.id}>
                <td className="strong">{i.medicine_name}</td><td>{i.dosage}</td><td>{i.frequency}</td><td>{i.duration}</td><td>{i.instructions || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {x.notes && <p style={{ marginTop: 22 }}><span className="strong">Notes: </span>{x.notes}</p>}

        <div className="row between" style={{ marginTop: 64 }}>
          <span className="small faint">Issued electronically by MediCare HMS</span>
          <div style={{ textAlign: 'center', minWidth: 200, borderTop: '1px solid var(--ink-soft)', paddingTop: 6 }}>
            <div className="small muted">Doctor's signature</div>
          </div>
        </div>
      </article>
    </>
  )
}
