import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function AccountField({ label, hint, type = 'text', ...props }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="flex items-center rounded-lg border border-border bg-background focus-within:ring-2 focus-within:ring-primary">
        <input
          id={id}
          type={type === 'password' && visible ? 'text' : type}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="min-h-12 w-full min-w-0 rounded-lg bg-transparent px-3 text-base text-foreground outline-none"
          {...props}
        />
        {type === 'password' && (
          <button
            type="button"
            className="min-h-12 shrink-0 px-3 text-xs font-semibold text-primary"
            aria-controls={id}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {t(visible ? 'account.hidePassword' : 'account.showPassword')}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs leading-5 text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
