import { Router, Request, Response } from 'express';
import {
  getAccountRequests,
  getAccountRequestById,
  approveAccountRequest,
  rejectAccountRequest,
} from '../modules/account-requests/accountRequestService.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import {
  AccountRequestApproveSchema,
  AccountRequestRejectSchema,
} from '@ems/shared';

const router = Router();

/**
 * Public or Authenticated: Check onboarding request status by Discord User ID
 */
router.get('/status/:discordUserId', async (req: Request, res: Response) => {
  const request = await getAccountRequestById(req.params.discordUserId!);
  res.json({
    success: true,
    data: request,
  });
});

/**
 * List all account requests (pending, approved, rejected)
 */
router.get('/', requireAuth, requirePermission('members.approve'), async (req: Request, res: Response) => {
  const status = req.query.status as string | undefined;
  const requests = await getAccountRequests(status);
  res.json({
    success: true,
    data: requests,
  });
});

/**
 * Approve account request and allocate EMS ID
 */
router.post('/:id/approve', requireAuth, requirePermission('members.approve'), async (req: Request, res: Response) => {
  const parsed = AccountRequestApproveSchema.parse(req.body);
  const result = await approveAccountRequest(
    req.params.id!,
    parsed,
    { uid: req.user!.uid, displayName: req.user!.displayName }
  );

  res.json({
    success: true,
    message: `Account approved. Allocated EMS ID: ${result.user.emsId}`,
    data: result,
  });
});

/**
 * Reject account request
 */
router.post('/:id/reject', requireAuth, requirePermission('members.reject'), async (req: Request, res: Response) => {
  const parsed = AccountRequestRejectSchema.parse(req.body);
  const result = await rejectAccountRequest(
    req.params.id!,
    parsed,
    { uid: req.user!.uid, displayName: req.user!.displayName }
  );

  res.json({
    success: true,
    message: 'Account request rejected',
    data: result,
  });
});

export default router;
