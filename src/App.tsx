import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {ErrorBoundary} from './components/ErrorBoundary';
import {ProtectedRoute} from './components/ProtectedRoute';
import {AuthProvider} from './context/AuthContext';
import {AdminPage} from './pages/AdminPage';
import {AnalyticsPage} from './pages/AnalyticsPage';
import {DashboardPage} from './pages/DashboardPage';
import {DocumentsPage} from './pages/DocumentsPage';
import {ForgotPasswordPage} from './pages/ForgotPasswordPage';
import {LandingPage} from './pages/LandingPage';
import {LoginPage} from './pages/LoginPage';
import {ProjectsPage} from './pages/ProjectsPage';
import {QualityPage} from './pages/QualityPage';
import {ServicePage} from './pages/ServicePage';
import {SettingsPage} from './pages/SettingsPage';
import {SupplyChainPage} from './pages/SupplyChainPage';
import {UserDashboardPage} from './pages/UserDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route
              path="/user-dashboard"
              element={
                <ProtectedRoute>
                  <UserDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute requiredPermission="dashboard">
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects"
              element={
                <ProtectedRoute requiredPermission="projects">
                  <ProjectsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quality"
              element={
                <ProtectedRoute requiredPermission="quality">
                  <QualityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/supply-chain"
              element={
                <ProtectedRoute requiredPermission="supply-chain">
                  <SupplyChainPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/service"
              element={
                <ProtectedRoute requiredPermission="service">
                  <ServicePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents"
              element={
                <ProtectedRoute requiredPermission="documents">
                  <DocumentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute requiredPermission="analytics">
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}
