import { db } from '../../config/firebase.js';
import { AuditLog } from '@ems/shared';
import { logger } from '../../utils/logger.js';

export async function createAuditLog(params: {
  actorUid: string;
  actorDisplayName: string;
  action: string;
  targetType: AuditLog['targetType'];
  targetId: string;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<AuditLog> {
  const logRef = db.collection('auditLogs').doc();
  const timestamp = new Date().toISOString();

  const auditEntry: AuditLog = {
    id: logRef.id,
    actorUid: params.actorUid,
    actorDisplayName: params.actorDisplayName,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    timestamp,
    reason: params.reason || null,
    metadata: params.metadata || {},
  };

  try {
    await logRef.set(auditEntry);
    logger.info(`Audit event recorded: [${params.action}] by ${params.actorDisplayName} on ${params.targetType}:${params.targetId}`);
  } catch (err) {
    logger.error('Failed to write audit log entry', { error: (err as Error).message, entry: auditEntry });
  }

  return auditEntry;
}

export async function getAuditLogs(options?: {
  limit?: number;
  targetType?: string;
  actorUid?: string;
}): Promise<AuditLog[]> {
  const limit = options?.limit || 100;

  try {
    let query: FirebaseFirestore.Query = db.collection('auditLogs').orderBy('timestamp', 'desc');

    if (options?.targetType) {
      query = query.where('targetType', '==', options.targetType);
    }
    if (options?.actorUid) {
      query = query.where('actorUid', '==', options.actorUid);
    }

    query = query.limit(limit);
    const snapshot = await query.get();
    return snapshot.docs.map((doc) => doc.data() as AuditLog);
  } catch (err: any) {
    if (err?.code === 9 || err?.message?.includes('requires an index')) {
      logger.warn('Audit logs composite index not yet active; sorting in-memory.');
      let fallbackQuery: FirebaseFirestore.Query = db.collection('auditLogs');
      if (options?.targetType) {
        fallbackQuery = fallbackQuery.where('targetType', '==', options.targetType);
      }
      if (options?.actorUid) {
        fallbackQuery = fallbackQuery.where('actorUid', '==', options.actorUid);
      }
      fallbackQuery = fallbackQuery.limit(limit);
      const snapshot = await fallbackQuery.get();
      const logs = snapshot.docs.map((doc) => doc.data() as AuditLog);
      return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }
    throw err;
  }
}
