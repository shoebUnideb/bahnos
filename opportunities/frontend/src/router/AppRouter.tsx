import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import ProtectedRoute from './ProtectedRoute';
import AppLayout from '../components/layout/AppLayout';
import { NavHistoryProvider } from '../context/NavHistoryContext';
import ScrollToTop from '../components/ScrollToTop';

// Public pages
import LoginPage          from '../pages/auth/LoginPage';
import SignupPage         from '../pages/auth/SignupPage';
import AboutPage          from '../pages/AboutPage';
import AuthCallbackPage   from '../pages/auth/AuthCallbackPage';

// Opportunities pages
import OrgsPage            from '../pages/opportunities/OrgsPage';
import OrgProfilePage      from '../pages/opportunities/OrgProfilePage';
import PostingDetailPage   from '../pages/opportunities/PostingDetailPage';
import MyApplicationsPage  from '../pages/opportunities/MyApplicationsPage';
import NgoDashboardPage    from '../pages/opportunities/ngo/NgoDashboardPage';
import NgoApplicationsPage from '../pages/opportunities/ngo/NgoApplicationsPage';
import OrgApplyPage        from '../pages/opportunities/OrgApplyPage';
import OrgInvitePage       from '../pages/opportunities/OrgInvitePage';

// User pages
import UserDashboard      from '../pages/user/UserDashboard';
import UserProfilePage    from '../pages/user/UserProfilePage';
import ApplyAsOrgPage     from '../pages/user/ApplyAsOrgPage';

// Organisation pages
import OrganisationDashboard  from '../pages/organisation/OrganisationDashboard';
import OrganisationProfilePage from '../pages/organisation/OrganisationProfilePage';

// Admin pages
import AdminDashboard    from '../pages/admin/AdminDashboard';
import UserManagementPage from '../pages/admin/UserManagementPage';
import AdminSettingsPage from '../pages/admin/AdminSettingsPage';
import AuditLogPage      from '../pages/admin/AuditLogPage';
import AdminProfileEditPage from '../pages/admin/AdminProfileEditPage';
import OrgApplicationsAdminPage from '../pages/admin/OrgApplicationsAdminPage';

// Shared pages
import MessagesPage         from '../pages/shared/MessagesPage';
import PublicProfilePage    from '../pages/shared/PublicProfilePage';
import NotificationsPage    from '../pages/shared/NotificationsPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <ToastProvider>
          <NavHistoryProvider>
          <ScrollToTop />
          <Routes>
          {/* Public */}
          <Route path="/login"         element={<LoginPage />} />
          <Route path="/signup"        element={<SignupPage />} />
          <Route path="/about"         element={<AboutPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/org-apply"              element={<OrgApplyPage />} />
          <Route path="/org-invite/:token"      element={<OrgInvitePage />} />
          <Route path="/"              element={<Navigate to="/login" replace />} />

          {/* ── User routes ─────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['user']} />}>
            <Route element={<AppLayout />}>
              <Route path="/user/dashboard"      element={<UserDashboard />} />
              <Route path="/user/profile"        element={<UserProfilePage />} />
              <Route path="/user/apply-as-org"   element={<ApplyAsOrgPage />} />
            </Route>
          </Route>

          {/* ── Organisation routes ────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['organisation']} />}>
            <Route element={<AppLayout />}>
              <Route path="/organisation/dashboard"              element={<OrganisationDashboard />} />
              <Route path="/organisation/profile"                element={<OrganisationProfilePage />} />
              <Route path="/organisation/messages"               element={<MessagesPage />} />
              <Route path="/organisation/messages/:userId"       element={<MessagesPage />} />
            </Route>
          </Route>

          {/* ── Admin routes ───────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/dashboard"   element={<AdminDashboard />} />
              <Route path="/admin/users"       element={<UserManagementPage />} />
              <Route path="/admin/users/:userId" element={<UserManagementPage />} />
              <Route path="/admin/messages"    element={<MessagesPage />} />
              <Route path="/admin/messages/:userId" element={<MessagesPage />} />
              <Route path="/admin/settings"    element={<AdminSettingsPage />} />
              <Route path="/admin/audit-log"   element={<AuditLogPage />} />
              <Route path="/admin/profiles/:userId" element={<AdminProfileEditPage />} />
              <Route path="/admin/org-applications" element={<OrgApplicationsAdminPage />} />
            </Route>
          </Route>

          {/* ── Shared routes (all authenticated) ─── */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/messages"             element={<MessagesPage />} />
              <Route path="/messages/:userId"     element={<MessagesPage />} />
              <Route path="/notifications"        element={<NotificationsPage />} />
              <Route path="/profiles/:userId"    element={<PublicProfilePage />} />
            </Route>
          </Route>

          {/* ── Opportunities (auth required) ──────── */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/opportunities/orgs"             element={<OrgsPage />} />
              <Route path="/opportunities/orgs/:slug"       element={<OrgProfilePage />} />
              <Route path="/opportunities/postings/:id"     element={<PostingDetailPage />} />
              <Route path="/opportunities/my-applications"  element={<MyApplicationsPage />} />
              <Route path="/opportunities/ngo"              element={<NgoDashboardPage />} />
              <Route path="/opportunities/ngo/postings/new" element={<NgoDashboardPage />} />
              <Route path="/opportunities/applications/:postId" element={<NgoApplicationsPage />} />
            </Route>
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
          </NavHistoryProvider>
          </ToastProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
