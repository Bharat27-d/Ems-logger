import { db, firebaseAuth } from '../../config/firebase.js';
import { User, SYSTEM_ROLE_IDS } from '@ems/shared';
import { NotFoundError, ForbiddenError, ConflictError } from '../../utils/errors.js';
import { createAuditLog } from '../audit/auditService.js';
import { logger } from '../../utils/logger.js';

export async function getMembers(options?: {
  search?: string;
  roleId?: string;
  status?: string;
  limit?: number;
}): Promise<User[]> {
  let query: FirebaseFirestore.Query = db.collection('users');

  if (options?.status && options.status !== 'all') {
    query = query.where('accountStatus', '==', options.status);
  }

  const snapshot = await query.get();
  let members = snapshot.docs.map((doc) => doc.data() as User);

  if (options?.roleId && options.roleId !== 'all') {
    members = members.filter((m) => m.roleIds?.includes(options.roleId!));
  }

  if (options?.search) {
    const s = options.search.toLowerCase().trim();
    members = members.filter(
      (m) =>
        m.displayName?.toLowerCase().includes(s) ||
        m.discordUsername?.toLowerCase().includes(s) ||
        m.discordDisplayName?.toLowerCase().includes(s) ||
        m.emsId?.toLowerCase().includes(s) ||
        m.discordUserId?.includes(s)
    );
  }

  // Sort by displayName or emsId
  members.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));

  if (options?.limit) {
    return members.slice(0, options.limit);
  }

  return members;
}

export async function getMemberByUid(uid: string): Promise<User | null> {
  const doc = await db.collection('users').doc(uid).get();
  if (!doc.exists) return null;
  return doc.data() as User;
}

export async function updateMember(
  uid: string,
  updates: {
    displayName?: string;
    emsId?: string;
    roleIds?: string[];
    emsRank?: string | null;
    callsignNumber?: string | null;
    certifications?: string[];
    weeklyQuotaHoursOverride?: number | null;
  },
  actor: { uid: string; displayName: string; roleIds: string[] }
): Promise<User> {
  const member = await getMemberByUid(uid);
  if (!member) {
    throw new NotFoundError(`Member ${uid} not found`);
  }

  // Prevent self-privilege escalation
  if (actor.uid === uid && updates.roleIds) {
    throw new ForbiddenError('You cannot modify your own assigned roles');
  }

  // Check last Super Admin protection
  if (updates.roleIds && member.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN) && !updates.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN)) {
    const superAdmins = await db.collection('users')
      .where('roleIds', 'array-contains', SYSTEM_ROLE_IDS.SUPER_ADMIN)
      .where('accountStatus', '==', 'approved')
      .get();

    if (superAdmins.size <= 1) {
      throw new ConflictError('Cannot remove Super Admin role from the last active Super Admin in the system');
    }
  }

  const now = new Date().toISOString();
  const updatedUser: User = {
    ...member,
    ...(updates.displayName ? { displayName: updates.displayName } : {}),
    ...(updates.emsId ? { emsId: updates.emsId } : {}),
    ...(updates.roleIds ? { roleIds: updates.roleIds } : {}),
    ...(updates.emsRank !== undefined ? { emsRank: updates.emsRank } : {}),
    ...(updates.callsignNumber !== undefined ? { callsignNumber: updates.callsignNumber } : {}),
    ...(updates.certifications !== undefined ? { certifications: updates.certifications } : {}),
    ...(updates.weeklyQuotaHoursOverride !== undefined
      ? { weeklyQuotaHoursOverride: updates.weeklyQuotaHoursOverride }
      : {}),
    updatedAt: now,
  };

  await db.collection('users').doc(uid).set(updatedUser);

  if (updates.displayName) {
    try {
      const activeSessions = await db.collection('attendanceSessions')
        .where('memberUid', '==', uid)
        .where('status', '==', 'in_progress')
        .get();

      if (!activeSessions.empty) {
        const batch = db.batch();
        activeSessions.docs.forEach((doc) => {
          batch.update(doc.ref, {
            displayNameSnapshot: updates.displayName!,
            updatedAt: now,
          });
        });
        await batch.commit();
      }
    } catch (sessionErr) {
      logger.warn('Failed to update active session displayName snapshot:', { error: (sessionErr as Error).message });
    }
  }

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'update_member',
    targetType: 'user',
    targetId: uid,
    metadata: { previous: member, updated: updatedUser },
  });

  return updatedUser;
}

export async function suspendMember(
  uid: string,
  reason: string,
  actor: { uid: string; displayName: string }
): Promise<User> {
  const member = await getMemberByUid(uid);
  if (!member) {
    throw new NotFoundError(`Member ${uid} not found`);
  }

  if (member.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN)) {
    throw new ForbiddenError('Cannot suspend a Super Admin');
  }

  const now = new Date().toISOString();
  const updatedUser: User = {
    ...member,
    accountStatus: 'suspended',
    suspendedAt: now,
    suspendedBy: actor.uid,
    rejectionReason: reason,
    updatedAt: now,
  };

  await db.collection('users').doc(uid).set(updatedUser);

  // Invalidate Firebase session
  try {
    await firebaseAuth.revokeRefreshTokens(uid);
  } catch (err) {
    logger.warn('Failed to revoke tokens on suspension', { uid });
  }

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'suspend_member',
    targetType: 'user',
    targetId: uid,
    reason,
  });

  return updatedUser;
}

export async function reactivateMember(
  uid: string,
  actor: { uid: string; displayName: string }
): Promise<User> {
  const member = await getMemberByUid(uid);
  if (!member) {
    throw new NotFoundError(`Member ${uid} not found`);
  }

  const now = new Date().toISOString();
  const updatedUser: User = {
    ...member,
    accountStatus: 'approved',
    suspendedAt: null,
    suspendedBy: null,
    updatedAt: now,
  };

  await db.collection('users').doc(uid).set(updatedUser);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'reactivate_member',
    targetType: 'user',
    targetId: uid,
  });

  return updatedUser;
}
