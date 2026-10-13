export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface User {
  uid: string;
  discordUserId: string;
  discordUsername: string;
  discordDisplayName: string;
  discordAvatarUrl: string | null;
  email?: string | null;
  emsId: string | null;
  displayName: string;
  roleIds: string[];
  accountStatus: AccountStatus;
  createdAt: string; // ISO string
  approvedAt?: string | null;
  approvedBy?: string | null;
  updatedAt: string;
  lastLoginAt: string;
  suspendedAt?: string | null;
  suspendedBy?: string | null;
  rejectionReason?: string | null;
}

export type AccountRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AccountRequest {
  id: string;
  discordUserId: string;
  uid?: string | null;
  requestedDisplayName: string;
  discordUsername: string;
  discordAvatarUrl?: string | null;
  reason?: string | null;
  status: AccountRequestStatus;
  requestedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  reviewerName?: string | null;
  reviewNotes?: string | null;
}

export type SessionStatus = 'in_progress' | 'completed' | 'flagged';

export interface AttendanceSession {
  id: string;
  memberUid: string;
  discordUserId: string;
  emsIdSnapshot: string | null;
  displayNameSnapshot: string;
  clockInAt: string; // ISO string (UTC)
  clockOutAt: string | null; // ISO string (UTC)
  durationSeconds: number | null;
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
  correctedAt?: string | null;
  correctedBy?: string | null;
  correctionReason?: string | null;
  isOverdue?: boolean;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissionIds: string[];
  isSystemRole: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Permission {
  id: string;
  key: string;
  name: string;
  description: string;
  resource: 'dashboard' | 'attendance' | 'members' | 'roles' | 'permissions' | 'reports' | 'audit_logs' | 'settings';
  action: string;
  isSystemPermission: boolean;
}

export type CorrectionRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CorrectionRequest {
  id: string;
  sessionId: string;
  memberUid: string;
  requestedBy: string;
  requestedByName: string;
  originalClockInAt: string;
  originalClockOutAt: string | null;
  requestedClockInAt: string;
  requestedClockOutAt: string;
  reason: string;
  status: CorrectionRequestStatus;
  reviewedBy?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorDisplayName: string;
  action: string;
  targetType: 'user' | 'session' | 'role' | 'setting' | 'correction' | 'account_request' | 'export';
  targetId: string;
  timestamp: string;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

export interface SystemSettings {
  departmentName: string;
  reportingTimezone: string; // default: Asia/Kolkata
  reportingWeekStartDay: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 1 = Monday
  emsIdPrefix: string; // default: EMS
  emsIdPadding: number; // default: 4 (e.g. EMS-0001)
  allowSelfCorrectionRequests: boolean;
  maxSessionHoursWarning: number; // e.g. 16 hours
  exportDefaultPeriod: 'current_week' | 'previous_week' | 'last_7_days' | 'last_14_days' | 'custom';
  updatedAt?: string;
  updatedBy?: string;
}

export interface DailyDutyAllocation {
  date: string; // YYYY-MM-DD in department timezone
  memberUid: string;
  memberName: string;
  emsId: string | null;
  allocatedMinutes: number;
  allocatedHours: number;
  sessionCount: number;
  timezone: string;
}

export interface WeeklyDutyAllocation {
  weekStart: string; // YYYY-MM-DD
  weekEnd: string; // YYYY-MM-DD
  memberUid: string;
  memberName: string;
  emsId: string | null;
  totalMinutes: number;
  totalHours: number;
  completedSessions: number;
  openSessions: number;
}

export interface MemberAttendanceStats {
  memberUid: string;
  memberName: string;
  emsId: string | null;
  roleNames: string[];
  accountStatus: AccountStatus;
  currentDutyStatus: 'on_duty' | 'off_duty';
  activeSession: AttendanceSession | null;
  todayMinutes: number;
  currentWeekMinutes: number;
  previousWeekMinutes: number;
  last7DaysMinutes: number;
  last14DaysMinutes: number;
  lifetimeCompletedMinutes: number;
  completedSessionsCount: number;
  openSessionsCount: number;
}

export interface DepartmentDutySummary {
  totalApprovedMembers: number;
  activeDutyMembersCount: number;
  pendingRequestsCount: number;
  completedSessionsToday: number;
  departmentHoursThisWeek: number;
  departmentHoursLastWeek: number;
  openAnomaliesCount: number;
}
