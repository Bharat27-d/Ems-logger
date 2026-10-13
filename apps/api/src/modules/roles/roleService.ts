import { db } from '../../config/firebase.js';
import {
  Role,
  Permission,
  PERMISSIONS,
  DEFAULT_ROLES,
  SYSTEM_ROLE_IDS,
} from '@ems/shared';
import { createAuditLog } from '../audit/auditService.js';
import { AppError, NotFoundError, ForbiddenError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export async function ensureDefaultRolesAndPermissions(): Promise<void> {
  const permBatch = db.batch();
  for (const perm of PERMISSIONS) {
    const ref = db.collection('permissions').doc(perm.id);
    permBatch.set(ref, perm, { merge: true });
  }
  await permBatch.commit();

  const roleBatch = db.batch();
  for (const roleDef of DEFAULT_ROLES) {
    const ref = db.collection('roles').doc(roleDef.id);
    const existing = await ref.get();
    if (!existing.exists) {
      roleBatch.set(ref, {
        ...roleDef,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else if (roleDef.isSystemRole) {
      roleBatch.update(ref, {
        permissionIds: roleDef.permissionIds,
        updatedAt: new Date().toISOString(),
      });
    }
  }
  await roleBatch.commit();
  logger.info('System roles and permissions initialized');
}

export async function getAllRoles(): Promise<Role[]> {
  try {
    const snapshot = await db.collection('roles').get();
    if (snapshot.empty) {
      await ensureDefaultRolesAndPermissions();
      const retry = await db.collection('roles').get();
      return retry.docs.map((doc) => doc.data() as Role);
    }
    return snapshot.docs.map((doc) => doc.data() as Role);
  } catch (err) {
    logger.warn('Unable to query Firestore roles collection, utilizing default system roles', {
      error: (err as Error).message,
    });
    return DEFAULT_ROLES.map((r) => ({
      ...r,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
}

export async function getAllPermissions(): Promise<Permission[]> {
  try {
    const snapshot = await db.collection('permissions').get();
    if (snapshot.empty) {
      await ensureDefaultRolesAndPermissions();
      return PERMISSIONS;
    }
    return snapshot.docs.map((doc) => doc.data() as Permission);
  } catch (err) {
    logger.warn('Unable to query Firestore permissions collection, utilizing default system permissions', {
      error: (err as Error).message,
    });
    return PERMISSIONS;
  }
}

export async function getRoleById(roleId: string): Promise<Role | null> {
  const doc = await db.collection('roles').doc(roleId).get();
  if (!doc.exists) return null;
  return doc.data() as Role;
}

export async function createCustomRole(
  data: { name: string; description: string; permissionIds: string[] },
  actor: { uid: string; displayName: string }
): Promise<Role> {
  const roleRef = db.collection('roles').doc();
  const now = new Date().toISOString();

  const newRole: Role = {
    id: roleRef.id,
    name: data.name,
    description: data.description,
    permissionIds: data.permissionIds,
    isSystemRole: false,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  await roleRef.set(newRole);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'create_role',
    targetType: 'role',
    targetId: newRole.id,
    metadata: { roleName: newRole.name, permissionCount: newRole.permissionIds.length },
  });

  return newRole;
}

export async function updateRole(
  roleId: string,
  updates: { name?: string; description?: string; permissionIds?: string[]; isActive?: boolean },
  actor: { uid: string; displayName: string }
): Promise<Role> {
  const role = await getRoleById(roleId);
  if (!role) {
    throw new NotFoundError(`Role ${roleId} not found`);
  }

  // Guard system role protections
  if (role.isSystemRole) {
    if (role.id === SYSTEM_ROLE_IDS.SUPER_ADMIN && updates.permissionIds) {
      throw new ForbiddenError('Cannot restrict permissions on the Super Admin system role');
    }
    if (updates.isActive === false) {
      throw new ForbiddenError('System roles cannot be deactivated');
    }
  }

  const updatedRole: Role = {
    ...role,
    ...(updates.name ? { name: updates.name } : {}),
    ...(updates.description ? { description: updates.description } : {}),
    ...(updates.permissionIds ? { permissionIds: updates.permissionIds } : {}),
    ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
    updatedAt: new Date().toISOString(),
  };

  await db.collection('roles').doc(roleId).set(updatedRole);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'update_role',
    targetType: 'role',
    targetId: roleId,
    metadata: { previous: role, updated: updatedRole },
  });

  return updatedRole;
}

/**
 * Resolves all effective permissions for a set of role IDs.
 * Super Admin automatically receives all permissions.
 */
export async function resolvePermissionsForRoles(roleIds: string[]): Promise<string[]> {
  if (roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN)) {
    return PERMISSIONS.map((p) => p.key);
  }

  const allRoles = await getAllRoles();
  const relevantRoles = allRoles.filter((r) => roleIds.includes(r.id) && r.isActive);

  const permissionIdsSet = new Set<string>();
  for (const role of relevantRoles) {
    for (const pid of role.permissionIds) {
      permissionIdsSet.add(pid);
    }
  }

  const allPermissions = await getAllPermissions();
  const permKeySet = new Set<string>();

  for (const perm of allPermissions) {
    if (permissionIdsSet.has(perm.id)) {
      permKeySet.add(perm.key);
    }
  }

  return Array.from(permKeySet);
}
