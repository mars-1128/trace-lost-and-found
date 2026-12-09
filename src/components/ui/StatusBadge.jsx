const VARIANT_CLASSES = {
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
}

export default function StatusBadge({ children, variant = 'slate', dot = false }) {
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}
