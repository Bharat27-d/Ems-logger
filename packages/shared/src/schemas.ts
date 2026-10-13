import { z } from 'zod';

export const ClockInSchema = z.object({
  // No client-supplied timestamps allowed - server determines timestamp
  notes: z.string().max(250).optional(),
});

export const ClockOutSchema = z.object({
  notes: z.string().max(250).optional(),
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
});

export const MemberSuspendSchema = z.object({
  reason: z.string().min(3).max(250),
});

export const CorrectionRequestCreateSchema = z.object({
  sessionId: z.string().min(1),
  requestedClockInAt: z.string().datetime(),
  requestedClockOutAt: z.string().datetime(),
  reason: z.string().min(5).max(500),
}).refine(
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
