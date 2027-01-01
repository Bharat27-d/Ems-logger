import { db } from '../../config/firebase.js';
import { PatientCareReport, User } from '@ems/shared';
import { createAuditLog } from '../audit/auditService.js';
import { getActiveSession } from '../attendance/attendanceService.js';

export async function createEpcrReport(
  user: User,
  data: Omit<PatientCareReport, 'id' | 'memberUid' | 'memberName' | 'emsId' | 'createdAt' | 'updatedAt'>
): Promise<PatientCareReport> {
  const ref = db.collection('epcrReports').doc();
  const now = new Date().toISOString();

  let sessionId = data.sessionId || null;
  if (!sessionId) {
    const active = await getActiveSession(user.uid);
    if (active) sessionId = active.id;
  }

  const report: PatientCareReport = {
    id: ref.id,
    sessionId,
    memberUid: user.uid,
    memberName: user.displayName || user.discordDisplayName,
    emsId: user.emsId,
    partnerName: data.partnerName || null,
    patientName: data.patientName,
    patientCid: data.patientCid || null,
    location: data.location,
    incidentType: data.incidentType,
    injuries: data.injuries,
    treatmentGiven: data.treatmentGiven,
    outcome: data.outcome,
    hospital: data.hospital || null,
    billingAmount: Number(data.billingAmount || 0),
    notes: data.notes || null,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(report);

  await createAuditLog({
    actorUid: user.uid,
    actorDisplayName: report.memberName,
    action: 'create_epcr_report',
    targetType: 'epcr',
    targetId: report.id,
    metadata: {
      patientName: report.patientName,
      incidentType: report.incidentType,
      outcome: report.outcome,
      billingAmount: report.billingAmount,
    },
  });

  return report;
}

export async function getEpcrReports(options?: {
  memberUid?: string;
  outcome?: string;
  search?: string;
  limit?: number;
}): Promise<PatientCareReport[]> {
  let query: FirebaseFirestore.Query = db.collection('epcrReports');
  if (options?.memberUid) {
    query = query.where('memberUid', '==', options.memberUid);
  }
  if (options?.outcome && options.outcome !== 'all') {
    query = query.where('outcome', '==', options.outcome);
  }

  const snapshot = await query.get();
  let reports = snapshot.docs.map((d) => d.data() as PatientCareReport);

  if (options?.search) {
    const s = options.search.toLowerCase().trim();
    reports = reports.filter(
      (r) =>
        r.patientName.toLowerCase().includes(s) ||
        r.memberName.toLowerCase().includes(s) ||
        r.location.toLowerCase().includes(s) ||
        r.incidentType.toLowerCase().includes(s) ||
        (r.emsId && r.emsId.toLowerCase().includes(s))
    );
  }

  reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (options?.limit) {
    return reports.slice(0, options.limit);
  }
  return reports;
}
