import { db } from '../../config/firebase.js';
import { CorrectionRequest, CorrectionRequestType, AttendanceSession, User } from '@ems/shared';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { calculateSessionDuration } from '../calculations/timeEngine.js';
import { createAuditLog } from '../audit/auditService.js';
import { logger } from '../../utils/logger.js';
import { sendDiscordNotification } from '../notifications/discordWebhookService.js';

export async function createCorrectionRequest(
  data: {
    requestType?: CorrectionRequestType;
    sessionId?: string;
    requestedClockInAt: string;
    requestedClockOutAt: string;
    reason: string;
  },
  requester: { uid: string; displayName: string }
): Promise<CorrectionRequest> {
  const requestType: CorrectionRequestType = data.requestType || 'edit_session';
  let originalClockInAt = data.requestedClockInAt;
  let originalClockOutAt: string | null = null;
  let targetMemberUid = requester.uid;
  const sessionId = requestType === 'missed_shift' ? 'missed_shift' : (data.sessionId || '');

  if (requestType === 'edit_session') {
    const sessionDoc = await db.collection('attendanceSessions').doc(sessionId).get();
    if (!sessionDoc.exists) {
      throw new NotFoundError(`Attendance session ${sessionId} not found`);
    }

    const session = sessionDoc.data() as AttendanceSession;
    targetMemberUid = session.memberUid;
    originalClockInAt = session.clockInAt;
    originalClockOutAt = session.clockOutAt;

    const existingPending = await db
      .collection('correctionRequests')
      .where('sessionId', '==', sessionId)
      .where('status', '==', 'pending')
      .get();

    if (!existingPending.empty) {
      throw new ConflictError('A pending correction request already exists for this attendance session');
    }
  }

  const requestRef = db.collection('correctionRequests').doc();
  const now = new Date().toISOString();

  const request: CorrectionRequest = {
    id: requestRef.id,
    requestType,
    sessionId,
    memberUid: targetMemberUid,
    requestedBy: requester.uid,
    requestedByName: requester.displayName,
    originalClockInAt,
    originalClockOutAt,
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
    action: requestType === 'missed_shift' ? 'create_missed_shift_request' : 'create_correction_request',
    targetType: 'correction',
    targetId: request.id,
    reason: data.reason,
    metadata: {
      requestType,
      sessionId,
      requestedClockInAt: data.requestedClockInAt,
      requestedClockOutAt: data.requestedClockOutAt,
    },
  });

  void sendDiscordNotification('request', {
    title: requestType === 'missed_shift' ? '🕒 Missed Shift Request' : '📝 Duty Correction Request',
    color: 0x3b82f6,
    fields: [
      { name: 'Applicant', value: requester.displayName, inline: true },
      { name: 'Type', value: requestType === 'missed_shift' ? 'Missed Shift' : 'Edit Existing Shift', inline: true },
      { name: 'Reason', value: data.reason },
    ],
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

    const isMissedShift = reqData.requestType === 'missed_shift' || reqData.sessionId === 'missed_shift';

    let existingSession: AttendanceSession | null = null;
    let memberSnapshotUser: User | null = null;
    let sessionRef: FirebaseFirestore.DocumentReference;

    if (isMissedShift) {
      sessionRef = db.collection('attendanceSessions').doc();
      const userDoc = await transaction.get(db.collection('users').doc(reqData.memberUid));
      if (!userDoc.exists) {
        throw new NotFoundError(`Member ${reqData.memberUid} not found`);
      }
      memberSnapshotUser = userDoc.data() as User;
    } else {
      sessionRef = db.collection('attendanceSessions').doc(reqData.sessionId);
      const sessionDoc = await transaction.get(sessionRef);
      if (!sessionDoc.exists) {
        throw new NotFoundError(`Underlying session ${reqData.sessionId} not found`);
      }
      existingSession = sessionDoc.data() as AttendanceSession;
    }

    finalReq = {
      ...reqData,
      status: options.status,
      reviewedBy: reviewer.uid,
      reviewedByName: reviewer.displayName,
      reviewedAt: now,
      reviewNotes: options.reviewNotes,
    };

    if (options.status === 'approved') {
      const durationSeconds = calculateSessionDuration(
        reqData.requestedClockInAt,
        reqData.requestedClockOutAt
      ) || 0;

      if (isMissedShift && memberSnapshotUser) {
        finalReq.sessionId = sessionRef.id;
        finalSession = {
          id: sessionRef.id,
          memberUid: memberSnapshotUser.uid,
          discordUserId: memberSnapshotUser.discordUserId,
          emsIdSnapshot: memberSnapshotUser.emsId,
          displayNameSnapshot: memberSnapshotUser.displayName || memberSnapshotUser.discordDisplayName,
          clockInAt: reqData.requestedClockInAt,
          clockOutAt: reqData.requestedClockOutAt,
          durationSeconds,
          status: 'completed',
          createdAt: now,
          updatedAt: now,
          correctedAt: now,
          correctedBy: reviewer.uid,
          correctionReason: `Missed shift approved: ${reqData.reason}`,
        };
      } else if (existingSession) {
        finalSession = {
          ...existingSession,
          clockInAt: reqData.requestedClockInAt,
          clockOutAt: reqData.requestedClockOutAt,
          durationSeconds,
          status: 'completed',
          correctedAt: now,
          correctedBy: reviewer.uid,
          correctionReason: reqData.reason,
          updatedAt: now,
        };
      }

      if (finalSession) {
        transaction.set(sessionRef, finalSession);
      }
    }

    transaction.set(requestRef, finalReq);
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
      requestType: reviewedRequest.requestType || 'edit_session',
      sessionId: reviewedRequest.sessionId,
      decision: options.status,
      ...(finalSession ? { newDuration: finalSession.durationSeconds } : {}),
    },
  });

  return { request: reviewedRequest, session: finalSession };
}
