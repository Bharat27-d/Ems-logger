import { Router, Request, Response } from 'express';
import {
  getMembers,
  getMemberByUid,
  updateMember,
  suspendMember,
  reactivateMember,
} from '../modules/members/memberService.js';
import { getAttendanceRecords } from '../modules/attendance/attendanceService.js';
import { calculateMemberAttendanceStats } from '../modules/calculations/timeEngine.js';
import { getSystemSettings } from '../modules/settings/settingsService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import {
  MemberUpdateSchema,
  MemberSuspendSchema,
} from '@ems/shared';
import { NotFoundError, ForbiddenError } from '../utils/errors.js';

const router = Router();
router.use(requireAuth, requireApproved);

/**
 * List department members roster
 */
router.get('/', requirePermission('members.view'), async (req: Request, res: Response) => {
  const search = req.query.search as string | undefined;
  const roleId = req.query.roleId as string | undefined;
  const status = req.query.status as string | undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;

  const members = await getMembers({ search, roleId, status, limit });
  res.json({
    success: true,
    data: members,
  });
});

/**
 * Get member profile and stats
 */
router.get('/:id', async (req: Request, res: Response) => {
  const targetUid = req.params.id!;
  const isSelf = req.user!.uid === targetUid;
  const canViewOthers = req.user!.permissions.includes('members.view') ||
    req.user!.roleIds.includes('role_super_admin');

  if (!isSelf && !canViewOthers) {
    throw new ForbiddenError('You can only view your own profile');
  }

  const member = await getMemberByUid(targetUid);
  if (!member) {
    throw new NotFoundError(`Member ${targetUid} not found`);
  }

  const settings = await getSystemSettings();
  const { records } = await getAttendanceRecords({
    memberUid: targetUid,
    limit: 500,
  });

  const stats = calculateMemberAttendanceStats(
    member,
    records,
    member.roleIds,
    settings.reportingTimezone
  );

  res.json({
    success: true,
    data: {
      member,
      stats,
      recentSessions: records.slice(0, 10),
    },
  });
});

/**
 * Update member details
 */
router.patch('/:id', requirePermission('members.edit'), async (req: Request, res: Response) => {
  const parsed = MemberUpdateSchema.parse(req.body);
  const updated = await updateMember(
    req.params.id!,
    parsed,
    {
      uid: req.user!.uid,
      displayName: req.user!.displayName,
      roleIds: req.user!.roleIds,
    }
  );

  res.json({
    success: true,
    message: 'Member profile updated successfully',
    data: updated,
  });
});

/**
 * Suspend member
 */
router.post('/:id/suspend', requirePermission('members.suspend'), async (req: Request, res: Response) => {
  const parsed = MemberSuspendSchema.parse(req.body);
  const suspended = await suspendMember(
    req.params.id!,
    parsed.reason,
    { uid: req.user!.uid, displayName: req.user!.displayName }
  );

  res.json({
    success: true,
    message: 'Member suspended and active tokens revoked',
    data: suspended,
  });
});

/**
 * Reactivate suspended member
 */
router.post('/:id/reactivate', requirePermission('members.reactivate'), async (req: Request, res: Response) => {
  const reactivated = await reactivateMember(
    req.params.id!,
    { uid: req.user!.uid, displayName: req.user!.displayName }
  );

  res.json({
    success: true,
    message: 'Member access reactivated',
    data: reactivated,
  });
});

export default router;
