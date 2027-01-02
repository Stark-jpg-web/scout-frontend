import { useEffect, useRef, useState } from 'react'
import ProfileDialog from '../account/ProfileDialog'
export default function MessageActions({
  message,
  own,
  ar,
  onEdit,
  onDelete,
  onReport,
  onRetry,
  onDiscard,
  children,
}) {
  const [open, setOpen] = useState(false),
    timer = useRef(null),
    origin = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const cancel = () => {
    clearTimeout(timer.current)
    origin.current = null
  }
  const L = (en, arabic) => (ar ? arabic : en)
  const allowed = !message.deletedAt && !message.sending
  const show = () => {
    if (allowed) setOpen(true)
  }
  const act = (fn) => {
    setOpen(false)
    fn()
  }
  return (
    <div
      className="chat-action-wrap"
      onContextMenu={(e) => {
        if (allowed && !window.getSelection()?.toString()) {
          e.preventDefault()
          show()
        }
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch' && allowed) {
          origin.current = [e.clientX, e.clientY]
          timer.current = setTimeout(show, 450)
        }
      }}
      onPointerMove={(e) => {
        if (
          origin.current &&
          Math.hypot(
            e.clientX - origin.current[0],
            e.clientY - origin.current[1]
          ) > 9
        )
          cancel()
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
    >
      {children}
      {allowed && (
        <button
          type="button"
          className="chat-more"
          aria-label={L('Message actions', 'خيارات الرسالة')}
          onClick={show}
          onKeyDown={(e) => {
            if (e.shiftKey && e.key === 'F10') {
              e.preventDefault()
              show()
            }
          }}
        >
          ⋯
        </button>
      )}
      {open && (
        <ProfileDialog
          title={L('Message actions', 'خيارات الرسالة')}
          onClose={() => setOpen(false)}
        >
          <div className="profile-stack">
            <button
              className="profile-button"
              onClick={() =>
                act(() => {
                  navigator.clipboard?.writeText(message.body).catch(() => {})
                })
              }
            >
              {L('Copy', 'نسخ')}
            </button>
            {message.failed ? (
              <>
                {!message.permanent && (
                  <button
                    className="profile-button"
                    onClick={() => act(onRetry)}
                  >
                    {L('Retry', 'إعادة المحاولة')}
                  </button>
                )}
                <button
                  className="profile-button"
                  onClick={() => act(onDiscard)}
                >
                  {L('Discard', 'تجاهل')}
                </button>
              </>
            ) : own ? (
              <>
                <button className="profile-button" onClick={() => act(onEdit)}>
                  {L('Edit', 'تعديل')}
                </button>
                <button
                  className="profile-button"
                  onClick={() => act(onDelete)}
                >
                  {L('Delete for everyone', 'حذف لدى الجميع')}
                </button>
              </>
            ) : (
              <button className="profile-button" onClick={() => act(onReport)}>
                {L('Report', 'إبلاغ')}
              </button>
            )}
          </div>
        </ProfileDialog>
      )}
    </div>
  )
}
