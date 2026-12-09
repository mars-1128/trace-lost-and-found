import { Loader2 } from 'lucide-react'

export default function LoadingState({ message = 'Loading...', fullScreen = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        fullScreen
          ? 'flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4'
          : 'flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16'
      }
    >
      <Loader2 className="h-7 w-7 animate-spin text-indigo-600" aria-hidden="true" />
      <p className="mt-2.5 text-xs font-medium text-slate-600 sm:text-sm">{message}</p>
    </div>
  )
}
