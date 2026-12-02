export default function FormField({
  label,
  id,
  error,
  children,
  className = '',
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-text">
          {label}
        </label>
      )}
      {children}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}
