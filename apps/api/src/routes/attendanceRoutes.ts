import { Router, Request, Response, NextFunction } from 'express';
import {
  clockInMember,
  clockOutMember,
  updateActiveSession,
  forceClockOutMember,
  getActiveSession,
  getActiveDutyRoster,
  getAttendanceRecords,
  getDepartmentDutyBoard,
} from '../modules/attendance/attendanceService.js';
import { calculateMemberAttendanceStats } from '../modules/calculations/timeEngine.js';
import { getSystemSettings } from '../modules/settings/settingsService.js';
import { getActiveLoaMemberUids } from '../modules/loa/loaService.js';
import { getEpcrReports } from '../modules/epcr/epcrService.js';
import { db } from '../config/firebase.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import {
  ClockInSchema,
  ClockOutSchema,
  ActiveShiftUpdateSchema,
  ForceClockOutSchema,
  AttendanceFilterSchema,
  AttendanceSession,
  SYSTEM_ROLE_IDS,
} from '@ems/shared';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { DateTime } from 'luxon';

const router = Router();

// All attendance routes require authenticated & approved members
router.use(requireAuth, requireApproved);

/**
 * Public-to-members Active On-Duty Roster (who is currently on shift + unit/station/10-code)
 */
router.get('/active-roster', requirePermission('attendance.view_active_roster'), async (_req: Request, res: Response) => {
  const roster = await getActiveDutyRoster();
  res.json({
    success: true,
    data: roster,
  });
});

/**
 * Live Department Duty Board (Everyone's live status, duty hours, quotas)
 * Restricted to leadership / supervisors / admins
 */
router.get(
  '/duty-board',
  (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new ForbiddenError('Authentication required');
    }
    const isLeadership =
      req.user.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN) ||
      req.user.roleIds.includes(SYSTEM_ROLE_IDS.ADMIN) ||
      req.user.roleIds.includes(SYSTEM_ROLE_IDS.EMS_SUPERVISOR) ||
      req.user.permissions.includes('attendance.view_department') ||
      req.user.permissions.includes('attendance.view_all');

    if (!isLeadership) {
      throw new ForbiddenError('Department Duty Board is restricted to leadership and supervisors');
    }
    next();
  },
  async (_req: Request, res: Response) => {
    const settings = await getSystemSettings();
    const dutyBoard = await getDepartmentDutyBoard(settings.reportingTimezone);
    res.json({
      success: true,
      data: dutyBoard,
    });
  }
);

/**
 * Clock In for duty
 */
router.post('/clock-in', requirePermission('attendance.clock_in'), async (req: Request, res: Response) => {
  const parsed = ClockInSchema.parse(req.body || {});
  const session = await clockInMember(req.user!, parsed);
  res.status(201).json({
    success: true,
    message: 'Clocked in successfully',
    data: session,
  });
});

/**
 * Update active shift (unit, station, partner, 10-code, break toggle)
 */
router.patch('/active', requirePermission('attendance.clock_in'), async (req: Request, res: Response) => {
  const parsed = ActiveShiftUpdateSchema.parse(req.body || {});
  const session = await updateActiveSession(req.user!, parsed);
  res.json({
    success: true,
    message: 'Active shift updated',
    data: session,
  });
});

/**
 * Clock Out from duty
 */
router.post('/clock-out', requirePermission('attendance.clock_out'), async (req: Request, res: Response) => {
  const parsed = ClockOutSchema.parse(req.body || {});
  const session = await clockOutMember(req.user!, parsed);
  res.json({
    success: true,
    message: 'Clocked out successfully',
    data: session,
  });
});

/**
 * Supervisor Force Clock-Out for another member
 */
router.post('/:uid/force-clock-out', requirePermission('attendance.force_clock_out'), async (req: Request, res: Response) => {
  const parsed = ForceClockOutSchema.parse(req.body || {});
  const session = await forceClockOutMember(
    req.params.uid!,
    { uid: req.user!.uid, displayName: req.user!.displayName },
    parsed
  );
  res.json({
    success: true,
    message: `Member session closed by ${req.user!.displayName}`,
    data: session,
  });
});

/**
 * Current member's active session and recent history
 */
router.get('/me', requirePermission('attendance.view_own'), async (req: Request, res: Response) => {
  const activeSession = await getActiveSession(req.user!.uid);
  const { records } = await getAttendanceRecords({
    memberUid: req.user!.uid,
    limit: 10,
    sortBy: 'clockInAt',
    sortOrder: 'desc',
  });

  res.json({
    success: true,
    data: {
      activeSession,
      recentSessions: records,
    },
  });
});

/**
 * Current member's attendance metrics summary + weekly quota & ePCR count
 */
router.get('/me/summary', requirePermission('attendance.view_own'), async (req: Request, res: Response) => {
  const settings = await getSystemSettings();
  const [{ records }, epcrs] = await Promise.all([
    getAttendanceRecords({
      memberUid: req.user!.uid,
      limit: 1000,
    }),
    getEpcrReports({ memberUid: req.user!.uid }),
  ]);

  const stats = calculateMemberAttendanceStats(
    req.user!,
    records,
    req.user!.roleIds,
    settings.reportingTimezone
  );

  const todayYmd = DateTime.now().setZone(settings.reportingTimezone).toFormat('yyyy-MM-dd');
  const activeLoaSet = await getActiveLoaMemberUids(todayYmd);
  const rankQuota =
    req.user!.emsRank && settings.rankWeeklyQuotas
      ? settings.rankWeeklyQuotas[req.user!.emsRank]
      : undefined;
  const weeklyQuotaHours =
    req.user!.weeklyQuotaHoursOverride ?? rankQuota ?? settings.defaultWeeklyQuotaHours ?? 6;

  res.json({
    success: true,
    data: {
      ...stats,
      weeklyQuotaHours,
      isOnLoa: activeLoaSet.has(req.user!.uid),
      epcrCountAllTime: epcrs.length,
    },
  });
});

/**
 * Searchable, sortable, paginated attendance records
 */
router.get('/records', async (req: Request, res: Response) => {
  const filter = AttendanceFilterSchema.parse(req.query);

  const canViewAll = req.user!.permissions.includes('attendance.view_all') ||
    req.user!.roleIds.includes('role_super_admin') ||
    req.user!.permissions.includes('attendance.view_department');

  if (!canViewAll) {
    if (filter.memberUid && filter.memberUid !== req.user!.uid) {
      throw new ForbiddenError('You can only view your own attendance records');
    }
    filter.memberUid = req.user!.uid;
  }

  const result = await getAttendanceRecords(filter);
  res.json({
    success: true,
    data: result,
  });
});

/**
 * Single session detail
 */
router.get('/:id', async (req: Request, res: Response) => {
  const doc = await db.collection('attendanceSessions').doc(req.params.id!).get();
  if (!doc.exists) {
    throw new NotFoundError(`Session ${req.params.id} not found`);
  }

  const session = doc.data() as AttendanceSession;

  const canViewAll = req.user!.permissions.includes('attendance.view_all') ||
    req.user!.roleIds.includes('role_super_admin') ||
    req.user!.permissions.includes('attendance.view_department');

  if (!canViewAll && session.memberUid !== req.user!.uid) {
    throw new ForbiddenError('Access to this session record is restricted');
  }

  res.json({
    success: true,
    data: session,
  });
});

export default router;
