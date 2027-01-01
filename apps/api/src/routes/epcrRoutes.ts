import { Router, Request, Response } from 'express';
import { createEpcrReport, getEpcrReports } from '../modules/epcr/epcrService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import { EpcrCreateSchema, SYSTEM_ROLE_IDS } from '@ems/shared';

const router = Router();
router.use(requireAuth, requireApproved);

router.post('/', requirePermission('epcr.create'), async (req: Request, res: Response) => {
  const parsed = EpcrCreateSchema.parse(req.body);
  const report = await createEpcrReport(req.user!, parsed);
  res.status(201).json({
    success: true,
    message: 'Patient Care Report logged',
    data: report,
  });
});

router.get('/', async (req: Request, res: Response) => {
  const canViewAll =
    req.user!.permissions.includes('epcr.view_all') ||
    req.user!.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN);
  const outcome = req.query.outcome as string | undefined;
  const search = req.query.search as string | undefined;
  const scope = req.query.scope as string | undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;

  const reports = await getEpcrReports({
    memberUid: canViewAll && scope === 'all' ? undefined : req.user!.uid,
    outcome,
    search,
    limit,
  });

  res.json({
    success: true,
    data: reports,
  });
});

export default router;
