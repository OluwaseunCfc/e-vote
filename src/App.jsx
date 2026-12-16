import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import LandingPage from './LandingPage'
import AuthPage from './AuthPage'
import ResetPasswordPage from './ResetPasswordPage'
import AppLayout from './AppLayout'
import StatusPage from './StatusPage'
import DashboardPage from './DashboardPage'
import VotePage from './VotePage'
import ResultsPage from './ResultsPage'
import ProfilePage from './ProfilePage'
import AdminPage from './AdminPage'
import AdminElectionsPage from './AdminElectionsPage'

function Home() {
  const navigate = useNavigate()
  return (
    <LandingPage
      onLogin={() => navigate('/auth?mode=login')}
      onRegister={() => navigate('/auth?mode=register')}
    />
  )
}

// After login: admin goes to /admin, approved voters to the dashboard, everyone else sees their status
function StatusRouter() {
  const [target, setTarget] = useState(null)

  useEffect(() => {
    async function check() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return setTarget('status')

      const { data: isAdmin } = await supabase.rpc('is_admin')
      if (isAdmin) return setTarget('admin')

      const { data } = await supabase
        .from('profiles')
        .select('status')
        .eq('id', session.user.id)
        .single()
      setTarget(data?.status === 'approved' ? 'dashboard' : 'status')
    }
    check()
  }, [])

  if (!target) return <p className="p-8">Loading...</p>
  if (target === 'admin') return <Navigate to="/admin" replace />
  if (target === 'dashboard') return <Navigate to="/dashboard" replace />
  return <StatusPage />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<AppLayout />}>
          <Route path="/status" element={<StatusRouter />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/vote/:id" element={<VotePage />} />
          <Route path="/results/:id" element={<ResultsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/elections" element={<AdminElectionsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}