import { z } from 'zod';

export const DUTY_STATUS_CODES = ['10-8', '10-97', '10-23', '10-15', '10-7'] as const;

export const ClockInSchema = z.object({
  // No client-supplied timestamps allowed - server determines timestamp
  notes: z.string().max(250).optional(),
  unitCallsign: z.string().trim().max(50).optional(),
  station: z.string().trim().max(80).optional(),
  partnerName: z.string().trim().max(80).optional(),
  dutyStatusCode: z.enum(DUTY_STATUS_CODES).optional(),
});

export const ClockOutSchema = z.object({
  notes: z.string().max(250).optional(),
});

export const ActiveShiftUpdateSchema = z.object({
  unitCallsign: z.string().trim().max(50).nullable().optional(),
  station: z.string().trim().max(80).nullable().optional(),
  partnerName: z.string().trim().max(80).nullable().optional(),
  dutyStatusCode: z.enum(DUTY_STATUS_CODES).optional(),
  notes: z.string().max(250).nullable().optional(),
  breakAction: z.enum(['start', 'end']).optional(),
});

export const ForceClockOutSchema = z.object({
  clockOutAt: z.string().datetime().optional(),
  reason: z.string().min(3).max(250),
});

export const AccountRequestCreateSchema = z.object({
  requestedDisplayName: z.string().min(2).max(50).trim(),
  reason: z.string().max(500).optional(),
});

export const AccountRequestApproveSchema = z.object({
  initialRoleIds: z.array(z.string()).optional(),
  roleIds: z.array(z.string()).optional(),
  customEmsId: z.string().trim().max(30).optional().transform((val) => (val && val.length > 0 ? val : undefined)),
  reviewNotes: z.string().max(250).optional(),
}).transform((data) => ({
  ...data,
  initialRoleIds: (data.initialRoleIds && data.initialRoleIds.length > 0)
    ? data.initialRoleIds
    : (data.roleIds && data.roleIds.length > 0)
      ? data.roleIds
      : ['role_ems_member'],
}));

export const AccountRequestRejectSchema = z.object({
  reviewNotes: z.string().min(1).max(250).default('Application rejected by department administrator'),
});

export const RoleCreateSchema = z.object({
  name: z.string().min(2).max(50).trim(),
  description: z.string().max(250).trim(),
  permissionIds: z.array(z.string()),
});

export const RoleUpdateSchema = z.object({
  name: z.string().min(2).max(50).trim().optional(),
  description: z.string().max(250).trim().optional(),
  permissionIds: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

export const MemberUpdateSchema = z.object({
  displayName: z.string().min(2).max(50).trim().optional(),
  roleIds: z.array(z.string()).min(1).optional(),
  emsId: z.string().trim().max(30).optional().transform((val) => (val && val.length > 0 ? val : undefined)),
  emsRank: z.string().trim().max(50).nullable().optional(),
  callsignNumber: z.string().trim().max(20).nullable().optional(),
  certifications: z.array(z.string().trim().max(50)).optional(),
  weeklyQuotaHoursOverride: z.number().min(0).max(168).nullable().optional(),
});

export const MemberSuspendSchema = z.object({
  reason: z.string().min(3).max(250),
});

export const CorrectionRequestCreateSchema = z.object({
  requestType: z.enum(['edit_session', 'missed_shift']).default('edit_session'),
  sessionId: z.string().optional().default(''),
  requestedClockInAt: z.string().datetime(),
  requestedClockOutAt: z.string().datetime(),
  reason: z.string().min(5).max(500),
}).refine(
  (data) => data.requestType === 'missed_shift' || data.sessionId.trim().length > 0,
  {
    message: 'Session ID is required when editing an existing shift',
    path: ['sessionId'],
  }
).refine(
  (data) => new Date(data.requestedClockOutAt) > new Date(data.requestedClockInAt),
  {
    message: 'Clock-out time must be after clock-in time',
    path: ['requestedClockOutAt'],
  }
);

export const CorrectionReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reviewNotes: z.string().min(3).max(500),
});

