import { useEffect } from 'react'
import { X } from 'lucide-react'

/** Reusable dialog. Closes with the X button, the Escape key or a click on the dark backdrop. */
export default function Modal({ title, onClose, children, size = 'md' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size === 'md' ? '' : size}`} role="dialog" aria-modal="true" aria-label={title || 'Dialog'}>
        {title && (
          <div className="modal-head">
            <h2>{title}</h2>
            <button className="btn-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}
