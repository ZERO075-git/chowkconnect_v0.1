import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { PublicLayout } from './layouts/PublicLayout';
import { LandingPage } from './pages/LandingPage';

const lazyNamed = (importer, exportName) =>
  lazy(() => importer().then((mod) => ({ default: mod[exportName] })));

const AboutPage = lazyNamed(() => import('./pages/AboutPage'), 'AboutPage');
const HowItWorksPage = lazyNamed(() => import('./pages/HowItWorksPage'), 'HowItWorksPage');
const ContactPage = lazyNamed(() => import('./pages/ContactPage'), 'ContactPage');
const PrivacyPolicyPage = lazyNamed(() => import('./pages/PrivacyPolicyPage'), 'PrivacyPolicyPage');
const TermsPage = lazyNamed(() => import('./pages/TermsPage'), 'TermsPage');
const SettingsPage = lazyNamed(() => import('./pages/SettingsPage'), 'SettingsPage');

const LoginPage = lazyNamed(() => import('./pages/auth/LoginPage'), 'LoginPage');
const OtpVerifyPage = lazyNamed(() => import('./pages/auth/OtpVerifyPage'), 'OtpVerifyPage');
const NotificationsPage = lazyNamed(() => import('./pages/NotificationsPage'), 'NotificationsPage');
const RatingsPage = lazyNamed(() => import('./pages/RatingsPage'), 'RatingsPage');
const DisputesPage = lazyNamed(() => import('./pages/DisputesPage'), 'DisputesPage');
const ChatPage = lazyNamed(() => import('./pages/ChatPage'), 'ChatPage');
const ShopsPage = lazyNamed(() => import('./pages/ShopsPage'), 'ShopsPage');
const PublicWorkerProfilePage = lazyNamed(
  () => import('./pages/PublicWorkerProfilePage'),
  'PublicWorkerProfilePage'
);
const WorkerIdCardPage = lazyNamed(
  () => import('./pages/worker/WorkerIdCardPage'),
  'WorkerIdCardPage'
);

const WorkerDashboardPage = lazyNamed(
  () => import('./pages/worker/WorkerDashboardPage'),
  'WorkerDashboardPage'
);
const WorkerProfilePage = lazyNamed(
  () => import('./pages/worker/WorkerProfilePage'),
  'WorkerProfilePage'
);
const WorkerVerificationPage = lazyNamed(
  () => import('./pages/worker/WorkerVerificationPage'),
  'WorkerVerificationPage'
);
const NearbyJobsPage = lazyNamed(() => import('./pages/worker/NearbyJobsPage'), 'NearbyJobsPage');
const WorkerApplicationsPage = lazyNamed(
  () => import('./pages/worker/WorkerApplicationsPage'),
  'WorkerApplicationsPage'
);
const WorkerBookingsPage = lazyNamed(
  () => import('./pages/worker/WorkerBookingsPage'),
  'WorkerBookingsPage'
);
const WorkerEarningsPage = lazyNamed(
  () => import('./pages/worker/WorkerEarningsPage'),
  'WorkerEarningsPage'
);

const HirerDashboardPage = lazyNamed(
  () => import('./pages/hirer/HirerDashboardPage'),
  'HirerDashboardPage'
);
const HirerProfilePage = lazyNamed(
  () => import('./pages/hirer/HirerProfilePage'),
  'HirerProfilePage'
);
const PostJobPage = lazyNamed(() => import('./pages/hirer/PostJobPage'), 'PostJobPage');
const ManageJobsPage = lazyNamed(() => import('./pages/hirer/ManageJobsPage'), 'ManageJobsPage');
const JobApplicantsPage = lazyNamed(
  () => import('./pages/hirer/JobApplicantsPage'),
  'JobApplicantsPage'
);
const DiscoverWorkersPage = lazyNamed(
  () => import('./pages/hirer/DiscoverWorkersPage'),
  'DiscoverWorkersPage'
);
const HirerBookingsPage = lazyNamed(
  () => import('./pages/hirer/HirerBookingsPage'),
  'HirerBookingsPage'
);
const PaymentHistoryPage = lazyNamed(
  () => import('./pages/hirer/PaymentHistoryPage'),
  'PaymentHistoryPage'
);

const AdminDashboardPage = lazyNamed(
  () => import('./pages/admin/AdminDashboardPage'),
  'AdminDashboardPage'
);
const AdminWorkerVerificationPage = lazyNamed(
  () => import('./pages/admin/AdminWorkerVerificationPage'),
  'AdminWorkerVerificationPage'
);
const AdminUsersPage = lazyNamed(() => import('./pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminDisputesPage = lazyNamed(
  () => import('./pages/admin/AdminDisputesPage'),
  'AdminDisputesPage'
);
const AdminOperationsPage = lazyNamed(
  () => import('./pages/admin/AdminOperationsPage'),
  'AdminOperationsPage'
);

const PageLoader = () => (
  <div className="mx-auto max-w-4xl px-4 py-12">
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-52 rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-36 rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  </div>
);

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/how-it-works" element={<HowItWorksPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />

                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/verify-otp" element={<OtpVerifyPage />} />
                    <Route path="/shops" element={<ShopsPage />} />
                    <Route path="/workers/:id" element={<PublicWorkerProfilePage />} />
                    <Route path="/verify-card/:id" element={<WorkerIdCardPage />} />

                    <Route
                      path="/chat"
                      element={
                        <ProtectedRoute allowedRoles={['worker', 'hirer', 'admin']}>
                          <ChatPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="/notifications"
                      element={
                        <ProtectedRoute allowedRoles={['worker', 'hirer', 'admin']}>
                          <NotificationsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/ratings"
                      element={
                        <ProtectedRoute allowedRoles={['worker', 'hirer']}>
                          <RatingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/disputes"
                      element={
                        <ProtectedRoute allowedRoles={['worker', 'hirer']}>
                          <DisputesPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="/worker/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/profile"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerProfilePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/verification"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerVerificationPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/id-card"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerIdCardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/jobs"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <NearbyJobsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/applications"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerApplicationsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/bookings"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerBookingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker/earnings"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerEarningsPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="/hirer/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <HirerDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/profile"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <HirerProfilePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/post-job"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <PostJobPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/jobs"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <ManageJobsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/jobs/:id/applicants"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <JobApplicantsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/discover-workers"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <DiscoverWorkersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/bookings"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <HirerBookingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/hirer/payments"
                      element={
                        <ProtectedRoute allowedRoles={['hirer']}>
                          <PaymentHistoryPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="/admin/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/workers"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminWorkerVerificationPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/users"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminUsersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/disputes"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminDisputesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/operations"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminOperationsPage />
                        </ProtectedRoute>
                      }
                    />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
