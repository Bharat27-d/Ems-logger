import { db } from '../../config/firebase.js';
import {
  DepartmentAnnouncement,
  SopProtocol,
  MemberDisciplineRecord,
  User,
} from '@ems/shared';
import { NotFoundError } from '../../utils/errors.js';
import { createAuditLog } from '../audit/auditService.js';

const DEFAULT_SOP_PROTOCOLS: Omit<SopProtocol, 'id' | 'updatedAt'>[] = [
  {
    category: 'ten_codes',
    code: '10-8',
    title: 'Available / In Service',
    description: 'Unit is staffed, cleared from previous call, and ready for dispatch.',
    sortOrder: 10,
  },
  {
    category: 'ten_codes',
    code: '10-97',
    title: 'En Route to Scene',
    description: 'Responding to an active emergency call with lights and sirens as authorized.',
    sortOrder: 20,
  },
  {
    category: 'ten_codes',
    code: '10-23',
    title: 'Arrived on Scene',
    description: 'Unit has arrived at incident location; assessing scene safety and patients.',
    sortOrder: 30,
  },
  {
    category: 'ten_codes',
    code: '10-15',
    title: 'Transporting Patient',
    description: 'Patient stabilized for transport and en route to designated hospital.',
    sortOrder: 40,
  },
  {
    category: 'ten_codes',
    code: '10-7',
    title: 'Out of Service / Break',
    description: 'Unit temporarily unavailable (restock, refueling, or personal break).',
    sortOrder: 50,
  },
  {
    category: 'billing',
    code: 'MED-01',
    title: 'Field First Aid / Bandage & Stabilization',
    amount: 250,
    description: 'Minor lacerations, contusions, and field stabilization without hospital transport.',
    sortOrder: 10,
  },
  {
    category: 'billing',
    code: 'MED-02',
    title: 'Emergency Resuscitation & Transport',
    amount: 750,
    description: 'CPR/AED intervention, airway stabilization, and ambulance transport to ER.',
    sortOrder: 20,
  },
  {
    category: 'billing',
    code: 'MED-03',
    title: 'Trauma Surgery / ICU Admission',
    amount: 1500,
    description: 'Severe GSW, major MVA trauma, blood transfusion, and surgical stabilization.',
    sortOrder: 30,
  },
  {
    category: 'billing',
    code: 'MED-04',
    title: 'MedEvac Air Rescue Extraction',
    amount: 2000,
    description: 'Helicopter dispatch and remote/mountain patient extraction.',
    sortOrder: 40,
  },
  {
    category: 'protocol',
    code: 'SOP-1',
    title: 'Scene Safety First',
    description: 'Never enter an active shootout or unsecured hostile scene. Stage 1 block away until PD clears the perimeter.',
    sortOrder: 10,
  },
  {
    category: 'protocol',
    code: 'SOP-2',
    title: 'Duty Logging & Break Compliance',
    description: 'Always select your assigned unit and hospital on clock-in. Switch to 10-7 Break if stepping away for more than 10 minutes.',
    sortOrder: 20,
  },
  {
    category: 'protocol',
    code: 'SOP-3',
    title: 'ePCR Documentation',
    description: 'Log a Patient Care Report for every major trauma, hospital transport, or ICU/DOA incident before ending your shift.',
    sortOrder: 30,
  },
];

// ============================================================================
// Announcements & Shift Handover
// ============================================================================

export async function listAnnouncements(category?: string): Promise<DepartmentAnnouncement[]> {
  let query: FirebaseFirestore.Query = db.collection('announcements');
  if (category && category !== 'all') {
    query = query.where('category', '==', category);
  }
  const snap = await query.get();
  const list = snap.docs.map((d) => d.data() as DepartmentAnnouncement);
  return list.sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export async function createAnnouncement(
  actor: { uid: string; displayName: string },
  data: Omit<DepartmentAnnouncement, 'id' | 'authorUid' | 'authorName' | 'createdAt' | 'updatedAt'>
): Promise<DepartmentAnnouncement> {
  const ref = db.collection('announcements').doc();
  const now = new Date().toISOString();
  const item: DepartmentAnnouncement = {
    id: ref.id,
    ...data,
    authorUid: actor.uid,
    authorName: actor.displayName,
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(item);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'create_announcement',
    targetType: 'announcement',
    targetId: item.id,
    metadata: { title: item.title, category: item.category, pinned: item.pinned },
  });

  return item;
}

