export default function Loader({ label = 'Loading...', className = '' }) {
  return (
    <div
      className={`flex select-none items-center justify-center gap-3 py-8 text-text-muted ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-clinic-200 border-t-clinic-600"
        aria-hidden="true"
      />
      <span className="text-sm">{label}</span>
    </div>
  )
}
