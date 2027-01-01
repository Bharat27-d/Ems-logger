import { Router, Request, Response } from 'express';
import {
  createLoaRequest,
  getLoaRequests,
  reviewLoaRequest,
  cancelLoaRequest,
} from '../modules/loa/loaService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import { LoaCreateSchema, LoaReviewSchema, SYSTEM_ROLE_IDS } from '@ems/shared';

const router = Router();
router.use(requireAuth, requireApproved);

router.post('/', requirePermission('loa.request'), async (req: Request, res: Response) => {
  const parsed = LoaCreateSchema.parse(req.body);
  const loa = await createLoaRequest(req.user!, parsed);
  res.status(201).json({
    success: true,
    message: 'Leave of Absence request submitted',
    data: loa,
  });
});

router.get('/', async (req: Request, res: Response) => {
  const canApprove =
    req.user!.permissions.includes('loa.approve') ||
    req.user!.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN);
  const status = req.query.status as string | undefined;
  const scope = req.query.scope as string | undefined;

  const items = await getLoaRequests({
    status,
    memberUid: canApprove && scope === 'all' ? undefined : req.user!.uid,
  });

  res.json({
    success: true,
    data: items,
  });
});

router.post('/:id/review', requirePermission('loa.approve'), async (req: Request, res: Response) => {
  const parsed = LoaReviewSchema.parse(req.body);
  const updated = await reviewLoaRequest(req.params.id!, parsed, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });

  res.json({
    success: true,
    message: `LOA request ${parsed.status}`,
    data: updated,
  });
});

router.post('/:id/cancel', requirePermission('loa.request'), async (req: Request, res: Response) => {
  const updated = await cancelLoaRequest(req.params.id!, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });

  res.json({
    success: true,
    message: 'LOA request cancelled',
    data: updated,
  });
});

export default router;
