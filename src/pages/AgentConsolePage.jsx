import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Edit3,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import StatusBadge from '../components/ui/StatusBadge'
import AlertBanner from '../components/ui/AlertBanner'
import { apiRequest } from '../lib/apiClient'

const DEFAULT_PLAN = [
  'Inspect my active lost and found reports in Firestore',
  'Retrieve private Supabase image and extract visual features with Gemini Vision if needed',
  'Search opposite-type campus reports and broaden search if zero candidates match',
  'Score multimodal matches and pause for human approval before sharing handoff details',
]

const PHASE_BADGES = {
  PLAN: 'indigo',
  TOOL_CALL: 'cyan',
  OBSERVATION: 'slate',
  REPLAN: 'amber',
  APPROVAL: 'amber',
  RESULT: 'emerald',
}

export default function AgentConsolePage() {
  const [goal, setGoal] = useState(
    'Inspect my reported items, analyze any uploaded image, and search matching campus reports.'
  )
  const [planSteps, setPlanSteps] = useState(DEFAULT_PLAN)
  const [newStep, setNewStep] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [runResult, setRunResult] = useState(null)
  const [approvalStatus, setApprovalStatus] = useState('')

  const handleAddStep = () => {
    const trimmed = newStep.trim()
    if (!trimmed) return
    setPlanSteps([...planSteps, trimmed])
    setNewStep('')
  }

  const handleStepChange = (index, value) => {
    setPlanSteps(planSteps.map((step, i) => (i === index ? value : step)))
  }

  const handleRemoveStep = (index) => {
    setPlanSteps(planSteps.filter((_, i) => i !== index))
  }

  const handleRunGoal = async (e) => {
    e.preventDefault()
    setError('')
    setApprovalStatus('')
    if (goal.trim().length < 5) {
      setError('Please enter a clear detective goal (at least 5 characters).')
      return
    }

    setRunning(true)
    try {
      const res = await apiRequest('/api/agent/run', {
        method: 'POST',
        body: JSON.stringify({
          goal: goal.trim(),
          planSteps,
        }),
      })
      setRunResult(res)
    } catch (err) {
      setError(err.message || 'Agent orchestration failed.')
    } finally {
      setRunning(false)
    }
  }

  const handleApproveGate = async (recoveryId) => {
    try {
      await apiRequest(`/api/recoveries/${recoveryId}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'approve_handoff',
          handoffLocation: 'Campus Student Center Security Desk',
        }),
      })
      setApprovalStatus('Human approval recorded! Safe handoff scheduled in Recovery Tracking.')
    } catch (err) {
      setError(err.message || 'Could not approve handoff.')
    }
  }

  return (
    <div>
      <PageHeader
        badge="Transparent Multi-Agent Loop"
        title="Agent Execution Trace Panel"
        subtitle="Execute real Gemini function-calling detective runs: User Goal → Editable Plan → Tool Selection → Execution → Observation → Replanning → Human Approval → Result."
        actions={
          <StatusBadge variant={running ? 'amber' : runResult ? 'emerald' : 'cyan'} dot>
            {running ? 'Running Tools...' : runResult ? `Task ${runResult.status}` : 'Ready'}
          </StatusBadge>
        }
      />

      <AlertBanner variant="error" message={error} className="mb-5" />

      <form
        onSubmit={handleRunGoal}
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <label htmlFor="agent-goal-input" className="mb-2 block text-sm font-semibold text-slate-900">
          Submit Detective Goal
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="agent-goal-input"
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g., Inspect my reported lost wallet and check for matching found reports"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {running ? 'Investigating...' : 'Start Investigation'}
          </button>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Editable Plan */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Edit3 className="h-4 w-4 text-indigo-600" />
              Editable Execution Plan
            </h2>
            <span className="text-xs text-slate-500">{planSteps.length} steps</span>
          </div>

          <ol className="space-y-2.5">
            {planSteps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
              >
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                  {index + 1}
                </span>
                <label htmlFor={`plan-step-${index}`} className="sr-only">
                  Plan step {index + 1}
                </label>
                <input
                  id={`plan-step-${index}`}
                  type="text"
                  value={step}
                  onChange={(e) => handleStepChange(index, e.target.value)}
                  className="flex-1 bg-transparent text-xs leading-relaxed text-slate-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveStep(index)}
                  aria-label="Remove plan step"
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-4 flex gap-2">
            <label htmlFor="new-plan-step" className="sr-only">
              Add custom investigation step
            </label>
            <input
              id="new-plan-step"
              type="text"
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              placeholder="Add custom investigation step..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddStep}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        {/* Live Trace Output */}
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Terminal className="h-4 w-4 text-cyan-600" />
                Live Tool Execution &amp; Reasoning Trace
              </h2>
              {runResult && (
                <StatusBadge variant="indigo">{runResult.logs?.length || 0} Steps Logged</StatusBadge>
              )}
            </div>

            {!runResult && !running && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Click <strong>Start Investigation</strong> to run Gemini native function calling against your live Firestore &amp; Supabase data.
              </div>
            )}

            {running && (
              <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-800">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Gemini orchestrator is selecting and executing real backend tools...
              </div>
            )}

            {runResult?.logs && (
              <div className="space-y-3 text-xs">
                {runResult.logs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        {log.phase === 'REPLAN' ? (
                          <RefreshCw className="h-3.5 w-3.5 text-amber-600" />
                        ) : log.phase === 'TOOL_CALL' ? (
                          <Wrench className="h-3.5 w-3.5 text-cyan-600" />
                        ) : (
                          <Bot className="h-3.5 w-3.5 text-indigo-600" />
                        )}
                        {log.agentName}
                        {log.toolName && (
                          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-indigo-700">
                            {log.toolName}
                          </code>
                        )}
                      </span>
                      <StatusBadge variant={PHASE_BADGES[log.phase] || 'slate'}>
                        {log.phase}
                      </StatusBadge>
                    </div>
                    <p className="mt-1.5 text-slate-700">{log.summary}</p>
                    {log.toolInputSafe && (
                      <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2 text-[11px] text-cyan-200">
                        Input: {JSON.stringify(log.toolInputSafe)}
                      </pre>
                    )}
                    {log.toolOutputSafe && (
                      <pre className="mt-1.5 max-h-40 overflow-auto rounded-lg bg-slate-900 p-2 text-[11px] text-emerald-200">
                        Output: {JSON.stringify(log.toolOutputSafe, null, 2)}
                      </pre>
                    )}
                    {log.error && (
                      <p className="mt-1.5 font-medium text-rose-700">Error: {log.error}</p>
                    )}
                  </div>
                ))}

                {runResult.pendingApproval && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        Human Approval Gate Triggered
                      </span>
                      <StatusBadge variant="amber">Action Required</StatusBadge>
                    </div>
                    <p className="mt-1 text-amber-900">
                      Item: <strong>{runResult.pendingApproval.itemTitle}</strong> —{' '}
                      {runResult.pendingApproval.reason}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleApproveGate(runResult.pendingApproval.recoveryId)
                        }
                        className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Approve Safe Handoff
                      </button>
                      <Link
                        to="/recovery"
                        className="rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Open Recovery Tracking
                      </Link>
                    </div>
                    {approvalStatus && (
                      <p className="mt-2 font-medium text-emerald-800">{approvalStatus}</p>
                    )}
                  </div>
                )}

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Final Result
                  </div>
                  <p className="mt-1 whitespace-pre-line text-emerald-900">
                    {runResult.finalSummary}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            Every run is authenticated via Firebase ID Token and saved to Firestore `agentTasks` &amp; `agentActivityLogs`.
          </div>
        </div>
      </div>
    </div>
  )
}