export async function toggleAnnouncementPin(
  id: string,
  pinned: boolean,
  actor: { uid: string; displayName: string }
): Promise<DepartmentAnnouncement> {
  const ref = db.collection('announcements').doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new NotFoundError(`Announcement ${id} not found`);

  const updated: DepartmentAnnouncement = {
    ...(doc.data() as DepartmentAnnouncement),
    pinned,
    updatedAt: new Date().toISOString(),
  };
  await ref.set(updated);
  return updated;
}

export async function deleteAnnouncement(id: string, actor: { uid: string; displayName: string }): Promise<void> {
  const ref = db.collection('announcements').doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new NotFoundError(`Announcement ${id} not found`);
  await ref.delete();

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'delete_announcement',
    targetType: 'announcement',
    targetId: id,
  });
}

// ============================================================================
// SOPs, 10-Codes & Billing Protocols
// ============================================================================

export async function listSopProtocols(category?: string): Promise<SopProtocol[]> {
  const snap = await db.collection('sopProtocols').get();

  let items: SopProtocol[];
  if (snap.empty) {
    const now = new Date().toISOString();
    const batch = db.batch();
    items = DEFAULT_SOP_PROTOCOLS.map((item) => {
      const ref = db.collection('sopProtocols').doc();
      const record: SopProtocol = {
        id: ref.id,
        ...item,
        updatedAt: now,
        updatedBy: 'system_seed',
      };
      batch.set(ref, record);
      return record;
    });
    await batch.commit();
  } else {
    items = snap.docs.map((d) => d.data() as SopProtocol);
  }

  if (category && category !== 'all') {
    items = items.filter((i) => i.category === category);
  }

  return items.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

export async function createSopProtocol(
  data: Omit<SopProtocol, 'id' | 'updatedAt' | 'updatedBy'>,
  actor: { uid: string; displayName: string }
): Promise<SopProtocol> {
  const ref = db.collection('sopProtocols').doc();
  const record: SopProtocol = {
    id: ref.id,
    ...data,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.displayName,
  };
  await ref.set(record);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'create_sop_protocol',
    targetType: 'sop',
    targetId: record.id,
    metadata: { title: record.title, category: record.category },
  });

  return record;
}

export async function deleteSopProtocol(id: string, actor: { uid: string; displayName: string }): Promise<void> {
  const ref = db.collection('sopProtocols').doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new NotFoundError(`SOP protocol ${id} not found`);
  await ref.delete();

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'delete_sop_protocol',
    targetType: 'sop',
    targetId: id,
  });
}

// ============================================================================
// Member Discipline & Commendations
// ============================================================================

export async function listMemberDiscipline(memberUid?: string): Promise<MemberDisciplineRecord[]> {
  let query: FirebaseFirestore.Query = db.collection('memberDiscipline');
  if (memberUid) {
    query = query.where('memberUid', '==', memberUid);
  }
  const snap = await query.get();
  const list = snap.docs.map((d) => d.data() as MemberDisciplineRecord);
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function createMemberDiscipline(
  member: User,
  data: { type: 'strike' | 'warning' | 'commendation'; reason: string; expiresAt?: string | null },
  actor: { uid: string; displayName: string }
): Promise<MemberDisciplineRecord> {
  const ref = db.collection('memberDiscipline').doc();
  const record: MemberDisciplineRecord = {
    id: ref.id,
    memberUid: member.uid,
    memberName: member.displayName || member.discordDisplayName,
    emsId: member.emsId,
    type: data.type,
    reason: data.reason,
    issuedByUid: actor.uid,
    issuedByName: actor.displayName,
    expiresAt: data.expiresAt || null,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  await ref.set(record);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: `issue_${data.type}`,
    targetType: 'discipline',
    targetId: record.id,
    reason: data.reason,
    metadata: { memberUid: member.uid, memberName: record.memberName },
  });

  return record;
}

export async function toggleDisciplineActive(
  id: string,
  isActive: boolean,
  actor: { uid: string; displayName: string }
): Promise<MemberDisciplineRecord> {
  const ref = db.collection('memberDiscipline').doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new NotFoundError(`Discipline record ${id} not found`);

  const updated: MemberDisciplineRecord = {
    ...(doc.data() as MemberDisciplineRecord),
    isActive,
  };
  await ref.set(updated);

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: isActive ? 'reactivate_discipline' : 'clear_discipline',
    targetType: 'discipline',
    targetId: id,
  });

  return updated;
}
