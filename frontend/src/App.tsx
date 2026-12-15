import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import ProjectDetail from './pages/ProjectDetail'
import Tasks from './pages/Tasks'
import Team from './pages/Team'
import Calendar from './pages/Calendar'
import Settings from './pages/Settings'
import NewProject from './pages/NewProject'
import Auth from './pages/Auth'
import { GuestRoute, ProtectedRoute } from './auth/ProtectedRoute'

function NotFound() {
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-8 text-center">
      <h1 className="text-xl font-semibold text-neutral-900">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-sm text-neutral-500">Alamat yang dibuka tidak tersedia.</p>
    </section>
  )
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={(
          <GuestRoute>
            <Auth />
          </GuestRoute>
        )}
      />
      <Route
        path="/register"
        element={(
          <GuestRoute>
            <Auth />
          </GuestRoute>
        )}
      />
      <Route
        path="/forgot-password"
        element={(
          <GuestRoute>
            <Auth />
          </GuestRoute>
        )}
      />
      <Route
        path="/reset-password"
        element={(
          <GuestRoute>
            <Auth />
          </GuestRoute>
        )}
      />
      <Route
        path="/"
        element={(
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        )}
      >
        <Route index element={<Dashboard />} />
        <Route path="project/new" element={<NewProject />} />
        <Route path="project/:id" element={<ProjectDetail />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="team" element={<Team />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}