import React, { Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AppLayout } from '../components/layout/AppLayout';
import { Loader2 } from 'lucide-react';

// Route-level code splitting with React.lazy
const LoginPage = React.lazy(() => import('../pages/auth/LoginPage').then(m => ({ default: m.LoginPage })));
const OAuthCallbackPage = React.lazy(() => import('../pages/auth/OAuthCallbackPage').then(m => ({ default: m.OAuthCallbackPage })));
const PendingApprovalPage = React.lazy(() => import('../pages/auth/PendingApprovalPage').then(m => ({ default: m.PendingApprovalPage })));
const SuspendedPage = React.lazy(() => import('../pages/auth/SuspendedPage').then(m => ({ default: m.SuspendedPage })));
const RejectedPage = React.lazy(() => import('../pages/auth/RejectedPage').then(m => ({ default: m.RejectedPage })));
const UnauthorizedPage = React.lazy(() => import('../pages/auth/UnauthorizedPage').then(m => ({ default: m.UnauthorizedPage })));

const MemberDashboardPage = React.lazy(() => import('../pages/member/MemberDashboardPage').then(m => ({ default: m.MemberDashboardPage })));
const ActiveRosterPage = React.lazy(() => import('../pages/member/ActiveRosterPage').then(m => ({ default: m.ActiveRosterPage })));
const EpcrPage = React.lazy(() => import('../pages/member/EpcrPage').then(m => ({ default: m.EpcrPage })));
const LoaPage = React.lazy(() => import('../pages/member/LoaPage').then(m => ({ default: m.LoaPage })));
const SopReferencePage = React.lazy(() => import('../pages/member/SopReferencePage').then(m => ({ default: m.SopReferencePage })));
const AttendanceRecordsPage = React.lazy(() => import('../pages/member/AttendanceRecordsPage').then(m => ({ default: m.AttendanceRecordsPage })));
const MemberProfilePage = React.lazy(() => import('../pages/member/MemberProfilePage').then(m => ({ default: m.MemberProfilePage })));
const DepartmentDutyBoardPage = React.lazy(() => import('../pages/member/DepartmentDutyBoardPage').then(m => ({ default: m.DepartmentDutyBoardPage })));

const AdminDashboardPage = React.lazy(() => import('../pages/admin/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const AccountRequestsPage = React.lazy(() => import('../pages/admin/AccountRequestsPage').then(m => ({ default: m.AccountRequestsPage })));
const MemberManagementPage = React.lazy(() => import('../pages/admin/MemberManagementPage').then(m => ({ default: m.MemberManagementPage })));
const AttendanceCorrectionsPage = React.lazy(() => import('../pages/admin/AttendanceCorrectionsPage').then(m => ({ default: m.AttendanceCorrectionsPage })));
const AnnouncementsPage = React.lazy(() => import('../pages/admin/AnnouncementsPage').then(m => ({ default: m.AnnouncementsPage })));
const ReportsExportPage = React.lazy(() => import('../pages/admin/ReportsExportPage').then(m => ({ default: m.ReportsExportPage })));
const RoleManagementPage = React.lazy(() => import('../pages/admin/RoleManagementPage').then(m => ({ default: m.RoleManagementPage })));
const AuditLogsPage = React.lazy(() => import('../pages/admin/AuditLogsPage').then(m => ({ default: m.AuditLogsPage })));
const SystemSettingsPage = React.lazy(() => import('../pages/admin/SystemSettingsPage').then(m => ({ default: m.SystemSettingsPage })));

const PageLoader: React.FC = () => (
  <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
    <Loader2 className="w-6 h-6 animate-spin text-primary" />
    <span className="text-[11px] font-mono text-muted-foreground tracking-wider uppercase">Loading CAD View...</span>
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading, isApproved, isPending, isSuspended, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isPending) {
    return <Navigate to={`/pending-approval?discordUserId=${user?.discordUserId}`} replace />;
  }

  if (isSuspended) {
    return <Navigate to="/suspended" replace />;
  }

  if (!isApproved) {
    return <Navigate to="/rejected" replace />;
  }

  return children;
};

const AdminRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAdmin, isSupervisor } = useAuth();
  if (!isAdmin && !isSupervisor) {
    return <Navigate to="/unauthorized" replace />;
  }
  return children;
};

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public & Authentication Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<OAuthCallbackPage />} />
        <Route path="/pending-approval" element={<PendingApprovalPage />} />
        <Route path="/suspended" element={<SuspendedPage />} />
        <Route path="/rejected" element={<RejectedPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Authenticated Member Application */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<MemberDashboardPage />} />
          <Route path="active-roster" element={<ActiveRosterPage />} />
          <Route path="epcr" element={<EpcrPage />} />
          <Route path="loa" element={<LoaPage />} />
          <Route path="sop" element={<SopReferencePage />} />
          <Route path="attendance-records" element={<AttendanceRecordsPage />} />
          <Route path="profile" element={<MemberProfilePage />} />

          {/* Staff & Administrative Operations */}
          <Route
            path="admin"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/duty-board"
            element={
              <AdminRoute>
                <DepartmentDutyBoardPage />
              </AdminRoute>
            }
          />
          <Route
            path="duty-board"
            element={
              <AdminRoute>
                <DepartmentDutyBoardPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/account-requests"
            element={
              <AdminRoute>
                <AccountRequestsPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/members"
            element={
              <AdminRoute>
                <MemberManagementPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/corrections"
            element={
              <AdminRoute>
                <AttendanceCorrectionsPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/loa"
            element={
              <AdminRoute>
                <LoaPage adminMode />
              </AdminRoute>
            }
          />
          <Route
            path="admin/announcements"
            element={
              <AdminRoute>
                <AnnouncementsPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/reports"
            element={
              <AdminRoute>
                <ReportsExportPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/roles"
            element={
              <AdminRoute>
                <RoleManagementPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/audit-logs"
            element={
              <AdminRoute>
                <AuditLogsPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/settings"
            element={
              <AdminRoute>
                <SystemSettingsPage />
              </AdminRoute>
            }
          />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};
