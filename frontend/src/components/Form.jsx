import { useState } from 'react'
import { ApiError } from '../services/api'
import { validators } from '../utils/validators'
import { WEEKDAYS } from '../utils/format'

/**
 * Reusable form engine.
 *
 * <Form
 *    fields={[{ name:'email', label:'Email', type:'email', required:true }, ...]}
 *    initial={{ email: '' }}
 *    onSubmit={async (values) => { await api.something(values) }}
 *    submitLabel="Save patient"
 *    onCancel={close}
 * />
 *
 * What it does for you:
 *   1. shows a label, the input, a help text and an error under every field
 *   2. validates required fields, e-mail, phone, password, plus any custom `validate`
 *   3. shows a loading state while the request is running
 *   4. shows the error messages that come back from the Django API next to the right field
 */

/** A labelled wrapper. Also exported so custom forms (booking, billing...) look identical. */
export function Field({ label, name, required, error, help, span, children }) {
  return (
    <div className={`field ${error ? 'invalid' : ''} ${span === 2 ? 'span-2' : ''}`}>
      {label && <label htmlFor={name}>{label}{required && <span className="req" aria-hidden="true">*</span>}</label>}
      {children}
      {error ? <span className="field-error" role="alert">{error}</span> : help ? <span className="field-help">{help}</span> : null}
    </div>
  )
}

function Input({ f, value, onChange, error }) {
  const common = {
    id: f.name, name: f.name, value: value ?? '', disabled: f.disabled, placeholder: f.placeholder,
    'aria-invalid': !!error, onChange: (e) => onChange(e.target.value),
  }
  if (f.type === 'select') {
    return (
      <select className="select" {...common}>
        <option value="">{f.placeholder || 'Select...'}</option>
        {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )
  }
  if (f.type === 'textarea') return <textarea className="textarea" rows={f.rows || 3} {...common} />
  if (f.type === 'checkbox') {
    return (
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 500 }}>
        <input type="checkbox" checked={!!value} disabled={f.disabled} onChange={(e) => onChange(e.target.checked)} />
        {f.checkboxLabel || f.label}
      </label>
    )
  }
  if (f.type === 'weekdays') {
    const selected = (value || '').split(',').filter(Boolean)
    const toggle = (d) => {
      const next = selected.includes(d) ? selected.filter((x) => x !== d) : [...selected, d]
      onChange(WEEKDAYS.filter((x) => next.includes(x)).join(','))
    }
    return (
      <div className="row" style={{ gap: 8 }}>
        {WEEKDAYS.map((d) => (
          <button type="button" key={d} onClick={() => toggle(d)} aria-pressed={selected.includes(d)}
            className={`btn btn-sm ${selected.includes(d) ? 'btn-accent' : 'btn-outline'}`}>{d}</button>
        ))}
      </div>
    )
  }
  return (
    <input className="input" type={f.type || 'text'} min={f.min} max={f.max} step={f.step} autoComplete={f.autoComplete} {...common} />
  )
}

function validateField(f, value, values) {
  const empty = value === '' || value === null || value === undefined
  if (f.required && f.type !== 'checkbox' && (empty || (typeof value === 'string' && !value.trim()))) {
    return `${f.label || f.name} is required.`
  }
  if (empty) return null
  if (f.type === 'email') return validators.email(value)
  if (f.type === 'tel') return validators.tel(value)
  if (f.type === 'password' && f.checkStrength) return validators.password(value)
  if (f.type === 'number') {
    if (Number.isNaN(Number(value))) return 'Enter a valid number.'
    if (f.min !== undefined && Number(value) < Number(f.min)) return `Must be at least ${f.min}.`
  }
  if (f.type === 'weekdays' && !value) return 'Choose at least one working day.'
  return f.validate ? f.validate(value, values) : null
}

export default function Form({ fields, initial = {}, onSubmit, submitLabel = 'Save', onCancel, columns = 2 }) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [topError, setTopError] = useState('')
  const [busy, setBusy] = useState(false)

  const list = (typeof fields === 'function' ? fields(values) : fields).filter((f) => !f.hidden)

  const setValue = (name, v) => {
    setValues((prev) => ({ ...prev, [name]: v }))
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev))
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    list.forEach((f) => {
      const msg = validateField(f, values[f.name], values)
      if (msg) found[f.name] = msg
    })
    setErrors(found)
    setTopError('')
    if (Object.keys(found).length) {
      setTopError('Please correct the highlighted fields.')
      return
    }
    setBusy(true)
    try {
      await onSubmit(values)
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErrors = {}
        const extras = []
        Object.entries(err.errors || {}).forEach(([k, v]) => {
          const text = Array.isArray(v) ? v.join(' ') : String(v)
          if (list.some((f) => f.name === k)) fieldErrors[k] = text
          else extras.push(text)
        })
        setErrors(fieldErrors)
        // Errors for fields shown in this form appear under the field; the rest go in the red box.
        setTopError(extras.length ? extras.join(' ') : err.message)
      } else {
        setTopError('Something went wrong. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {topError && <div className="alert alert-error mb-2" role="alert">{topError}</div>}
      <div className="form-grid" style={columns === 1 ? { gridTemplateColumns: '1fr' } : undefined}>
        {list.map((f) => (
          <Field key={f.name} label={f.type === 'checkbox' ? null : f.label} name={f.name} required={f.required}
            error={errors[f.name]} help={f.help} span={columns === 1 ? 1 : f.span}>
            <Input f={f} value={values[f.name]} onChange={(v) => setValue(f.name, v)} error={errors[f.name]} />
          </Field>
        ))}
      </div>
      <div className="form-actions">
        {onCancel && <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>}
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : submitLabel}</button>
      </div>
    </form>
  )
}
