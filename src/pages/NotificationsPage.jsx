import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Bell, CheckCheck, Loader2 } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import StatusBadge from '../components/ui/StatusBadge'
import { apiRequest } from '../lib/apiClient'

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/notifications')
      .then((data) => {
        if (!cancelled) {
          setNotifications(data.notifications || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load notifications.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const markRead = async (id) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' })
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      )
    } catch (err) {
      setError(err.message || 'Could not mark notification read.')
    }
  }

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' })
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    } catch (err) {
      setError(err.message || 'Could not mark all notifications read.')
    }
  }

  return (
    <div>
      <PageHeader
        badge="Agent 4 — Alerts"
        title="Notifications"
        subtitle="Real-time alerts when Gemini finds a potential match, an ownership challenge arrives, or a human approval gate is triggered."
        actions={
          notifications.some((n) => !n.read) && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-indigo-600" />
              Mark All Read
            </button>
          )
        }
      />

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          <p className="mt-2.5 text-xs font-medium text-slate-500">
            Loading Agent 4 notifications...
          </p>
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Match alerts, verification requests, and recovery status updates from Agent 4 will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                n.read
                  ? 'border-slate-200 bg-white'
                  : 'border-indigo-200 bg-indigo-50/40'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                  {!n.read && <StatusBadge variant="indigo">Unread</StatusBadge>}
                  <StatusBadge variant="slate">{n.type}</StatusBadge>
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.message}</p>
              </div>
              <div className="flex items-center gap-2">
                {n.relatedMatchId && (
                  <Link
                    to="/matches"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Inspect
                  </Link>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
