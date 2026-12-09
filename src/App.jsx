import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import ProtectedRoute from './components/auth/ProtectedRoute'
import LandingPage from './pages/LandingPage'
import AuthPage from './pages/AuthPage'
import DashboardPage from './pages/DashboardPage'
import ReportItemPage from './pages/ReportItemPage'
import ListingsPage from './pages/ListingsPage'
import MatchesPage from './pages/MatchesPage'
import VerificationPage from './pages/VerificationPage'
import NotificationsPage from './pages/NotificationsPage'
import RecoveryPage from './pages/RecoveryPage'
import AgentConsolePage from './pages/AgentConsolePage'
import {
  ProfilePage,
  SettingsPage,
  TaskHistoryPage,
} from './pages/AccountPages'

export default function App() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  )
}
