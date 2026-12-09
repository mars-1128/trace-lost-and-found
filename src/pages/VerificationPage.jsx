import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import StatusBadge from '../components/ui/StatusBadge'
import { apiRequest } from '../lib/apiClient'

export default function VerificationPage() {
  const navigate = useNavigate()
  const [verifications, setVerifications] = useState([])
  const [answersByVerId, setAnswersByVerId] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/verifications')
      .then((data) => {
        if (!cancelled) {
          setVerifications(data.verifications || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load verification requests.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const handleAnswerChange = (verId, qId, value) => {
    setAnswersByVerId((prev) => ({
      ...prev,
      [verId]: { ...(prev[verId] || {}), [qId]: value },
    }))
  }

  const handleSubmitAnswers = async (ver) => {
    const map = answersByVerId[ver.id] || {}
    const answers = (ver.questions || []).map((q) => ({
      questionId: q.id,
      answer: (map[q.id] || '').trim(),
    }))
    if (answers.some((a) => !a.answer)) {
      setError('Please answer all verification questions before submitting.')
      return
    }

    setBusyId(ver.id)
    setError('')
    try {
      const res = await apiRequest(`/api/verifications/${ver.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      })
      setVerifications((prev) =>
        prev.map((item) => (item.id === ver.id ? res.verification : item))
      )
    } catch (err) {
      setError(err.message || 'Failed to submit verification answers.')
    } finally {
      setBusyId('')
    }
  }

  const handleConfirm = async (verId, approved) => {
    setBusyId(verId)
    setError('')
    try {
      const res = await apiRequest(`/api/verifications/${verId}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ approved }),
      })
      setVerifications((prev) =>
        prev.map((item) => (item.id === verId ? res.verification : item))
      )
      if (approved) {
        navigate('/recovery')
      }
    } catch (err) {
      setError(err.message || 'Could not confirm verification decision.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div>
      <PageHeader
        badge="Agent 3 — Ownership Verification"
        title="Ownership Verification Challenges"
        subtitle="Verify true ownership using targeted questions generated from private clues—without exposing sensitive details from the other user's report."
        actions={
          <StatusBadge variant="emerald">
            <Lock className="h-3 w-3" /> Zero-Leak Clue Protection
          </StatusBadge>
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
            Loading ownership challenges...
          </p>
        </div>
      ) : verifications.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No active verification challenges"
          description="When you start verification on a potential match, Agent 3 generates private ownership questions here."
        />
      ) : (
        <div className="space-y-5">
          {verifications.map((ver) => (
            <div
              key={ver.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{ver.itemTitle}</h2>
                  <p className="text-xs text-slate-500">Match ID: {ver.matchId}</p>
                </div>
                <div className="flex items-center gap-2">
                  {ver.evaluationScore !== null && (
                    <StatusBadge
                      variant={
                        ver.verdict === 'passed'
                          ? 'emerald'
                          : ver.verdict === 'needs_review'
                            ? 'amber'
                            : 'rose'
                      }
                    >
                      AI Evaluation: {ver.evaluationScore}% ({ver.verdict})
                    </StatusBadge>
                  )}
                  <StatusBadge variant="indigo">{ver.status}</StatusBadge>
                </div>
              </div>

              {/* Questions */}
              <div className="space-y-3">
                {(ver.questions || []).map((q, idx) => {
                  const submittedAnswer = ver.answers?.find((a) => a.questionId === q.id)?.answer
                  return (
                    <div key={q.id} className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold text-slate-800">
                        Q{idx + 1}. {q.prompt}
                      </p>
                      {ver.status === 'awaiting_answers' ? (
                        <input
                          type="text"
                          value={answersByVerId[ver.id]?.[q.id] || ''}
                          onChange={(e) => handleAnswerChange(ver.id, q.id, e.target.value)}
                          placeholder="Enter your private ownership answer..."
                          className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-600">
                          <span className="font-semibold">Submitted:</span>{' '}
                          {submittedAnswer || '—'}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              {ver.evaluationReasoning && (
                <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-xs text-indigo-900">
                  <span className="font-semibold">Agent 3 Assessment:</span>{' '}
                  {ver.evaluationReasoning}
                </div>
              )}

              <div className="mt-4 flex flex-wrap justify-end gap-2.5">
                {ver.status === 'awaiting_answers' && (
                  <button
                    type="button"
                    disabled={busyId === ver.id}
                    onClick={() => handleSubmitAnswers(ver)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {busyId === ver.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Submit Verification Answers
                  </button>
                )}

                {ver.status !== 'awaiting_answers' &&
                  ver.status !== 'confirmed' &&
                  ver.status !== 'rejected' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === ver.id}
                        onClick={() => handleConfirm(ver.id, false)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject Claim
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ver.id}
                        onClick={() => handleConfirm(ver.id, true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm Ownership &amp; Proceed to Recovery
                      </button>
                    </>
                  )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
