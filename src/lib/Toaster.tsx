import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { NotificationTheme } from './types'

export interface ToastItem {
  id: number
  title: string
  description: string
}

function ToastCard({ toast, onClose }: { toast: ToastItem; onClose: (id: number) => void }) {
  const [paused, setPaused] = useState(false)
  const remaining = useRef(8500)
  const longMessage = toast.description.length > 180

  useEffect(() => {
    if (paused || longMessage) return
    const started = Date.now()
    const timer = setTimeout(() => onClose(toast.id), remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (Date.now() - started))
    }
  }, [paused, longMessage, onClose, toast.id])

  return <div className="nbw-toast" role="alert" aria-live="assertive"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocusCapture={() => setPaused(true)}
    onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false) }}>
    <span className="nbw-toast-icon" aria-hidden="true">!</span>
    <div className="nbw-toast-copy"><strong>{toast.title}</strong><p>{toast.description}</p></div>
    <button type="button" className="nbw-toast-close" onClick={() => onClose(toast.id)} aria-label={`Đóng: ${toast.title}`}>×</button>
  </div>
}

export function Toaster({ toasts, theme, onClose }: { toasts: ToastItem[]; theme: NotificationTheme; onClose: (id: number) => void }) {
  if (!toasts.length) return null
  return createPortal(<div className="nbw-root nbw-toaster" data-theme={theme}>
    {toasts.map((toast) => <ToastCard key={toast.id} toast={toast} onClose={onClose} />)}
  </div>, document.body)
}
