import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom'
import LandingPage from './LandingPage'
import AuthPage from './AuthPage'
import StatusPage from './StatusPage'
import AdminPage from './AdminPage'
import AdminElectionsPage from './AdminElectionPage'

function Home() {
  const navigate = useNavigate()
  return (
    <LandingPage
      onLogin={() => navigate('/auth?mode=login')}
      onRegister={() => navigate('/auth?mode=register')}
    />
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/elections" element={<AdminElectionsPage />} />
      </Routes>
    </BrowserRouter>
  )
}