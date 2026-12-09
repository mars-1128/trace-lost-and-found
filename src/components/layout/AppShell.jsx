import { memo, useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  Bot,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileSearch,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import AlertBanner from '../ui/AlertBanner'

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/listings', label: 'Lost & Found Board', icon: Compass },
      { to: '/report-lost', label: 'Report Lost Item', icon: FileSearch },
      { to: '/report-found', label: 'Report Found Item', icon: PlusCircle },
    ],
  },
  {
    label: 'AI Detective',
    items: [
      { to: '/matches', label: 'Potential Matches', icon: Sparkles },
      { to: '/verification', label: 'Ownership Verification', icon: ShieldCheck },
      { to: '/recovery', label: 'Recovery Tracking', icon: PackageCheck },
      { to: '/agent-console', label: 'Agent Trace Panel', icon: Bot },
      { to: '/task-history', label: 'Task History', icon: History },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'User Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]

const SidebarContent = memo(function SidebarContent({ onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <Link
        to="/"
        onClick={onNavigate}
        className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-sm">
          <Search className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <span className="block text-base font-bold tracking-tight text-white">
            TRACE
          </span>
          <span className="block text-[11px] font-medium text-cyan-400">
            AI Lost &amp; Found Detective
          </span>
        </div>
      </Link>

      <nav aria-label="Main navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-xl bg-slate-900/90 p-3 ring-1 ring-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-200">
              <Activity className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              Session Status
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Authenticated
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
            Firebase Auth &amp; Firestore profile active.
          </p>
        </div>
      </div>
    </div>
  )
})

export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, profile, profileWarning, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!mobileOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const handleLogout = async () => {
    await logout()
    navigate('/auth', { replace: true })
  }

  const displayName = profile?.name || user?.displayName || user?.email || 'Account'

  return (
    <div className="flex min-h-screen bg-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="hidden items-center gap-2 text-xs font-medium text-slate-600 sm:flex">
              <ClipboardList className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <span>PromptWars X NI — PS 01 Campus Lost &amp; Found</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/report-lost"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              + Lost Item
            </Link>
            <Link
              to="/report-found"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
            >
              + Found Item
            </Link>
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
            </Link>
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:inline-flex"
                >
                  <User className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:text-sm"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:text-sm"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8">
          <AlertBanner variant="warning" message={profileWarning} className="mb-5" />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
