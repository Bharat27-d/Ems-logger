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
  // RP Department Profile Extensions
  emsRank?: string | null;
  callsignNumber?: string | null;
  certifications?: string[];
  weeklyQuotaHoursOverride?: number | null;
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
export type DutyStatusCode = '10-8' | '10-97' | '10-23' | '10-15' | '10-7';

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
  // RP Shift & Standalone Dispatch Extensions
  unitCallsign?: string | null;
  station?: string | null;
  partnerName?: string | null;
  dutyStatusCode?: DutyStatusCode | null;
  notes?: string | null;
  breakStartedAt?: string | null;
  totalBreakSeconds?: number;
  forcedClockOutBy?: string | null;
  forcedClockOutByName?: string | null;
  forcedClockOutReason?: string | null;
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
  resource:
    | 'dashboard'
    | 'attendance'
    | 'members'
    | 'roles'
    | 'permissions'
    | 'reports'
    | 'audit_logs'
    | 'settings'
    | 'epcr'
    | 'loa'
    | 'operations';
  action: string;
  isSystemPermission: boolean;
}

export type CorrectionRequestStatus = 'pending' | 'approved' | 'rejected';
export type CorrectionRequestType = 'edit_session' | 'missed_shift';

export interface CorrectionRequest {
  id: string;
  requestType?: CorrectionRequestType;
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
  targetType:
    | 'user'
    | 'session'
    | 'role'
    | 'setting'
    | 'correction'
    | 'account_request'
    | 'export'
    | 'loa'
    | 'epcr'
    | 'announcement'
    | 'sop'
    | 'discipline';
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
  // RP Operations & Webhook Settings
  stations?: string[];
  units?: string[];
  ranks?: string[];
  certificationsList?: string[];
  defaultWeeklyQuotaHours?: number;
  rankWeeklyQuotas?: Record<string, number>;
  discordWebhookUrl?: string | null;
  discordNotifyClockEvents?: boolean;
  discordNotifyRequests?: boolean;
  discordNotifyOverdue?: boolean;
  autoCloseOverdueEnabled?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export type LoaStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface LoaRequest {
  id: string;
  memberUid: string;
  memberName: string;
  emsId: string | null;
  emsRank?: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string;
  status: LoaStatus;
  reviewedBy?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EpcrOutcome = 'treated_on_scene' | 'transported' | 'icu_admitted' | 'doa' | 'refused_care';

export interface PatientCareReport {
  id: string;
  sessionId?: string | null;
  memberUid: string;
  memberName: string;
  emsId: string | null;
  partnerName?: string | null;
  patientName: string;
  patientCid?: string | null;
  location: string;
  incidentType: string;
  injuries: string;
  treatmentGiven: string;
  outcome: EpcrOutcome;
  hospital?: string | null;
  billingAmount: number;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementCategory = 'command_notice' | 'shift_handover' | 'fleet_status';
export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export interface DepartmentAnnouncement {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export type SopCategory = 'ten_codes' | 'billing' | 'protocol' | 'fleet';

export interface SopProtocol {
  id: string;
  category: SopCategory;
  title: string;
  code?: string | null;
  amount?: number | null;
  description: string;
  sortOrder: number;
  updatedAt: string;
  updatedBy?: string | null;
}

export type DisciplineType = 'strike' | 'warning' | 'commendation';

export interface MemberDisciplineRecord {
  id: string;
  memberUid: string;
  memberName: string;
  emsId: string | null;
  type: DisciplineType;
  reason: string;
  issuedByUid: string;
  issuedByName: string;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ActiveRosterEntry {
  uid: string;
  emsId: string | null;
  displayName: string;
  discordAvatarUrl: string | null;
  emsRank: string | null;
  certifications: string[];
  unitCallsign: string | null;
  station: string | null;
  partnerName: string | null;
  dutyStatusCode: DutyStatusCode;
  isOnBreak: boolean;
  clockInAt: string;
  elapsedSeconds: number;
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
