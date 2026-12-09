import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Eye,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { AGENT_ROSTER } from '../constants/campusData'

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload Photo & Report',
    desc: 'Submit a lost or found item with natural language details and an image stored privately in Supabase Storage.',
    icon: Camera,
  },
  {
    step: '02',
    title: 'Gemini Vision Extraction',
    desc: 'Our backend retrieves the stored image and uses Gemini Vision to extract color, brand, shape, patterns, and text.',
    icon: Eye,
  },
  {
    step: '03',
    title: 'Multimodal AI Matching',
    desc: 'Agent 2 compares text descriptions and visual features across Firestore records with clear confidence explanations.',
    icon: Sparkles,
  },
  {
    step: '04',
    title: 'Safe Verification & Recovery',
    desc: 'Agent 3 verifies secret ownership clues without leaking private details, then Agent 4 requests human approval for handoff.',
    icon: ShieldCheck,
  },
]

export default function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">
                TRACE
              </span>
              <span className="ml-2 hidden rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300 ring-1 ring-indigo-500/30 sm:inline-block">
                PromptWars X NI
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:text-white"
            >
              Open Workspace
            </Link>
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24">
        <div className="mx-auto max-w-5xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-cyan-300 ring-1 ring-slate-800">
            <Bot className="h-4 w-4" />
            Multi-Agent AI Lost &amp; Found Detective • Campus Edition
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Reuniting campus belongings with{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              explainable visual AI
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Stop scrolling through messy group chats and notice boards. TRACE combines
            private image analysis, multimodal agent reasoning, and zero-leak ownership
            verification to recover lost items safely.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/report-lost"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500"
            >
              Report a Lost Item
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/report-found"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white ring-1 ring-slate-700 hover:bg-slate-800"
            >
              Report a Found Item
            </Link>
            <Link
              to="/agent-console"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3.5 text-sm font-medium text-cyan-300 hover:bg-slate-900"
            >
              Inspect Agent Trace
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              Private Supabase Storage + Signed URLs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
              Backend-Protected Gemini Vision API
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
              Human-in-the-Loop Recovery Approval
            </span>
          </div>
        </div>
      </section>

      {/* Workflow Steps */}
      <section className="border-t border-slate-800/80 bg-slate-900/40 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              How TRACE Investigates Every Case
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              From private image upload to verified campus handoff
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map(({ step, title, desc, icon: Icon }) => (
              <div
                key={step}
                className="rounded-2xl border border-slate-800 bg-slate-950/80 p-6"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    STEP {step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 Agents Roster */}
      <section className="border-t border-slate-800/80 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                Four Coordinated Detective Agents
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Real tool calls, visible observations, replanning, and human approval gates.
              </p>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 hover:text-cyan-300"
            >
              Go to Dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {AGENT_ROSTER.map((agent) => (
              <div
                key={agent.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
              >
                <div className="flex items-center gap-2.5">
                  <Bot className="h-5 w-5 text-cyan-400" />
                  <h3 className="text-base font-semibold text-white">{agent.name}</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  {agent.role}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
