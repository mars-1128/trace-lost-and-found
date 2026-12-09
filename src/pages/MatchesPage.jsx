import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  HelpCircle,
  ImageIcon,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import StatusBadge from '../components/ui/StatusBadge'
import EmptyState from '../components/ui/EmptyState'
import { apiRequest } from '../lib/apiClient'

export default function MatchesPage() {
  const navigate = useNavigate()
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [startingId, setStartingId] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/matches')
      .then((data) => {
        if (!cancelled) {
          setMatches(data.matches || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load potential matches.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const handleStartVerification = async (matchId) => {
    setStartingId(matchId)
    setError('')
    try {
      await apiRequest('/api/verifications', {
        method: 'POST',
        body: JSON.stringify({ matchId }),
      })
      navigate('/verification')
    } catch (err) {
      setError(err.message || 'Could not start ownership verification.')
    } finally {
      setStartingId('')
    }
  }

  return (
    <div>
      <PageHeader
        badge="Agent 2 — Intelligent Matching"
        title="Potential Matches & Visual Comparison"
        subtitle="Review AI-ranked candidate pairs comparing text descriptions, campus location, time window, and Gemini Vision visual attributes."
        actions={
          <Link
            to="/agent-console"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Bot className="h-4 w-4" />
            Run Matching Agent
          </Link>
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
            Loading AI matches &amp; signed visual comparisons...
          </p>
        </div>
      ) : matches.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No potential matches generated yet"
          description="Submit a lost or found item report to trigger multimodal Gemini matching against active campus items."
        />
      ) : (
        <div className="space-y-6">
          {matches.map((match) => (
            <div
              key={match.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl bg-indigo-600 px-3 py-1 text-sm font-bold text-white">
                    {match.score}% Match Score
                  </span>
                  <StatusBadge variant="cyan">{match.confidenceLabel}</StatusBadge>
                  <StatusBadge variant="slate">{match.status}</StatusBadge>
                </div>

                {match.status === 'pending_verification' && (
                  <button
                    type="button"
                    disabled={startingId === match.id}
                    onClick={() => handleStartVerification(match.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {startingId === match.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    Start Ownership Verification
                  </button>
                )}
              </div>

              {/* Side-by-Side Image & Item Comparison */}
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { label: 'Lost Report', snap: match.lostSnapshot, badge: 'rose' },
                  { label: 'Found Report', snap: match.foundSnapshot, badge: 'emerald' },
                ].map(({ label, snap, badge }) => (
                  <div
                    key={label}
                    className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    {snap?.signedImageUrl ? (
                      <img
                        src={snap.signedImageUrl}
                        alt={snap.title}
                        className="h-24 w-24 shrink-0 rounded-xl object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-200">
                        <ImageIcon className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-xs">
                      <StatusBadge variant={badge}>{label}</StatusBadge>
                      <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                        {snap?.title}
                      </h3>
                      <p className="mt-1 text-slate-600">
                        {snap?.location} • {snap?.date}
                      </p>
                      {snap?.aiAnalysis && (
                        <p className="mt-1.5 line-clamp-2 text-[11px] text-indigo-800">
                          AI: {snap.aiAnalysis.objectType} ({snap.aiAnalysis.primaryColor},{' '}
                          {snap.aiAnalysis.brandOrModel})
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Matching Reasons & Uncertain Points */}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl bg-emerald-50/70 p-4 text-xs">
                  <p className="mb-2 flex items-center gap-1.5 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Why TRACE Flagged This Possibility
                  </p>
                  <ul className="space-y-1 text-emerald-900">
                    {(match.matchingReasons || []).map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-amber-50/70 p-4 text-xs">
                  <p className="mb-2 flex items-center gap-1.5 font-semibold text-amber-900">
                    <HelpCircle className="h-4 w-4 text-amber-600" />
                    Uncertain / Unverified Points
                  </p>
                  <ul className="space-y-1 text-amber-900">
                    {(match.uncertainPoints || []).map((u, i) => (
                      <li key={i}>• {u}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
