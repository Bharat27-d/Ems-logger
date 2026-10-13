import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import { SYSTEM_ROLE_IDS } from '@ems/shared';

export function requirePermission(permissionKey: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    if (req.user.accountStatus !== 'approved') {
      throw new ForbiddenError('EMS department approved account required');
    }

    // Super Admin override
    if (req.user.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN)) {
      return next();
    }

    if (!req.user.permissions.includes(permissionKey)) {
      throw new ForbiddenError(`Missing required permission: ${permissionKey}`);
    }

    next();
  };
}

export function requireRole(roleId: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    if (!req.user.roleIds.includes(roleId) && !req.user.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN)) {
      throw new ForbiddenError(`Access requires role: ${roleId}`);
    }

    next();
  };
}

export function requireSelfOrPermission(
  getOwnerUid: (req: Request) => string | undefined,
  permissionKey: string
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const ownerUid = getOwnerUid(req);
    if (ownerUid && req.user.uid === ownerUid) {
      return next();
    }

    // Otherwise require administrative permission
    if (req.user.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN) || req.user.permissions.includes(permissionKey)) {
      return next();
    }

    throw new ForbiddenError('You can only access your own records or require administrative permission');
  };
}
