import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react'

const STYLES = {
  error: {
    container: 'border-rose-200 bg-rose-50 text-rose-800',
    icon: AlertCircle,
    iconColor: 'text-rose-600',
    role: 'alert',
  },
  warning: {
    container: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
    role: 'status',
  },
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
    role: 'status',
  },
}

export default function AlertBanner({ variant = 'error', message, className = '' }) {
  if (!message) return null
  const cfg = STYLES[variant] || STYLES.error
  const Icon = cfg.icon

  return (
    <div
      role={cfg.role}
      aria-live="polite"
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs sm:text-sm ${cfg.container} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
