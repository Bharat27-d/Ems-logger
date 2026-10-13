import { db } from '../../config/firebase.js';
import { CorrectionRequest, AttendanceSession } from '@ems/shared';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { calculateSessionDuration } from '../calculations/timeEngine.js';
import { createAuditLog } from '../audit/auditService.js';
import { logger } from '../../utils/logger.js';

export async function createCorrectionRequest(
  data: {
    sessionId: string;
    requestedClockInAt: string;
    requestedClockOutAt: string;
    reason: string;
  },
  requester: { uid: string; displayName: string }
): Promise<CorrectionRequest> {
  const sessionDoc = await db.collection('attendanceSessions').doc(data.sessionId).get();
  if (!sessionDoc.exists) {
    throw new NotFoundError(`Attendance session ${data.sessionId} not found`);
  }

  const session = sessionDoc.data() as AttendanceSession;

  // Check if existing pending correction exists for this session
  const existingPending = await db
    .collection('correctionRequests')
    .where('sessionId', '==', data.sessionId)
    .where('status', '==', 'pending')
    .get();

  if (!existingPending.empty) {
    throw new ConflictError('A pending correction request already exists for this attendance session');
  }

  const requestRef = db.collection('correctionRequests').doc();
  const now = new Date().toISOString();

  const request: CorrectionRequest = {
    id: requestRef.id,
    sessionId: data.sessionId,
    memberUid: session.memberUid,
    requestedBy: requester.uid,
    requestedByName: requester.displayName,
    originalClockInAt: session.clockInAt,
    originalClockOutAt: session.clockOutAt,
    requestedClockInAt: data.requestedClockInAt,
    requestedClockOutAt: data.requestedClockOutAt,
    reason: data.reason,
    status: 'pending',
    createdAt: now,
  };

  await requestRef.set(request);

  await createAuditLog({
    actorUid: requester.uid,
    actorDisplayName: requester.displayName,
    action: 'create_correction_request',
    targetType: 'correction',
    targetId: request.id,
    reason: data.reason,
    metadata: {
      sessionId: data.sessionId,
      requestedClockInAt: data.requestedClockInAt,
      requestedClockOutAt: data.requestedClockOutAt,
    },
  });

  return request;
}

export async function getCorrectionRequests(status?: string): Promise<CorrectionRequest[]> {
  try {
    let query: FirebaseFirestore.Query = db.collection('correctionRequests');
    if (status && status !== 'all') {
      query = query.where('status', '==', status);
    }
    const snapshot = await query.orderBy('createdAt', 'desc').get();
    return snapshot.docs.map((doc) => doc.data() as CorrectionRequest);
  } catch (err: any) {
    if (err?.code === 9 || err?.message?.includes('requires an index')) {
      logger.warn('Correction requests composite index not yet active; sorting in-memory.');
      let fallbackQuery: FirebaseFirestore.Query = db.collection('correctionRequests');
      if (status && status !== 'all') {
        fallbackQuery = fallbackQuery.where('status', '==', status);
      }
      const snapshot = await fallbackQuery.get();
      const records = snapshot.docs.map((doc) => doc.data() as CorrectionRequest);
      return records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    throw err;
  }
}

export async function reviewCorrectionRequest(
  requestId: string,
  options: { status: 'approved' | 'rejected'; reviewNotes: string },
  reviewer: { uid: string; displayName: string }
): Promise<{ request: CorrectionRequest; session?: AttendanceSession }> {
  const requestRef = db.collection('correctionRequests').doc(requestId);
  const now = new Date().toISOString();

  let finalReq: CorrectionRequest | null = null;
  let finalSession: AttendanceSession | undefined;

  await db.runTransaction(async (transaction) => {
    const reqDoc = await transaction.get(requestRef);
    if (!reqDoc.exists) {
      throw new NotFoundError(`Correction request ${requestId} not found`);
    }

    const reqData = reqDoc.data() as CorrectionRequest;
    if (reqData.status !== 'pending') {
      throw new ConflictError(`This correction request has already been reviewed (${reqData.status})`);
    }

    const sessionRef = db.collection('attendanceSessions').doc(reqData.sessionId);
    const sessionDoc = await transaction.get(sessionRef);

    if (!sessionDoc.exists) {
      throw new NotFoundError(`Underlying session ${reqData.sessionId} not found`);
    }

    const session = sessionDoc.data() as AttendanceSession;

    finalReq = {
      ...reqData,
      status: options.status,
      reviewedBy: reviewer.uid,
      reviewedByName: reviewer.displayName,
      reviewedAt: now,
      reviewNotes: options.reviewNotes,
    };

    transaction.set(requestRef, finalReq);

    if (options.status === 'approved') {
      const durationSeconds = calculateSessionDuration(
        reqData.requestedClockInAt,
        reqData.requestedClockOutAt
      ) || 0;

      finalSession = {
        ...session,
        clockInAt: reqData.requestedClockInAt,
        clockOutAt: reqData.requestedClockOutAt,
        durationSeconds,
        status: 'completed',
        correctedAt: now,
        correctedBy: reviewer.uid,
        correctionReason: reqData.reason,
        updatedAt: now,
      };

      transaction.set(sessionRef, finalSession);
    }
  });

  if (!finalReq) {
    throw new NotFoundError('Failed to review correction request');
  }

  const reviewedRequest = finalReq as CorrectionRequest;

  logger.info(`Correction request ${requestId} reviewed: ${options.status} by ${reviewer.displayName}`);

  await createAuditLog({
    actorUid: reviewer.uid,
    actorDisplayName: reviewer.displayName,
    action: `review_correction_${options.status}`,
    targetType: 'correction',
    targetId: requestId,
    reason: options.reviewNotes,
    metadata: {
      sessionId: reviewedRequest.sessionId,
      decision: options.status,
      ...(finalSession ? { newDuration: finalSession.durationSeconds } : {}),
    },
  });

  return { request: reviewedRequest, session: finalSession };
}
