import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import Modal from '../components/Modal'

/**
 * Two small global helpers:
 *   const toast   = useToast();    toast.success('Saved')  /  toast.error('Failed')
 *   const confirm = useConfirm();  if (await confirm({ title, message })) { ...delete... }
 */
const UiContext = createContext(null)

export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [dialog, setDialog] = useState(null)
  const resolver = useRef(null)

  const push = useCallback((type, message) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, type, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  const toast = useRef({
    success: (m) => push('success', m),
    error: (m) => push('error', m),
  }).current

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve
    setDialog(opts)
  }), [])

  const close = (answer) => {
    resolver.current?.(answer)
    setDialog(null)
  }

  return (
    <UiContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
      {dialog && (
        <Modal size="sm" onClose={() => close(false)} title={null}>
          <div className="confirm-icon"><AlertTriangle size={22} /></div>
          <h2>{dialog.title || 'Are you sure?'}</h2>
          <p className="muted mt-1">{dialog.message}</p>
          <div className="form-actions">
            <button className="btn btn-outline" onClick={() => close(false)}>{dialog.cancelLabel || 'Cancel'}</button>
            <button className={`btn ${dialog.danger === false ? '' : 'btn-danger'}`} onClick={() => close(true)}>
              {dialog.confirmLabel || 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </UiContext.Provider>
  )
}

export const useToast = () => useContext(UiContext).toast
export const useConfirm = () => useContext(UiContext).confirm
