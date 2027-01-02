import { useEffect, useRef, useId } from 'react'

export default function ProfileDialog({
  title,
  children,
  onClose,
  dirty = false,
  discardLabel,
}) {
  const titleId = useId()
  const ref = useRef(null)
  const close = () => {
    if (!dirty || window.confirm(discardLabel)) onClose()
  }
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return (
    <dialog
      ref={ref}
      className="profile-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="flex items-center justify-between gap-6 mb-6">
        <h2 id={titleId} className="text-2xl font-semibold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close / إغلاق"
          className="profile-icon"
          onClick={close}
        >
          ✕
        </button>
      </div>
      {children}
    </dialog>
  )
}
