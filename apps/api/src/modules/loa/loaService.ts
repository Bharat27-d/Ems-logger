import { db } from '../../config/firebase.js';
import { LoaRequest, User } from '@ems/shared';
import { NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js';
import { createAuditLog } from '../audit/auditService.js';
import { sendDiscordNotification } from '../notifications/discordWebhookService.js';

export async function createLoaRequest(
  user: User,
  data: { startDate: string; endDate: string; reason: string }
): Promise<LoaRequest> {
  const ref = db.collection('loaRequests').doc();
  const now = new Date().toISOString();

  const loa: LoaRequest = {
    id: ref.id,
    memberUid: user.uid,
    memberName: user.displayName || user.discordDisplayName,
    emsId: user.emsId,
    emsRank: user.emsRank || null,
    startDate: data.startDate,
    endDate: data.endDate,
    reason: data.reason,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(loa);

  await createAuditLog({
    actorUid: user.uid,
    actorDisplayName: loa.memberName,
    action: 'create_loa_request',
    targetType: 'loa',
    targetId: loa.id,
    reason: data.reason,
    metadata: { startDate: data.startDate, endDate: data.endDate },
  });

  void sendDiscordNotification('request', {
    title: '📅 New LOA Request Submitted',
    color: 0xf59e0b,
    fields: [
      { name: 'Member', value: `${loa.memberName} (${loa.emsId || 'N/A'})`, inline: true },
      { name: 'Dates', value: `${data.startDate} → ${data.endDate}`, inline: true },
      { name: 'Reason', value: data.reason },
    ],
  });

  return loa;
}

export async function getLoaRequests(options?: {
  memberUid?: string;
  status?: string;
}): Promise<LoaRequest[]> {
  let query: FirebaseFirestore.Query = db.collection('loaRequests');
  if (options?.memberUid) {
    query = query.where('memberUid', '==', options.memberUid);
  }
  if (options?.status && options.status !== 'all') {
    query = query.where('status', '==', options.status);
  }

  const snapshot = await query.get();
  const items = snapshot.docs.map((d) => d.data() as LoaRequest);
  return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function reviewLoaRequest(
  id: string,
  decision: { status: 'approved' | 'rejected'; reviewNotes: string },
  reviewer: { uid: string; displayName: string }
): Promise<LoaRequest> {
  const ref = db.collection('loaRequests').doc(id);
  const doc = await ref.get();
  if (!doc.exists) {
    throw new NotFoundError(`LOA request ${id} not found`);
  }

  const current = doc.data() as LoaRequest;
  if (current.status !== 'pending') {
    throw new ConflictError(`LOA request has already been ${current.status}`);
  }

  const now = new Date().toISOString();
  const updated: LoaRequest = {
    ...current,
    status: decision.status,
    reviewedBy: reviewer.uid,
    reviewedByName: reviewer.displayName,
    reviewedAt: now,
    reviewNotes: decision.reviewNotes,
    updatedAt: now,
  };

  await ref.set(updated);

  await createAuditLog({
    actorUid: reviewer.uid,
    actorDisplayName: reviewer.displayName,
    action: `review_loa_${decision.status}`,
    targetType: 'loa',
    targetId: id,
    reason: decision.reviewNotes,
    metadata: { memberUid: current.memberUid, startDate: current.startDate, endDate: current.endDate },
  });

  void sendDiscordNotification('request', {
    title: decision.status === 'approved' ? '✅ LOA Request Approved' : '❌ LOA Request Rejected',
    color: decision.status === 'approved' ? 0x10b981 : 0xef4444,
    fields: [
      { name: 'Member', value: `${current.memberName} (${current.emsId || 'N/A'})`, inline: true },
      { name: 'Dates', value: `${current.startDate} → ${current.endDate}`, inline: true },
      { name: 'Reviewed By', value: reviewer.displayName, inline: true },
      { name: 'Notes', value: decision.reviewNotes },
    ],
  });

  return updated;
}

export async function cancelLoaRequest(id: string, user: { uid: string; displayName: string }): Promise<LoaRequest> {
  const ref = db.collection('loaRequests').doc(id);
  const doc = await ref.get();
  if (!doc.exists) {
    throw new NotFoundError(`LOA request ${id} not found`);
  }

  const current = doc.data() as LoaRequest;
  if (current.memberUid !== user.uid) {
    throw new ForbiddenError('You can only cancel your own LOA requests');
  }
  if (current.status === 'rejected' || current.status === 'cancelled') {
    throw new ConflictError(`Cannot cancel an LOA request with status ${current.status}`);
  }

  const updated: LoaRequest = {
    ...current,
    status: 'cancelled',
    updatedAt: new Date().toISOString(),
  };

  await ref.set(updated);
  return updated;
}

/**
 * Returns Set of member UIDs currently covered by an approved LOA for the given YYYY-MM-DD date.
 */
export async function getActiveLoaMemberUids(todayYmd: string): Promise<Set<string>> {
  const snapshot = await db.collection('loaRequests').where('status', '==', 'approved').get();
  const active = new Set<string>();
  snapshot.docs.forEach((doc) => {
    const loa = doc.data() as LoaRequest;
    if (loa.startDate <= todayYmd && loa.endDate >= todayYmd) {
      active.add(loa.memberUid);
    }
  });
  return active;
}
