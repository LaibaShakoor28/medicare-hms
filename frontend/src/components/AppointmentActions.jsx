import { useState } from 'react'
import { Check, CheckCheck, X, XCircle } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm, useToast } from '../context/UiContext'
import { todayISO } from '../utils/format'

/**
 * Buttons that move an appointment through its life cycle:
 *   Pending   -> Confirm (approve) | Reject | Cancel
 *   Confirmed -> Mark completed | Cancel
 * Which buttons appear depends on the role. The server checks the same rules.
 */
export default function AppointmentActions({ appt, onChanged, size = 'sm' }) {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  const canManage = ['ADMIN', 'RECEPTIONIST', 'DOCTOR'].includes(user.role)
  const run = async (fn, okMessage) => {
    setBusy(true)
    try {
      await fn(appt.id)
      toast.success(okMessage)
      onChanged?.()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const cancel = async () => {
    const ok = await confirm({
      title: 'Cancel this appointment?',
      message: `${appt.patient_name} with ${appt.doctor_name} on ${appt.date} will be cancelled and the time slot becomes free.`,
      confirmLabel: 'Cancel appointment', cancelLabel: 'Keep it',
    })
    if (ok) run(api.appointments.cancel, 'Appointment cancelled.')
  }
  const reject = async () => {
    const ok = await confirm({
      title: 'Reject this request?',
      message: 'The patient will be notified that the appointment was not accepted.',
      confirmLabel: 'Reject request', cancelLabel: 'Go back',
    })
    if (ok) run(api.appointments.reject, 'Appointment rejected.')
  }

  const btn = size ? `btn btn-${size}` : 'btn'
  const items = []
  if (appt.status === 'PENDING' && canManage) {
    items.push(<button key="c" className={`${btn} btn-accent`} disabled={busy} onClick={() => run(api.appointments.confirm, 'Appointment confirmed.')}><Check size={15} /> Approve</button>)
    items.push(<button key="r" className={`${btn} btn-danger-outline`} disabled={busy} onClick={reject}><X size={15} /> Reject</button>)
  }
  if (appt.status === 'CONFIRMED' && canManage && appt.date <= todayISO()) {
    items.push(<button key="d" className={`${btn} btn-accent`} disabled={busy} onClick={() => run(api.appointments.complete, 'Marked as completed.')}><CheckCheck size={15} /> Mark completed</button>)
  }
  if (['PENDING', 'CONFIRMED'].includes(appt.status)) {
    items.push(<button key="x" className={`${btn} btn-outline`} disabled={busy} onClick={cancel}><XCircle size={15} /> Cancel</button>)
  }
  if (items.length === 0) return null
  return <div className="row" style={{ gap: 8 }}>{items}</div>
}
