export default function Logo({ size = 40, variant = 'brand', className = '' }) {
  const inverse = variant === 'inverse'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role="img"
      aria-label="Clinic Appointment System"
      className={`shrink-0 ${className}`}
    >
      <rect
        width="48"
        height="48"
        rx="14"
        fill={inverse ? 'rgba(255,255,255,0.14)' : '#0d9488'}
        stroke={inverse ? 'rgba(255,255,255,0.35)' : 'none'}
        strokeWidth="2"
      />
      <path
        d="M15 19h18"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M19 14v4M29 14v4"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M24 23v12M18 29h12"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}