export const SystemSettingsUpdateSchema = z.object({
  departmentName: z.string().min(2).max(100).optional(),
  reportingTimezone: z.string().min(2).max(50).optional(),
  reportingWeekStartDay: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
  ]).optional(),
  emsIdPrefix: z.string().min(2).max(10).toUpperCase().optional(),
  emsIdPadding: z.number().int().min(3).max(8).optional(),
  allowSelfCorrectionRequests: z.boolean().optional(),
  maxSessionHoursWarning: z.number().int().min(1).max(48).optional(),
  exportDefaultPeriod: z.enum(['current_week', 'previous_week', 'last_7_days', 'last_14_days', 'custom']).optional(),
  stations: z.array(z.string().trim().min(1).max(80)).optional(),
  units: z.array(z.string().trim().min(1).max(50)).optional(),
  ranks: z.array(z.string().trim().min(1).max(50)).optional(),
  certificationsList: z.array(z.string().trim().min(1).max(50)).optional(),
  defaultWeeklyQuotaHours: z.number().min(0).max(168).optional(),
  rankWeeklyQuotas: z.record(z.string(), z.number().min(0).max(168)).optional(),
  discordWebhookUrl: z.string().trim().max(500).nullable().optional(),
  discordNotifyClockEvents: z.boolean().optional(),
  discordNotifyRequests: z.boolean().optional(),
  discordNotifyOverdue: z.boolean().optional(),
  autoCloseOverdueEnabled: z.boolean().optional(),
});

export const AttendanceFilterSchema = z.object({
  memberUid: z.string().optional(),
  emsId: z.string().optional(),
  status: z.enum(['in_progress', 'completed', 'flagged', 'all']).optional(),
  startDate: z.string().optional(), // ISO or YYYY-MM-DD
  endDate: z.string().optional(),
  period: z.enum(['current_week', 'previous_week', 'last_7_days', 'last_14_days', 'custom', 'all']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  page: z.coerce.number().int().min(1).default(1),
  sortBy: z.enum(['clockInAt', 'clockOutAt', 'durationSeconds', 'displayNameSnapshot']).default('clockInAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const ExportReportSchema = z.object({
  period: z.enum(['current_week', 'previous_week', 'last_7_days', 'last_14_days', 'custom', 'all']),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  memberUid: z.string().optional(),
  reportType: z.enum(['full_workbook', 'attendance_details', 'daily_summary', 'weekly_summary', 'member_summary']).default('full_workbook'),
});

export const LoaCreateSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD'),
  reason: z.string().min(5).max(500),
}).refine((data) => data.endDate >= data.startDate, {
  message: 'End date must be on or after start date',
  path: ['endDate'],
});

export const LoaReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reviewNotes: z.string().min(2).max(500).default('Reviewed by command staff'),
});

export const EpcrCreateSchema = z.object({
  sessionId: z.string().optional().nullable(),
  partnerName: z.string().trim().max(80).optional().nullable(),
  patientName: z.string().trim().min(2).max(80),
  patientCid: z.string().trim().max(40).optional().nullable(),
  location: z.string().trim().min(2).max(120),
  incidentType: z.string().trim().min(2).max(80),
  injuries: z.string().trim().min(2).max(300),
  treatmentGiven: z.string().trim().min(2).max(500),
  outcome: z.enum(['treated_on_scene', 'transported', 'icu_admitted', 'doa', 'refused_care']),
  hospital: z.string().trim().max(80).optional().nullable(),
  billingAmount: z.coerce.number().min(0).max(1000000).default(0),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const AnnouncementCreateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(3).max(1500),
  category: z.enum(['command_notice', 'shift_handover', 'fleet_status']).default('command_notice'),
  priority: z.enum(['normal', 'important', 'urgent']).default('normal'),
  pinned: z.boolean().default(false),
});

export const SopProtocolUpsertSchema = z.object({
  category: z.enum(['ten_codes', 'billing', 'protocol', 'fleet']),
  title: z.string().trim().min(2).max(100),
  code: z.string().trim().max(30).optional().nullable(),
  amount: z.coerce.number().min(0).max(1000000).optional().nullable(),
  description: z.string().trim().min(2).max(1000),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(100),
});

export const DisciplineCreateSchema = z.object({
  type: z.enum(['strike', 'warning', 'commendation']),
  reason: z.string().trim().min(3).max(500),
  expiresAt: z.string().datetime().optional().nullable(),
});
