const variants = {
  primary:
    'bg-clinic-600 text-white hover:bg-clinic-700 focus-visible:outline-clinic-600',
  secondary:
    'bg-white text-text border border-border hover:bg-surface-muted focus-visible:outline-clinic-600',
  danger:
    'bg-danger text-white hover:bg-red-700 focus-visible:outline-danger',
  ghost:
    'bg-transparent text-text-muted hover:bg-slate-100 hover:text-text focus-visible:outline-clinic-600',
}

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  className = '',
  disabled = false,
  loading = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  )
}
