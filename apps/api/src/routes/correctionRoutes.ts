import { Router, Request, Response } from 'express';
import {
  createCorrectionRequest,
  getCorrectionRequests,
  reviewCorrectionRequest,
} from '../modules/corrections/correctionService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import {
  CorrectionRequestCreateSchema,
  CorrectionReviewSchema,
} from '@ems/shared';

const router = Router();
router.use(requireAuth, requireApproved);

/**
 * Submit an attendance correction request
 */
router.post('/', requirePermission('attendance.correct'), async (req: Request, res: Response) => {
  const parsed = CorrectionRequestCreateSchema.parse(req.body);
  const result = await createCorrectionRequest(parsed, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });

  res.status(201).json({
    success: true,
    message: 'Correction request submitted for administrative review',
    data: result,
  });
});

/**
 * List correction requests
 */
router.get('/', async (req: Request, res: Response) => {
  const canApprove = req.user!.permissions.includes('attendance.approve_correction') ||
    req.user!.roleIds.includes('role_super_admin');

  const status = req.query.status as string | undefined;
  let requests = await getCorrectionRequests(status);

  // If user is ordinary member, show only their own requests
  if (!canApprove) {
    requests = requests.filter((r) => r.memberUid === req.user!.uid);
  }

  res.json({
    success: true,
    data: requests,
  });
});

/**
 * Approve or reject correction request
 */
router.post('/:id/review', requirePermission('attendance.approve_correction'), async (req: Request, res: Response) => {
  const parsed = CorrectionReviewSchema.parse(req.body);
  const result = await reviewCorrectionRequest(
    req.params.id!,
    parsed,
    { uid: req.user!.uid, displayName: req.user!.displayName }
  );

  res.json({
    success: true,
    message: `Correction request ${parsed.status} successfully`,
    data: result,
  });
});

export default router;
