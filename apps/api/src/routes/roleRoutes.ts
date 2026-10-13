import { Router, Request, Response } from 'express';
import {
  getAllRoles,
  createCustomRole,
  updateRole,
  getAllPermissions,
} from '../modules/roles/roleService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorization.js';
import { RoleCreateSchema, RoleUpdateSchema } from '@ems/shared';

const router = Router();
router.use(requireAuth, requireApproved);

/**
 * List all department roles
 */
router.get('/', requirePermission('roles.view'), async (req: Request, res: Response) => {
  const roles = await getAllRoles();
  res.json({
    success: true,
    data: roles,
  });
});

/**
 * Create custom role
 */
router.post('/', requirePermission('roles.create'), async (req: Request, res: Response) => {
  const parsed = RoleCreateSchema.parse(req.body);
  const newRole = await createCustomRole(parsed, {
    uid: req.user!.uid,
    displayName: req.user!.displayName,
  });

  res.status(201).json({
    success: true,
    message: 'Role created successfully',
    data: newRole,
  });
});

/**
 * Update role
 */
router.patch('/:id', requirePermission('roles.edit'), async (req: Request, res: Response) => {
  const parsed = RoleUpdateSchema.parse(req.body);
  const updated = await updateRole(
    req.params.id!,
    parsed,
    { uid: req.user!.uid, displayName: req.user!.displayName }
  );

  res.json({
    success: true,
    message: 'Role updated successfully',
    data: updated,
  });
});

/**
 * List all available system permissions
 */
router.get('/permissions/all', requirePermission('roles.view'), async (req: Request, res: Response) => {
  const permissions = await getAllPermissions();
  res.json({
    success: true,
    data: permissions,
  });
});

export default router;
