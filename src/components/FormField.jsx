import { cloneElement, isValidElement, useId } from 'react'

const CONTROLS = new Set(['input', 'select', 'textarea'])

export default function FormField({
  label,
  id,
  error,
  hint,
  children,
  className = '',
}) {
  const generatedId = useId()
  const fieldId = id || generatedId
  const errorId = error ? `${fieldId}-error` : undefined
  const hintId = hint ? `${fieldId}-hint` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-text">
          {label}
        </label>
      )}
      {isValidElement(children) && CONTROLS.has(children.type)
        ? cloneElement(children, {
            id: children.props.id || fieldId,
            'aria-describedby': describedBy,
            'aria-invalid': error ? 'true' : undefined,
          })
        : children}
      {error && (
        <p id={errorId} className="text-sm text-danger" role="alert" aria-live="polite">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="text-sm text-text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}