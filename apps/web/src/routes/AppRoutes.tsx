import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AppLayout } from '../components/layout/AppLayout';
import { LoginPage } from '../pages/auth/LoginPage';
import { OAuthCallbackPage } from '../pages/auth/OAuthCallbackPage';
import { PendingApprovalPage } from '../pages/auth/PendingApprovalPage';
import { SuspendedPage } from '../pages/auth/SuspendedPage';
import { RejectedPage } from '../pages/auth/RejectedPage';
import { UnauthorizedPage } from '../pages/auth/UnauthorizedPage';
import { MemberDashboardPage } from '../pages/member/MemberDashboardPage';
import { AttendanceRecordsPage } from '../pages/member/AttendanceRecordsPage';
import { MemberProfilePage } from '../pages/member/MemberProfilePage';
import { DepartmentDutyBoardPage } from '../pages/member/DepartmentDutyBoardPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AccountRequestsPage } from '../pages/admin/AccountRequestsPage';
import { MemberManagementPage } from '../pages/admin/MemberManagementPage';
import { RoleManagementPage } from '../pages/admin/RoleManagementPage';
import { AttendanceCorrectionsPage } from '../pages/admin/AttendanceCorrectionsPage';
import { ReportsExportPage } from '../pages/admin/ReportsExportPage';
import { AuditLogsPage } from '../pages/admin/AuditLogsPage';
import { SystemSettingsPage } from '../pages/admin/SystemSettingsPage';
import { Loader2 } from 'lucide-react';

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading, isApproved, isPending, isSuspended, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-darkest flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ems-500" />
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
  );
};
