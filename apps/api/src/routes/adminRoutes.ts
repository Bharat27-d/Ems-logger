import { Router, Request, Response } from 'express';
import { getAuditLogs } from '../modules/audit/auditService.js';
import { getSystemSettings, updateSystemSettings } from '../modules/settings/settingsService.js';
import { sendTestDiscordWebhook } from '../modules/notifications/discordWebhookService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import { SystemSettingsUpdateSchema } from '@ems/shared';

const router = Router();
router.use(requireAuth, requireApproved);

/**
 * List append-only audit logs
 */
router.get('/audit-logs', requirePermission('audit_logs.view'), async (req: Request, res: Response) => {
  const targetType = req.query.targetType as string | undefined;
  const actorUid = req.query.actorUid as string | undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;

  const logs = await getAuditLogs({ targetType, actorUid, limit });
  res.json({
    success: true,
    data: logs,
  });
});

/**
 * Get department system settings
 */
router.get('/settings', requirePermission('settings.view'), async (req: Request, res: Response) => {
  const settings = await getSystemSettings();
  res.json({
    success: true,
    data: settings,
  });
});

/**
 * Update system settings
 */
router.patch('/settings', requirePermission('settings.edit'), async (req: Request, res: Response) => {
  const parsed = SystemSettingsUpdateSchema.parse(req.body);
  const updated = await updateSystemSettings(parsed, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });

  res.json({
    success: true,
    message: 'System settings updated successfully',
    data: updated,
  });
});

/**
 * Test Discord Webhook configuration
 */
router.post('/settings/test-webhook', requirePermission('settings.edit'), async (req: Request, res: Response) => {
  const customUrl = typeof req.body?.discordWebhookUrl === 'string' ? req.body.discordWebhookUrl : undefined;
  await sendTestDiscordWebhook(customUrl);
  res.json({
    success: true,
    message: 'Test webhook delivered to Discord successfully',
  });
});

export default router;
