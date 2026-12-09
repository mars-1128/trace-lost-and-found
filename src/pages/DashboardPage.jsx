import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bot,
  FileSearch,
  Loader2,
  PackageCheck,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import StatusBadge from '../components/ui/StatusBadge'
import EmptyState from '../components/ui/EmptyState'
import { AGENT_ROSTER } from '../constants/campusData'
import { apiRequest } from '../lib/apiClient'

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiRequest('/api/dashboard')
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [])

  const metrics = data?.metrics || {
    activeLostCount: 0,
    activeFoundCount: 0,
    potentialMatchesCount: 0,
    recoveredCount: 0,
    unreadNotificationsCount: 0,
  }

  const metricCards = [
    { label: 'Active Lost Reports', value: metrics.activeLostCount, icon: FileSearch },
    { label: 'Active Found Reports', value: metrics.activeFoundCount, icon: PlusCircle },
    { label: 'Your Potential Matches', value: metrics.potentialMatchesCount, icon: Sparkles },
    { label: 'Items Recovered', value: metrics.recoveredCount, icon: PackageCheck },
  ]

  return (
    <div>
      <PageHeader
        badge="Campus Command Center"
        title="TRACE Dashboard"
        subtitle="Monitor lost & found reports, Gemini Vision image extraction, AI match candidates, and active detective agent runs."
        actions={
          <>
            <Link
              to="/report-lost"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Report Lost Item
            </Link>
            <Link
              to="/report-found"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              Report Found Item
            </Link>
          </>
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{label}</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {loading ? '—' : value}
            </p>
            <p className="mt-1 text-xs text-slate-500">Live Firestore count</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Match &amp; Agent Activity
              </h2>
              <StatusBadge variant="emerald" dot>
                Connected to Firestore
              </StatusBadge>
            </div>

            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : data?.recentMatches?.length > 0 ? (
              <div className="space-y-3">
                {data.recentMatches.map((m) => (
                  <Link
                    key={m.id}
                    to="/matches"
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:border-indigo-300"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {m.lostSnapshot?.title} ↔ {m.foundSnapshot?.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {m.confidenceLabel} • {m.status}
                      </p>
                    </div>
                    <StatusBadge variant="indigo">{m.score}%</StatusBadge>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Sparkles}
                title="No matches yet for your account"
                description="Report a lost or found item with a photograph, or open the Agent Trace Console to start an investigation."
                action={
                  <Link
                    to="/agent-console"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    <Bot className="h-4 w-4" />
                    Open Agent Trace Console
                  </Link>
                }
              />
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Multi-Agent Architecture
              </h2>
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            </div>
            <div className="space-y-3">
              {AGENT_ROSTER.map((agent) => (
                <div
                  key={agent.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {agent.shortName}
                    </span>
                    <StatusBadge variant={agent.badgeColor}>Active</StatusBadge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {agent.role}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
