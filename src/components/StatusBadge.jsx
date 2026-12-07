const styles = {
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 ring-red-200',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
  COMPLETED: 'bg-sky-50 text-sky-700 ring-sky-200',
  EXPIRED: 'bg-orange-50 text-orange-700 ring-orange-200',
}

// Short label shown on the badge; the longer description is read by screen
// readers (aria-label).
const statusLabels = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
}

const statusDescriptions = {
  PENDING: 'Pending approval',
  EXPIRED: 'Expired, not reviewed in time',
}

export default function StatusBadge({ status, size = 'default', className = '' }) {
  const cls = styles[status] || 'bg-slate-100 text-slate-600 ring-slate-200'
  const label = statusLabels[status] || status

  const sizeClasses = {
    xs: 'px-1.5 py-0.5 text-[10px]',
    default: 'px-2.5 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${cls} ${sizeClasses[size]} ${className}`}
      aria-label={`Status: ${statusDescriptions[status] || label}`}
    >
      {label}
    </span>
  )
}