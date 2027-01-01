import { Router, Request, Response } from 'express';
import {
  listAnnouncements,
  createAnnouncement,
  toggleAnnouncementPin,
  deleteAnnouncement,
  listSopProtocols,
  createSopProtocol,
  deleteSopProtocol,
  listMemberDiscipline,
  createMemberDiscipline,
  toggleDisciplineActive,
} from '../modules/operations/operationsService.js';
import { getMemberByUid } from '../modules/members/memberService.js';
import { getSystemSettings } from '../modules/settings/settingsService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import { AnnouncementCreateSchema, SopProtocolUpsertSchema, DisciplineCreateSchema, SYSTEM_ROLE_IDS } from '@ems/shared';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';

const router = Router();
router.use(requireAuth, requireApproved);

// Public-to-approved-members department operational presets (stations, units, ranks, certs)
router.get('/config', async (_req: Request, res: Response) => {
  const settings = await getSystemSettings();
  res.json({
    success: true,
    data: {
      departmentName: settings.departmentName,
      stations: settings.stations || [],
      units: settings.units || [],
      ranks: settings.ranks || [],
      certificationsList: settings.certificationsList || [],
      defaultWeeklyQuotaHours: settings.defaultWeeklyQuotaHours ?? 6,
    },
  });
});

// Announcements & Shift Handover
router.get('/announcements', async (req: Request, res: Response) => {
  const category = req.query.category as string | undefined;
  const items = await listAnnouncements(category);
  res.json({ success: true, data: items });
});

router.post('/announcements', requirePermission('operations.manage'), async (req: Request, res: Response) => {
  const parsed = AnnouncementCreateSchema.parse(req.body);
  const created = await createAnnouncement(
    { uid: req.user!.uid, displayName: req.user!.displayName },
    parsed
  );
  res.status(201).json({ success: true, message: 'Announcement posted', data: created });
});

router.patch('/announcements/:id/pin', requirePermission('operations.manage'), async (req: Request, res: Response) => {
  const pinned = Boolean(req.body?.pinned);
  const updated = await toggleAnnouncementPin(req.params.id!, pinned, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });
  res.json({ success: true, data: updated });
});

router.delete('/announcements/:id', requirePermission('operations.manage'), async (req: Request, res: Response) => {
  await deleteAnnouncement(req.params.id!, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });
  res.json({ success: true, message: 'Announcement deleted' });
});

// SOPs, 10-Codes & Billing Reference
router.get('/sop', async (req: Request, res: Response) => {
  const category = req.query.category as string | undefined;
  const items = await listSopProtocols(category);
  res.json({ success: true, data: items });
});

router.post('/sop', requirePermission('operations.manage'), async (req: Request, res: Response) => {
  const parsed = SopProtocolUpsertSchema.parse(req.body);
  const created = await createSopProtocol(parsed, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });
  res.status(201).json({ success: true, message: 'SOP item added', data: created });
});

router.delete('/sop/:id', requirePermission('operations.manage'), async (req: Request, res: Response) => {
  await deleteSopProtocol(req.params.id!, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });
  res.json({ success: true, message: 'SOP item removed' });
});

// Member Discipline & Commendations
router.get('/discipline/:uid', async (req: Request, res: Response) => {
  const targetUid = req.params.uid === 'me' ? req.user!.uid : req.params.uid!;
  const isSelf = targetUid === req.user!.uid;
  const canManage =
    req.user!.permissions.includes('members.discipline') ||
    req.user!.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN);

  if (!isSelf && !canManage) {
    throw new ForbiddenError('Restricted to command staff or the member themselves');
  }

  const records = await listMemberDiscipline(targetUid);
  res.json({ success: true, data: records });
});

router.post('/discipline/:uid', requirePermission('members.discipline'), async (req: Request, res: Response) => {
  const member = await getMemberByUid(req.params.uid!);
  if (!member) {
    throw new NotFoundError(`Member ${req.params.uid} not found`);
  }
  const parsed = DisciplineCreateSchema.parse(req.body);
  const created = await createMemberDiscipline(member, parsed, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });
  res.status(201).json({ success: true, message: 'Record issued', data: created });
});

router.patch('/discipline/:id/toggle', requirePermission('members.discipline'), async (req: Request, res: Response) => {
  const isActive = Boolean(req.body?.isActive);
  const updated = await toggleDisciplineActive(req.params.id!, isActive, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });
  res.json({ success: true, data: updated });
});

export default router;
