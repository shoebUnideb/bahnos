import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { NavHistoryProvider } from '../context/NavHistoryContext';
import { AppErrorProvider } from '../context/AppErrorContext';
import ProtectedRoute from './ProtectedRoute';
import AppLayout from '../components/layout/AppLayout';
import ScrollToTop from '../components/ScrollToTop';
import WorkspaceShell from '../components/layout/WorkspaceShell';
import { ErrorBoundary } from '../components/ErrorBoundary';

// Public pages
import LoginPage          from '../pages/auth/LoginPage';
import SignupPage         from '../pages/auth/SignupPage';
import AboutPage          from '../pages/AboutPage';
import AuthCallbackPage   from '../pages/auth/AuthCallbackPage';

// Student pages
import StudentDashboard      from '../pages/student/StudentDashboard';
import StudentProfilePage    from '../pages/student/StudentProfilePage';

// Mentor pages
import MentorDashboard       from '../pages/mentor/MentorDashboard';
import MentorProfilePage     from '../pages/mentor/MentorProfilePage';

// Admin pages
import AdminDashboard    from '../pages/admin/AdminDashboard';
import UserManagementPage from '../pages/admin/UserManagementPage';
import AdminSettingsPage from '../pages/admin/AdminSettingsPage';

// Shared pages
import MarketplacePage      from '../pages/shared/MarketplacePage';
import ConversationPage     from '../pages/shared/ConversationPage';
import WorkspacesPage       from '../pages/shared/WorkspacesPage';
import WorkspaceDetailPage  from '../pages/shared/WorkspaceDetailPage';
import MessagesPage         from '../pages/shared/MessagesPage';
import FeedPage             from '../pages/shared/FeedPage';
import FeedPostDetailPage   from '../pages/shared/FeedPostDetailPage';
import PublicProfilePage    from '../pages/shared/PublicProfilePage';
import NotificationsPage    from '../pages/shared/NotificationsPage';

// Workspace mini-platform pages
import WorkspaceHome          from '../pages/workspace/WorkspaceHome';
import WorkspaceResourcesPage from '../pages/workspace/WorkspaceResourcesPage';
import WorkspaceMembersPage   from '../pages/workspace/WorkspaceMembersPage';
import WorkspaceTasksPage     from '../pages/workspace/WorkspaceTasksPage';
import WorkspaceChatPage      from '../pages/workspace/WorkspaceChatPage';
import WorkspaceSettingsPage    from '../pages/workspace/WorkspaceSettingsPage';
import WorkspaceTaskDetailPage  from '../pages/workspace/WorkspaceTaskDetailPage';
import WorkspaceGradebookPage   from '../pages/workspace/WorkspaceGradebookPage';
import WorkspaceOnboardingPage  from '../pages/workspace/WorkspaceOnboardingPage';
import WorkspaceCanvasPage      from '../pages/workspace/WorkspaceCanvasPage';
import WorkspacePostDetailPage  from '../pages/workspace/WorkspacePostDetailPage';

// State / error pages
import NotFoundPage         from '../pages/errors/NotFoundPage';
import ForbiddenPage        from '../pages/errors/ForbiddenPage';
import UnauthorizedPage     from '../pages/errors/UnauthorizedPage';
import SessionExpiredPage   from '../pages/errors/SessionExpiredPage';
import InvitationExpiredPage from '../pages/errors/InvitationExpiredPage';
import ComingSoonPage       from '../pages/errors/ComingSoonPage';

export default function AppRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ErrorBoundary>
        <AuthProvider>
          <ThemeProvider>
            <NavHistoryProvider>
              <AppErrorProvider>
                <ScrollToTop />
                <Routes>
                  {/* Public */}
                  <Route path="/login"              element={<LoginPage />} />
                  <Route path="/signup"             element={<SignupPage />} />
                  <Route path="/about"              element={<AboutPage />} />
                  <Route path="/auth/callback"      element={<AuthCallbackPage />} />
                  <Route path="/"                   element={<Navigate to="/login" replace />} />

                  {/* Standalone state pages (no auth required) */}
                  <Route path="/session-expired"    element={<SessionExpiredPage />} />
                  <Route path="/unauthorized"       element={<UnauthorizedPage />} />
                  <Route path="/forbidden"          element={<ForbiddenPage />} />
                  <Route path="/invitation-expired" element={<InvitationExpiredPage />} />
                  <Route path="/coming-soon"        element={<ComingSoonPage />} />

                  {/* ── Student routes ─────────────────────── */}
                  <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                    <Route element={<AppLayout />}>
                      <Route path="/student/dashboard"        element={<StudentDashboard />} />
                      <Route path="/student/profile"          element={<StudentProfilePage />} />
                    </Route>
                  </Route>

                  {/* ── Mentor routes ──────────────────────── */}
                  <Route element={<ProtectedRoute allowedRoles={['mentor']} />}>
                    <Route element={<AppLayout />}>
                      <Route path="/mentor/dashboard"              element={<MentorDashboard />} />
                      <Route path="/mentor/profile"                element={<MentorProfilePage />} />
                      <Route path="/mentor/messages"               element={<MessagesPage />} />
                    </Route>
                  </Route>

                  {/* ── Admin routes ───────────────────────── */}
                  <Route element={<ProtectedRoute allowedRoles={['superadmin']} />}>
                    <Route element={<AppLayout />}>
                      <Route path="/admin/dashboard"   element={<AdminDashboard />} />
                      <Route path="/admin/users"       element={<UserManagementPage />} />
                      <Route path="/admin/messages"    element={<MessagesPage />} />
                      <Route path="/admin/settings"    element={<AdminSettingsPage />} />
                    </Route>
                  </Route>

                  {/* ── Shared routes (all authenticated) ─── */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                      <Route path="/marketplace"          element={<MarketplacePage />} />
                      <Route path="/messages"             element={<MessagesPage />} />
                      <Route path="/messages/:userId"     element={<ConversationPage />} />
                      <Route path="/workspaces"           element={<WorkspacesPage />} />
                      <Route path="/workspaces/:id"       element={<WorkspaceDetailPage />} />
                      <Route path="/feed"                 element={<FeedPage />} />
                      <Route path="/feed/:postId"         element={<FeedPostDetailPage />} />
                      <Route path="/notifications"        element={<NotificationsPage />} />
                      <Route path="/profiles/:userId"    element={<PublicProfilePage />} />
                    </Route>
                  </Route>

                  {/* ── Workspace mini-platform (isolated shell, no AppLayout) ── */}
                  <Route element={<ProtectedRoute />}>
                    <Route path="/w/:slug" element={<WorkspaceShell />}>
                      <Route index element={<WorkspaceHome />} />
                      <Route path="resources" element={<WorkspaceResourcesPage />} />
                      <Route path="members"   element={<WorkspaceMembersPage />} />
                      <Route path="tasks"     element={<WorkspaceTasksPage />} />
                      <Route path="tasks/:taskId" element={<WorkspaceTaskDetailPage />} />
                      <Route path="gradebook" element={<WorkspaceGradebookPage />} />
                      <Route path="chat"        element={<WorkspaceChatPage />} />
                      <Route path="canvas"      element={<WorkspaceCanvasPage />} />
                      <Route path="settings"    element={<WorkspaceSettingsPage />} />
                      <Route path="submissions" element={<WorkspaceOnboardingPage />} />
                      <Route path="post/:postId" element={<WorkspacePostDetailPage />} />
                    </Route>
                  </Route>

                  {/* Catch-all → 404 */}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </AppErrorProvider>
            </NavHistoryProvider>
          </ThemeProvider>
        </AuthProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
