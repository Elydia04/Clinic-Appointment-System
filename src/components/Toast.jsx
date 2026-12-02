import {
  CheckCircle,
  Info,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { useToastStore } from '../store/useToastStore'

const icons = {
  success: CheckCircle,
  error: WarningCircle,
  info: Info,
}

const styles = {
  success: 'border-emerald-200 bg-white text-emerald-800',
  error: 'border-red-200 bg-white text-red-800',
  info: 'border-clinic-200 bg-white text-clinic-800',
}

const iconStyles = {
  success: 'text-emerald-600',
  error: 'text-red-600',
  info: 'text-clinic-600',
}

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts)
  const removeToast = useToastStore((s) => s.removeToast)

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[120] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((t) => {
        const Icon = icons[t.type] || Info
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg animate-scale-in ${styles[t.type] || styles.info}`}
            role="status"
            aria-live="polite"
          >
            <Icon size={20} weight="fill" className={`mt-0.5 shrink-0 ${iconStyles[t.type] || iconStyles.info}`} />
            <p className="flex-1 text-sm font-medium text-text">{t.message}</p>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="rounded-md p-1 text-text-muted transition hover:bg-slate-100 hover:text-text"
              aria-label="Dismiss notification"
            >
              <X size={14} weight="bold" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
