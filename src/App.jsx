import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from "react-router-dom"
import { useEffect } from "react"
import PublicLayout from "@/layouts/PublicLayout"
import HomePage from "@/pages/HomePage"
import LoginPage from "@/pages/LoginPage"
import NotFoundPage from "@/pages/NotFoundPage"
import BlogPage from "@/pages/BlogPage"
import BlogDetailPage from "@/pages/BlogDetailPage"
import FeedbackPage from "@/pages/FeedbackPage"

// Admin Pages
import AdminDashboard from "@/pages/admin/AdminDashboard"
import KelolaSiswa from "@/pages/admin/KelolaSiswa"
import JobsheetDashboard from "@/pages/admin/JobsheetDashboard"
import QualityControlDashboard from "@/pages/admin/QualityControlDashboard"
import LogbookSiswaDashboard from "@/pages/admin/LogbookSiswaDashboard"
import PasporSkillSiswaDashboard from "@/pages/admin/PasporSkillSiswaDashboard"
import KehadiranKinerjaSiswaDashboard from "@/pages/admin/KehadiranKinerjaSiswaDashboard"
import FeedbackPelangganDashboard from "@/pages/admin/FeedbackPelangganDashboard"
import BlogDashboard from "@/pages/admin/BlogDashboard"

// Siswa Pages
import StudentDashboard from "@/pages/siswa/StudentDashboard"
import StudentLogbookPage from "@/pages/siswa/StudentLogbookPage"
import StudentJobsheetPage from "@/pages/siswa/StudentJobsheetPage"
import StudentQcPage from "@/pages/siswa/StudentQcPage"
import StudentProfilePage from "@/pages/siswa/StudentProfilePage"

import ProtectedRoute from "@/components/ProtectedRoute"
import GuestRoute from "@/components/GuestRoute"
import { AuthProvider } from "@/context/AuthContext"

//simpan route setiap kali user navigasi
function RouteMemory() {
  const location = useLocation()

  useEffect(() => {
    const path = location.pathname

    // Simpan route yang dikunjungi, kecuali login dan home
    if (path === "/" || path.includes("/login")) return

    if (path.startsWith("/admin")) {
      localStorage.setItem("lastRoute_admin", path)
      return
    }
    if (path.startsWith("/siswa")) {
      localStorage.setItem("lastRoute_siswa", path)
      return
    }
  }, [location])

  return null
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogDetailPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route
          path="/login"
          element={
            <GuestRoute>
              <LoginPage />
            </GuestRoute>
          }
        />

        {/* 404 fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Admin Routes */}
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/kelola-siswa"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <KelolaSiswa />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/jobsheet"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <JobsheetDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/quality-control"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <QualityControlDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/jobsheet-siswa"
        element={<Navigate to="/admin/jobsheet" replace />}
      />

      <Route
        path="/admin/logbook-siswa"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <LogbookSiswaDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/paspor-skill-siswa"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <PasporSkillSiswaDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/kehadiran-kinerja-siswa"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <KehadiranKinerjaSiswaDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/feedback-pelanggan"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <FeedbackPelangganDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/blog"
        element={
          <ProtectedRoute requiredRole="ADMIN">
            <BlogDashboard />
          </ProtectedRoute>
        }
      />

      {/* Siswa Routes */}
      <Route
        path="/siswa/dashboard"
        element={
          <ProtectedRoute requiredRole="SISWA">
            <StudentDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/siswa/logbook"
        element={
          <ProtectedRoute requiredRole="SISWA">
            <StudentLogbookPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/siswa/jobsheet"
        element={
          <ProtectedRoute requiredRole="SISWA">
            <StudentJobsheetPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/siswa/qc"
        element={
          <ProtectedRoute requiredRole="SISWA">
            <StudentQcPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/siswa/profile"
        element={
          <ProtectedRoute requiredRole="SISWA">
            <StudentProfilePage />
          </ProtectedRoute>
        }
      />

      {/* Backward compatible student routes */}
      <Route path="/student/dashboard" element={<Navigate to="/siswa/dashboard" replace />} />
      <Route path="/student/logbook" element={<Navigate to="/siswa/logbook" replace />} />
      <Route path="/student/jobsheet" element={<Navigate to="/siswa/jobsheet" replace />} />
      <Route path="/student/qc" element={<Navigate to="/siswa/qc" replace />} />
      <Route path="/student/profile" element={<Navigate to="/siswa/profile" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <RouteMemory />
        <AppRoutes />
      </Router>
    </AuthProvider>
  )
}

export default App
