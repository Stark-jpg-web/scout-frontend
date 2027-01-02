import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

// Native constraints across legacy forms share the same inline feedback; AccountField
// owns its own validation. Server-field errors remain the responsibility of each form.
export default function useFormFeedback() {
  const { i18n } = useTranslation()
  const { pathname } = useLocation()
  useEffect(() => {
    const ar = i18n.language.startsWith('ar')
    let sequence = 0
    const errors = new Map()
    const labels = {
      valueMissing: ar ? 'الحقل ده مطلوب.' : 'This field is required.',
      typeMismatch: ar ? 'ادخل قيمة بالصيغة الصحيحة.' : 'Enter a valid value.',
      patternMismatch: ar
        ? 'راجع صيغة البيانات المطلوبة.'
        : 'Check the required format.',
      tooShort: ar ? 'القيمة أقصر من الحد المطلوب.' : 'Enter a longer value.',
      tooLong: ar ? 'القيمة أطول من الحد المسموح.' : 'Enter a shorter value.',
      rangeOverflow: ar
        ? 'القيمة أعلى من الحد المسموح.'
        : 'Value exceeds the maximum.',
      rangeUnderflow: ar
        ? 'القيمة أقل من الحد المطلوب.'
        : 'Value is below the minimum.',
      badInput: ar ? 'ادخل قيمة صحيحة.' : 'Enter a valid value.',
    }
    const clear = (node) => {
      const record = errors.get(node)
      if (!record) return
      record.element.remove()
      if (record.describedBy)
        node.setAttribute('aria-describedby', record.describedBy)
      else node.removeAttribute('aria-describedby')
      if (record.invalid !== null)
        node.setAttribute('aria-invalid', record.invalid)
      else node.removeAttribute('aria-invalid')
      errors.delete(node)
    }
    const check = (node) => {
      if (
        !node?.form ||
        !node.validity ||
        node.closest('[data-account-field]') ||
        !node.willValidate
      )
        return
      if (node.validity.valid) {
        clear(node)
        return
      }
      const key = Object.keys(labels).find((k) => node.validity[k])
      const message =
        labels[key] || (ar ? 'راجع القيمة المدخلة.' : 'Check this value.')
      if (errors.has(node)) {
        errors.get(node).element.textContent = message
        return
      }
      const element = document.createElement('span')
      element.id = 'scout-form-error-' + ++sequence
      element.className = 'scout-inline-field-error'
      element.setAttribute('role', 'alert')
      element.textContent = message
      errors.set(node, {
        element,
        describedBy: node.getAttribute('aria-describedby'),
        invalid: node.getAttribute('aria-invalid'),
      })
      node.setAttribute('aria-invalid', 'true')
      node.setAttribute(
        'aria-describedby',
        [node.getAttribute('aria-describedby'), element.id]
          .filter(Boolean)
          .join(' ')
      )
      // A checkbox/radio is often within an inline label; place feedback below that label.
      const anchor = ['checkbox', 'radio'].includes(node.type)
        ? node.closest('label') || node
        : node
      anchor.insertAdjacentElement('afterend', element)
    }
    const invalid = (event) => {
      const node = event.target
      if (node.closest?.('[data-account-field]')) return
      event.preventDefault()
      check(node)
      if (node.form?.querySelector(':invalid') === node) node.focus()
    }
    const blur = (event) => check(event.target)
    const input = (event) => {
      if (errors.has(event.target)) check(event.target)
    }
    document.addEventListener('invalid', invalid, true)
    document.addEventListener('focusout', blur, true)
    document.addEventListener('input', input, true)
    document.addEventListener('change', input, true)
    return () => {
      document.removeEventListener('invalid', invalid, true)
      document.removeEventListener('focusout', blur, true)
      document.removeEventListener('input', input, true)
      document.removeEventListener('change', input, true)
      errors.forEach((_value, node) => clear(node))
    }
  }, [i18n.language, pathname])
}
