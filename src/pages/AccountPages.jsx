import { useEffect, useState } from 'react'
import { CheckCircle2, History, Loader2, Save, Settings, Shield, User } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import StatusBadge from '../components/ui/StatusBadge'
import { useAuth } from '../context/useAuth'
import { apiRequest } from '../lib/apiClient'

export function TaskHistoryPage() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedLogs, setSelectedLogs] = useState(null)

  useEffect(() => {
    apiRequest('/api/agent/tasks')
      .then((res) => setTasks(res.tasks || []))
      .catch(() => setTasks([]))
      .finally(() => setLoading(false))
  }, [])

  const inspectTask = async (taskId) => {
    try {
      const res = await apiRequest(`/api/agent/tasks/${taskId}`)
      setSelectedLogs({ taskId, logs: res.logs || [] })
    } catch {
      setSelectedLogs(null)
    }
  }

  return (
    <div>
      <PageHeader
        badge="Audit Log"
        title="Agent Task History"
        subtitle="Review past detective runs, tools executed, replanning events, and human approval decisions."
      />
      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={History}
          title="No completed agent tasks yet"
          description="Every goal executed in the Agent Trace Panel or item report submission will appear here."
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{task.goal}</h3>
                  <p className="mt-1 text-xs text-slate-600">{task.finalSummary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge variant="indigo">{task.status}</StatusBadge>
                  <button
                    type="button"
                    onClick={() => inspectTask(task.id)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View Trace
                  </button>
                </div>
              </div>

              {selectedLogs?.taskId === task.id && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
                  {selectedLogs.logs.map((log, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-50 p-2.5">
                      <span className="font-semibold text-slate-900">
                        [{log.phase}] {log.agentName}
                      </span>{' '}
                      — {log.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ProfileForm({ initialName, initialCampusId, initialDepartment, onSave }) {
  const [name, setName] = useState(initialName)
  const [campusId, setCampusId] = useState(initialCampusId)
  const [department, setDepartment] = useState(initialDepartment)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const handleSave = async (e) => {
    e.preventDefault()
    setFeedback({ type: '', text: '' })
    if (name.trim().length < 2) {
      setFeedback({ type: 'error', text: 'Full name must be at least 2 characters.' })
      return
    }

    setSaving(true)
    try {
      await onSave({
        name: name.trim(),
        campusId: campusId.trim(),
        department: department.trim(),
      })
      setFeedback({ type: 'success', text: 'Profile saved to Firestore.' })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Failed to save profile.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
    >
      <h3 className="text-sm font-semibold text-slate-900">Edit Campus Details</h3>

      {feedback.text && (
        <div
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Full Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Campus Roll / ID
          </label>
          <input
            type="text"
            value={campusId}
            onChange={(e) => setCampusId(e.target.value)}
            placeholder="e.g., 2026CS104"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Department
          </label>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g., Computer Science & Engineering"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save Profile
      </button>
    </form>
  )
}

export function ProfilePage() {
  const { user, profile, updateUserProfile } = useAuth()
  const formKey = `${user?.uid || 'anon'}-${profile?.updatedAt || 'init'}`

  return (
    <div className="max-w-3xl">
      <PageHeader
        badge="Campus Identity"
        title="User Profile"
        subtitle="Manage your verified campus profile stored in Cloud Firestore."
      />

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <User className="h-7 w-7" />
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {profile?.name || user?.displayName || 'Campus User'}
              </h2>
              <StatusBadge variant="emerald" dot>
                Verified Firebase Session
              </StatusBadge>
            </div>
            <p className="mt-1 text-sm text-slate-600">{user?.email}</p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
              UID: {user?.uid}
            </p>
          </div>
        </div>
      </div>

      <ProfileForm
        key={formKey}
        initialName={profile?.name || user?.displayName || ''}
        initialCampusId={profile?.campusId || ''}
        initialDepartment={profile?.department || ''}
        onSave={updateUserProfile}
      />
    </div>
  )
}

export function SettingsPage() {
  const { profile, updateUserProfile } = useAuth()
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')

  const matchAlerts = profile?.notificationPrefs?.matchAlerts ?? true
  const requireApproval = profile?.notificationPrefs?.requireHumanApproval ?? true

  const persistPrefs = async (nextAlerts, nextApproval) => {
    setSaving(true)
    setSavedMsg('')
    try {
      await updateUserProfile({
        notificationPrefs: {
          matchAlerts: nextAlerts,
          requireHumanApproval: nextApproval,
        },
      })
      setSavedMsg('Preferences synced to Firestore.')
    } catch (error) {
      setSavedMsg(error.message || 'Could not save preferences.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        badge="Preferences & Safety"
        title="Settings"
        subtitle="Configure match notifications, privacy safeguards, and human-in-the-loop recovery rules."
      />

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Settings className="h-4 w-4 text-indigo-600" />
              Match &amp; Verification Notifications
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Alert me in-app whenever Agent 2 finds a candidate match above 60% confidence.
            </p>
          </div>
          <input
            type="checkbox"
            disabled={saving}
            checked={matchAlerts}
            onChange={(e) => persistPrefs(e.target.checked, requireApproval)}
            className="h-4 w-4 accent-indigo-600"
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Shield className="h-4 w-4 text-emerald-600" />
              Require Human Approval Before Sharing Contact Info
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Agent 4 must always pause and ask for confirmation before revealing handoff details.
            </p>
          </div>
          <input
            type="checkbox"
            disabled={saving}
            checked={requireApproval}
            onChange={(e) => persistPrefs(matchAlerts, e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
        </div>

        {savedMsg && (
          <p className="pt-2 text-xs font-medium text-indigo-700">{savedMsg}</p>
        )}
      </div>
    </div>
  )
}
