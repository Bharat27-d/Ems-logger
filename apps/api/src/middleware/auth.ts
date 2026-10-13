import { Request, Response, NextFunction } from 'express';
import { firebaseAuth, db } from '../config/firebase.js';
import { User } from '@ems/shared';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import { resolvePermissionsForRoles } from '../modules/roles/roleService.js';
import { logger } from '../utils/logger.js';

export interface AuthenticatedUser extends User {
  permissions: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1]!.trim();
  if (!token) {
    return next();
  }

  try {
    const decoded = await firebaseAuth.verifyIdToken(token);
    const uid = decoded.uid;

    const userDoc = await db.collection('users').doc(uid).get();
    if (!userDoc.exists) {
      logger.warn(`Firebase token verified but user document missing: ${uid}`);
      return next();
    }

    const userData = userDoc.data() as User;

    // Check suspension/rejection
    if (userData.accountStatus === 'suspended') {
      return next(new ForbiddenError('Account is suspended'));
    }
    if (userData.accountStatus === 'rejected') {
      return next(new ForbiddenError('Account request has been rejected'));
    }

    // Authoritative real-time permission resolution
    const permissions = await resolvePermissionsForRoles(userData.roleIds || []);

    req.user = {
      ...userData,
      permissions,
    };

    next();
  } catch (err) {
    logger.debug('Token verification failed', { error: (err as Error).message });
    return next();
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    throw new UnauthorizedError('Authentication token is required');
  }
  next();
}

export function requireApproved(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    throw new UnauthorizedError('Authentication token is required');
  }
  if (req.user.accountStatus !== 'approved') {
    throw new ForbiddenError('EMS department approval required to access this resource');
  }
  next();
}
