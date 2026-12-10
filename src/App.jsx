import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import { roleHomePath } from './contexts/AuthContext';

const AboutUs = lazy(() => import('./pages/AboutUs'));
const Login = lazy(() => import('./pages/Login'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const VerifyOTP = lazy(() => import('./pages/VerifyOTP'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const SchoolDashboard = lazy(() => import('./pages/SchoolDashboard'));
const Students = lazy(() => import('./pages/Students'));
const StudentProfiles = lazy(() => import('./pages/StudentProfiles'));
const FinanceManagement = lazy(() => import('./pages/FinanceManagement'));
const Teachers = lazy(() => import('./pages/Teachers'));
const TeacherProfiles = lazy(() => import('./pages/TeacherProfiles'));
const Appraisals = lazy(() => import('./pages/Appraisals'));
const Notifications = lazy(() => import('./pages/Notifications'));
const BackupRestore = lazy(() => import('./pages/BackupRestore'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const RolePortal = lazy(() => import('./pages/RolePortal'));
const UserManagement = lazy(() => import('./pages/UserManagement'));

const PageTransition = ({ children }) => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
  }, []);
  return (
    <div className={`transition-all duration-200 ease-out ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
      {children}
    </div>
  );
};

const LoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
    <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
  </div>
);

const AdminRoute = ({ children }) => (
  <ProtectedRoute roles={['school_admin']}>
    {children}
  </ProtectedRoute>
);

const PortalRoute = () => (
  <ProtectedRoute roles={['school_admin', 'parent', 'employee', 'principal', 'accountant', 'receptionist']}>
    <PageTransition><RolePortal /></PageTransition>
  </ProtectedRoute>
);

const NotFound = () => (
  <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
    <div className="text-center">
      <p className="text-6xl font-bold text-[var(--accent)]">404</p>
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mt-3">Page not found</h1>
      <p className="text-[var(--text-secondary)] mt-2">The page you requested does not exist.</p>
      <Link to="/dashboard" className="inline-block mt-6 px-5 py-3 rounded-xl bg-[var(--accent)] text-white font-semibold">
        Back to dashboard
      </Link>
    </div>
  </div>
);

const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingFallback />;
  if (user) return <Navigate to={roleHomePath(user.role)} replace />;
  return <Navigate to="/login" replace />;
};

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <ToastProvider>
          <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
          <Router>
            <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
            <Suspense fallback={<LoadingFallback />}>
            <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/about-us" element={<PageTransition><AboutUs /></PageTransition>} />
            <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
            <Route path="/forgot-password" element={<PageTransition><ForgotPassword /></PageTransition>} />
            <Route path="/verify-otp" element={<PageTransition><VerifyOTP /></PageTransition>} />
            <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
            <Route path="/dashboard" element={
              <AdminRoute>
                <PageTransition><SchoolDashboard /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/students" element={
              <AdminRoute>
                <PageTransition><Students /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/student-profiles" element={
              <AdminRoute>
                <PageTransition><StudentProfiles /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/finance" element={
              <AdminRoute>
                <PageTransition><FinanceManagement /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/fee-management" element={
              <AdminRoute>
                <PageTransition><FinanceManagement /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/teachers" element={
              <AdminRoute>
                <PageTransition><Teachers /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/teacher-profiles" element={
              <AdminRoute>
                <PageTransition><TeacherProfiles /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/appraisals" element={
              <AdminRoute>
                <PageTransition><Appraisals /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/notifications" element={
              <AdminRoute>
                <PageTransition><Notifications /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/backups" element={
              <AdminRoute>
                <PageTransition><BackupRestore /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/reports" element={
              <AdminRoute>
                <PageTransition><Reports /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/settings" element={
              <AdminRoute>
                <PageTransition><Settings /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/users" element={
              <AdminRoute>
                <PageTransition><UserManagement /></PageTransition>
              </AdminRoute>
            } />
            <Route path="/parent-dashboard" element={<PortalRoute />} />
            <Route path="/staff-dashboard" element={<PortalRoute />} />
            <Route path="/portal" element={<PortalRoute />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </div>
        </Router>
        </ToastProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
