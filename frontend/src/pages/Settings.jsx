import { useState } from 'react'
import { api, tokenStore } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/UiContext'
import { PageHeader, Tabs } from '../components/ui'
import Form from '../components/Form'
import { setCurrency } from '../utils/format'

export default function Settings() {
  const { user, hospital, setUser, setHospital } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('account')
  const [pwKey, setPwKey] = useState(0)
  const isAdmin = user.role === 'ADMIN'

  const tabs = [{ key: 'account', label: 'My account' }, { key: 'password', label: 'Password' }, ...(isAdmin ? [{ key: 'hospital', label: 'Hospital information' }] : [])]

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your account and, for administrators, the hospital details." />
      <div className="card" style={{ maxWidth: 780 }}>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
        <div className="card-body" style={{ paddingTop: 22 }}>
          {tab === 'account' && (
            <Form submitLabel="Save changes" initial={{ first_name: user.first_name, last_name: user.last_name, phone: user.phone || '', email: user.email }}
              fields={[
                { name: 'first_name', label: 'First name', required: true },
                { name: 'last_name', label: 'Last name', required: true },
                { name: 'email', label: 'Email (login name)', type: 'email', disabled: true, help: 'The email cannot be changed here.', span: 2 },
                { name: 'phone', label: 'Phone', type: 'tel', span: 2 },
              ]}
              onSubmit={async (v) => { setUser(await api.auth.updateMe({ first_name: v.first_name, last_name: v.last_name, phone: v.phone })); toast.success('Account updated.') }} />
          )}
          {tab === 'password' && (
            <Form key={pwKey} columns={1} submitLabel="Change password" initial={{ old_password: '', new_password: '', confirm_password: '' }}
              fields={[
                { name: 'old_password', label: 'Current password', type: 'password', required: true, autoComplete: 'current-password' },
                { name: 'new_password', label: 'New password', type: 'password', required: true, checkStrength: true, help: 'At least 8 characters with letters and numbers.', autoComplete: 'new-password' },
                { name: 'confirm_password', label: 'Confirm new password', type: 'password', required: true, autoComplete: 'new-password',
                  validate: (v, all) => (v !== all.new_password ? 'Passwords do not match.' : null) },
              ]}
              onSubmit={async (v) => {
                const r = await api.auth.changePassword(v)
                tokenStore.set(r.token) // the server issued a fresh token
                toast.success('Password changed.')
                setPwKey((k) => k + 1)
              }} />
          )}
          {tab === 'hospital' && isAdmin && hospital && (
            <Form submitLabel="Save hospital details" initial={{ ...hospital }}
              fields={[
                { name: 'name', label: 'Hospital name', required: true, span: 2 },
                { name: 'address', label: 'Address', required: true, span: 2 },
                { name: 'phone', label: 'Phone', required: true },
                { name: 'email', label: 'Email', type: 'email', required: true },
                { name: 'currency', label: 'Currency code', required: true, help: 'Shown before every amount, for example PKR or USD.' },
              ]}
              onSubmit={async (v) => { const s = await api.settings.update(v); setHospital(s); setCurrency(s.currency); toast.success('Hospital details saved. They appear on invoices and prescriptions.') }} />
          )}
        </div>
      </div>
    </>
  )
}
