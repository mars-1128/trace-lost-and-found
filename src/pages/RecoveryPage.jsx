import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import StatusBadge from '../components/ui/StatusBadge'
import { apiRequest } from '../lib/apiClient'

const RECOVERY_STAGES = [
  '1. Potential Match Found',
  '2. Ownership Challenge Passed',
  '3. Human Approval Granted',
  '4. Campus Handoff Scheduled',
  '5. Recovered & Closed',
]

export default function RecoveryPage() {
  const [recoveries, setRecoveries] = useState([])
  const [locations, setLocations] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/recoveries')
      .then((data) => {
        if (!cancelled) {
          setRecoveries(data.recoveries || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load recovery records.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const handleAction = async (recoveryId, action) => {
    setBusyId(recoveryId)
    setError('')
    try {
      const res = await apiRequest(`/api/recoveries/${recoveryId}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          handoffLocation:
            locations[recoveryId] || 'Campus Student Center Security Desk',
        }),
      })
      setRecoveries((prev) =>
        prev.map((r) => (r.id === recoveryId ? res.recovery : r))
      )
    } catch (err) {
      setError(err.message || 'Could not update recovery status.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div>
      <PageHeader
        badge="Agent 4 — Guided Recovery"
        title="Recovery Tracking"
        subtitle="Follow every verified item through safe campus handoff. Contact & handoff details remain locked until explicit human approval."
      />

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          Guided Recovery Pipeline
        </div>
        <div className="grid gap-2.5 sm:grid-cols-5">
          {RECOVERY_STAGES.map((stage) => (
            <div
              key={stage}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span>{stage}</span>
            </div>
          ))}
        </div>
      </div>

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
            Loading recovery records...
          </p>
        </div>
      ) : recoveries.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No recoveries in progress"
          description="Once an ownership verification challenge is confirmed, guided recovery and human handoff approval will appear here."
        />
      ) : (
        <div className="space-y-4">
          {recoveries.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{rec.itemTitle}</h3>
                  <p className="text-xs text-slate-500">Recovery ID: {rec.id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    variant={
                      rec.stage === 'recovered'
                        ? 'emerald'
                        : rec.approvedByHuman
                          ? 'indigo'
                          : 'amber'
                    }
                  >
                    {rec.stage}
                  </StatusBadge>
                </div>
              </div>

              {!rec.approvedByHuman ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    Human Approval Required Before Sharing Safe Handoff Code
                  </p>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                    <input
                      type="text"
                      value={locations[rec.id] || 'Campus Student Center Security Desk'}
                      onChange={(e) =>
                        setLocations((prev) => ({ ...prev, [rec.id]: e.target.value }))
                      }
                      placeholder="Safe campus handoff spot"
                      className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === rec.id}
                      onClick={() => handleAction(rec.id, 'approve_handoff')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                    >
                      {busyId === rec.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      Approve Handoff
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:flex-row sm:items-center">
                  <div className="text-xs text-emerald-950">
                    <p className="font-semibold">
                      Safe Campus Handoff Location: {rec.handoffLocation}
                    </p>
                    <p className="mt-1">
                      Verification Code:{' '}
                      <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-emerald-800">
                        {rec.handoffCode}
                      </code>
                    </p>
                  </div>
                  {rec.stage !== 'recovered' && (
                    <button
                      type="button"
                      disabled={busyId === rec.id}
                      onClick={() => handleAction(rec.id, 'mark_recovered')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Item Recovered
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
