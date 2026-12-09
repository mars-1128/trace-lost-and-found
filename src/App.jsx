import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import ProtectedRoute from './components/auth/ProtectedRoute'
import LoadingState from './components/ui/LoadingState'
import LandingPage from './pages/LandingPage'

const AuthPage = lazy(() => import('./pages/AuthPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ReportItemPage = lazy(() => import('./pages/ReportItemPage'))
const ListingsPage = lazy(() => import('./pages/ListingsPage'))
const MatchesPage = lazy(() => import('./pages/MatchesPage'))
const VerificationPage = lazy(() => import('./pages/VerificationPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const RecoveryPage = lazy(() => import('./pages/RecoveryPage'))
const AgentConsolePage = lazy(() => import('./pages/AgentConsolePage'))
const TaskHistoryPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.TaskHistoryPage }))
)
const ProfilePage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.ProfilePage }))
)
const SettingsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.SettingsPage }))
)

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingState fullScreen message="Loading TRACE view..." />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/listings" element={<ListingsPage />} />
              <Route path="/report-lost" element={<ReportItemPage mode="lost" />} />
              <Route path="/report-found" element={<ReportItemPage mode="found" />} />
              <Route path="/matches" element={<MatchesPage />} />
              <Route path="/verification" element={<VerificationPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/recovery" element={<RecoveryPage />} />
              <Route path="/agent-console" element={<AgentConsolePage />} />
              <Route path="/task-history" element={<TaskHistoryPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
