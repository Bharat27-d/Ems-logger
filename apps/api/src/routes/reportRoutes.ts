import { Router, Request, Response } from 'express';
import {
  calculateDepartmentSummary,
  aggregateDailyAllocations,
  aggregateWeeklyAllocations,
} from '../modules/calculations/timeEngine.js';
import { getAttendanceRecords } from '../modules/attendance/attendanceService.js';
import { getMembers } from '../modules/members/memberService.js';
import { getAccountRequests } from '../modules/account-requests/accountRequestService.js';
import { getSystemSettings } from '../modules/settings/settingsService.js';
import { generateAttendanceExcelWorkbook } from '../modules/reports/excelService.js';
import { createAuditLog } from '../modules/audit/auditService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import { ExportReportSchema } from '@ems/shared';
import { DateTime } from 'luxon';

const router = Router();
router.use(requireAuth, requireApproved);

/**
 * Department Operational Summary (Admin / Supervisor Dashboard)
 */
router.get('/summary', requirePermission('dashboard.view'), async (req: Request, res: Response) => {
  const settings = await getSystemSettings();
  const members = await getMembers();
  const pendingRequests = await getAccountRequests('pending');
  const { records: sessions } = await getAttendanceRecords({ limit: 1000 });

  const summary = calculateDepartmentSummary(
    members,
    sessions,
    pendingRequests.length,
    settings.reportingTimezone
  );

  res.json({
    success: true,
    data: summary,
  });
});

/**
 * Daily duty allocations table
 */
router.get('/daily', requirePermission('reports.view'), async (req: Request, res: Response) => {
  const settings = await getSystemSettings();
  const { records: sessions } = await getAttendanceRecords({ limit: 1000 });
  const dailyAllocations = aggregateDailyAllocations(sessions, settings.reportingTimezone);

  res.json({
    success: true,
    data: dailyAllocations,
  });
});

/**
 * Weekly duty allocations table
 */
router.get('/weekly', requirePermission('reports.view'), async (req: Request, res: Response) => {
  const settings = await getSystemSettings();
  const { records: sessions } = await getAttendanceRecords({ limit: 1000 });
  const weeklyAllocations = aggregateWeeklyAllocations(sessions, settings.reportingTimezone);

  res.json({
    success: true,
    data: weeklyAllocations,
  });
});

/**
 * Download genuine Excel (.xlsx) workbook
 */
router.post('/export', requirePermission('reports.export'), async (req: Request, res: Response) => {
  const parsed = ExportReportSchema.parse(req.body);
  const settings = await getSystemSettings();
  const timezone = settings.reportingTimezone || 'Asia/Kolkata';

  // Determine date filtering
  let startDate: string | undefined = parsed.startDate;
  let endDate: string | undefined = parsed.endDate;
  const now = DateTime.now().setZone(timezone);

  if (parsed.period === 'current_week') {
    startDate = now.startOf('week').toISO()!;
    endDate = now.endOf('week').toISO()!;
  } else if (parsed.period === 'previous_week') {
    startDate = now.minus({ weeks: 1 }).startOf('week').toISO()!;
    endDate = now.minus({ weeks: 1 }).endOf('week').toISO()!;
  } else if (parsed.period === 'last_7_days') {
    startDate = now.minus({ days: 7 }).toISO()!;
    endDate = now.toISO()!;
  } else if (parsed.period === 'last_14_days') {
    startDate = now.minus({ days: 14 }).toISO()!;
    endDate = now.toISO()!;
  }

  // Fetch data
  const { records: sessions } = await getAttendanceRecords({
    startDate,
    endDate,
    memberUid: parsed.memberUid,
    limit: 2000,
  });

  const members = await getMembers();
  const filteredMembers = parsed.memberUid
    ? members.filter((m) => m.uid === parsed.memberUid)
    : members;

  const workbook = await generateAttendanceExcelWorkbook({
    sessions,
    members: filteredMembers,
    settings,
    exportedBy: { uid: req.user!.uid, displayName: req.user!.displayName },
    periodLabel: parsed.period,
    appliedFilters: parsed,
    includeDiscordId: req.user!.roleIds.includes('role_super_admin'),
  });

  const filename = `EMS_Attendance_Report_${DateTime.now().toFormat('yyyyMMdd_HHmmss')}.xlsx`;

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  await workbook.xlsx.write(res);
  res.end();

  await createAuditLog({
    actorUid: req.user!.uid,
    actorDisplayName: req.user!.displayName,
    action: 'export_attendance_report',
    targetType: 'export',
    targetId: filename,
    metadata: {
      period: parsed.period,
      sessionsExported: sessions.length,
      membersExported: filteredMembers.length,
    },
  });
});

export default router;
