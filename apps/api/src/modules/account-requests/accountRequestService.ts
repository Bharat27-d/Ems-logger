import { db, firebaseAuth } from '../../config/firebase.js';
import { AccountRequest, User, SYSTEM_ROLE_IDS } from '@ems/shared';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { allocateNextEmsId } from '../settings/settingsService.js';
import { createAuditLog } from '../audit/auditService.js';
import { logger } from '../../utils/logger.js';

export async function getAccountRequests(status?: string): Promise<AccountRequest[]> {
  try {
    let query: FirebaseFirestore.Query = db.collection('accountRequests');
    if (status && status !== 'all') {
      query = query.where('status', '==', status);
    }
    const snapshot = await query.orderBy('requestedAt', 'desc').get();
    return snapshot.docs.map((doc) => doc.data() as AccountRequest);
  } catch (err: any) {
    if (err?.code === 9 || err?.message?.includes('requires an index')) {
      logger.warn('Account requests composite index not yet active; sorting in-memory.');
      let fallbackQuery: FirebaseFirestore.Query = db.collection('accountRequests');
      if (status && status !== 'all') {
        fallbackQuery = fallbackQuery.where('status', '==', status);
      }
      const snapshot = await fallbackQuery.get();
      const records = snapshot.docs.map((doc) => doc.data() as AccountRequest);
      return records.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
    }
    throw err;
  }
}

export async function getAccountRequestById(id: string): Promise<AccountRequest | null> {
  const doc = await db.collection('accountRequests').doc(id).get();
  if (!doc.exists) return null;
  return doc.data() as AccountRequest;
}

/**
 * Idempotent, concurrency-safe account approval.
 * Allocates unique EMS ID exactly once.
 */
export async function approveAccountRequest(
  requestId: string,
  options: {
    initialRoleIds?: string[];
    customEmsId?: string;
    reviewNotes?: string;
  },
  reviewer: { uid: string; displayName: string }
): Promise<{ request: AccountRequest; user: User }> {
  const requestRef = db.collection('accountRequests').doc(requestId);
  const now = new Date().toISOString();

  let approvedReq: AccountRequest | null = null;
  let approvedUser: User | null = null;

  // Run in transaction to guarantee atomicity and idempotency
  await db.runTransaction(async (transaction) => {
    const reqDoc = await transaction.get(requestRef);
    if (!reqDoc.exists) {
      throw new NotFoundError(`Account request ${requestId} not found`);
    }

    const reqData = reqDoc.data() as AccountRequest;

    if (reqData.status === 'approved') {
      // Idempotent retry: do not re-allocate EMS ID
      logger.info(`Account request ${requestId} is already approved. Returning current record.`);
      const uDoc = await transaction.get(db.collection('users').doc(reqData.uid!));
      approvedReq = reqData;
      approvedUser = uDoc.data() as User;
      return;
    }

    if (reqData.status === 'rejected') {
      throw new ConflictError('Cannot approve a previously rejected account request without resubmission');
    }

    // Allocate EMS ID
    const emsId = options.customEmsId || (await allocateNextEmsId());
    const targetUid = reqData.uid || `discord_${reqData.discordUserId}`;
    const userRef = db.collection('users').doc(targetUid);
    const userDoc = await transaction.get(userRef);

    if (!userDoc.exists) {
      throw new NotFoundError(`Corresponding user ${targetUid} not found`);
    }

    const userData = userDoc.data() as User;
    const roleIds = options.initialRoleIds && options.initialRoleIds.length > 0 
      ? options.initialRoleIds 
      : [SYSTEM_ROLE_IDS.EMS_MEMBER];

    approvedUser = {
      ...userData,
      emsId,
      roleIds,
      accountStatus: 'approved',
      approvedAt: now,
      approvedBy: reviewer.uid,
      updatedAt: now,
    };

    approvedReq = {
      ...reqData,
      status: 'approved',
      reviewedAt: now,
      reviewedBy: reviewer.uid,
      reviewerName: reviewer.displayName,
      reviewNotes: options.reviewNotes || 'Approved by administrator',
    };

    transaction.set(userRef, approvedUser);
    transaction.set(requestRef, approvedReq);
  });

  if (!approvedReq || !approvedUser) {
    throw new NotFoundError('Failed to complete approval process');
  }

  const finalReq = approvedReq as AccountRequest;
  const finalUser = approvedUser as User;

  await createAuditLog({
    actorUid: reviewer.uid,
    actorDisplayName: reviewer.displayName,
    action: 'approve_account_request',
    targetType: 'account_request',
    targetId: requestId,
    reason: options.reviewNotes || null,
    metadata: {
      allocatedEmsId: finalUser.emsId,
      assignedRoles: finalUser.roleIds,
      memberUid: finalUser.uid,
    },
  });

  return { request: finalReq, user: finalUser };
}

/**
 * Rejects an account request and updates user status.
 */
export async function rejectAccountRequest(
  requestId: string,
  options: { reviewNotes: string },
  reviewer: { uid: string; displayName: string }
): Promise<{ request: AccountRequest; user: User }> {
  const requestRef = db.collection('accountRequests').doc(requestId);
  const now = new Date().toISOString();

  let rejectedReq: AccountRequest | null = null;
  let rejectedUser: User | null = null;

  await db.runTransaction(async (transaction) => {
    const reqDoc = await transaction.get(requestRef);
    if (!reqDoc.exists) {
      throw new NotFoundError(`Account request ${requestId} not found`);
    }

    const reqData = reqDoc.data() as AccountRequest;

    if (reqData.status === 'approved') {
      throw new ConflictError('Cannot reject an already approved account request. Use member suspension instead.');
    }

    const targetUid = reqData.uid || `discord_${reqData.discordUserId}`;
    const userRef = db.collection('users').doc(targetUid);
    const userDoc = await transaction.get(userRef);

    if (userDoc.exists) {
      const userData = userDoc.data() as User;
      rejectedUser = {
        ...userData,
        accountStatus: 'rejected',
        rejectionReason: options.reviewNotes,
        updatedAt: now,
      };
      transaction.set(userRef, rejectedUser);
    }

    rejectedReq = {
      ...reqData,
      status: 'rejected',
      reviewedAt: now,
      reviewedBy: reviewer.uid,
      reviewerName: reviewer.displayName,
      reviewNotes: options.reviewNotes,
    };

    transaction.set(requestRef, rejectedReq);
  });

  const finalReq = rejectedReq as unknown as AccountRequest;
  const finalUser = rejectedUser as unknown as User;

  if (!finalReq) {
    throw new NotFoundError('Failed to reject account request');
  }

  // Revoke token sessions
  try {
    if (finalReq.uid) {
      await firebaseAuth.revokeRefreshTokens(finalReq.uid);
    }
  } catch (err) {
    logger.warn('Could not revoke refresh tokens for rejected user', { uid: finalReq.uid });
  }

  await createAuditLog({
    actorUid: reviewer.uid,
    actorDisplayName: reviewer.displayName,
    action: 'reject_account_request',
    targetType: 'account_request',
    targetId: requestId,
    reason: options.reviewNotes,
    metadata: { discordUserId: finalReq.discordUserId },
  });

  return { request: finalReq, user: finalUser };
}
