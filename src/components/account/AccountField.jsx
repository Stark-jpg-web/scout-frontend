import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function AccountField({
  label,
  hint,
  error,
  type = 'text',
  ...props
}) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const { t, i18n } = useTranslation()
  const [validation, setValidation] = useState('')
  const ar = i18n.language?.startsWith('ar')
  const fieldError = error || validation
  function validate(input) {
    const v = input.validity
    if (v.valid) return ''
    if (v.valueMissing)
      return ar ? 'الحقل ده مطلوب.' : 'This field is required.'
    if (v.typeMismatch)
      return ar ? 'ادخل بريد إلكتروني صحيح.' : 'Enter a valid email address.'
    if (v.patternMismatch)
      return hint || (ar ? 'راجع صيغة البيانات.' : 'Check the required format.')
    if (v.tooShort)
      return ar
        ? `اكتب على الأقل ${input.minLength} حروف.`
        : `Enter at least ${input.minLength} characters.`
    if (v.tooLong)
      return ar
        ? `الحد الأقصى ${input.maxLength} حرف.`
        : `Use at most ${input.maxLength} characters.`
    if (v.rangeOverflow || v.rangeUnderflow || v.badInput)
      return ar
        ? 'ادخل قيمة أو تاريخ صحيح.'
        : 'Enter a valid value within the allowed range.'
    return hint || (ar ? 'راجع القيمة المدخلة.' : 'Check the entered value.')
  }
  return (
    <div className="space-y-2" data-account-field>
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      <div
        className={`flex items-center rounded-lg border bg-background focus-within:ring-2 focus-within:ring-primary ${fieldError ? 'border-red-500 ring-1 ring-red-500' : 'border-border'}`}
      >
        <input
          id={id}
          type={type === 'password' && visible ? 'text' : type}
          aria-describedby={
            [hint && `${id}-hint`, fieldError && `${id}-error`]
              .filter(Boolean)
              .join(' ') || undefined
          }
          aria-invalid={!!fieldError}
          className="min-h-12 w-full min-w-0 rounded-lg bg-transparent px-3 text-base text-foreground outline-none"
          {...props}
          onInvalid={(e) => {
            e.preventDefault()
            setValidation(validate(e.currentTarget))
            props.onInvalid?.(e)
            const first = e.currentTarget.form?.querySelector(':invalid')
            if (first === e.currentTarget) first.focus()
          }}
          onBlur={(e) => {
            setValidation(validate(e.currentTarget))
            props.onBlur?.(e)
          }}
          onChange={(e) => {
            if (validation) setValidation(validate(e.currentTarget))
            props.onChange?.(e)
          }}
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
      {fieldError && (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-500">
          {fieldError}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-xs leading-5 text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
