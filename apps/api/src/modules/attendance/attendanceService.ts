import { db } from '../../config/firebase.js';
import {
  AttendanceSession,
  User,
  DutyStatusCode,
  ActiveRosterEntry,
  LoaRequest,
  PatientCareReport,
} from '@ems/shared';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/errors.js';
import { calculateSessionDuration } from '../calculations/timeEngine.js';
import { createAuditLog } from '../audit/auditService.js';
import { logger } from '../../utils/logger.js';
import { getSystemSettings } from '../settings/settingsService.js';
import { sendDiscordNotification, formatDurationCompact } from '../notifications/discordWebhookService.js';

export interface MemberAttendanceState {
  memberUid: string;
  activeSessionId: string | null;
  clockInAt: string | null;
  updatedAt: string;
}

/**
 * Returns current active session for a member if one exists.
 */
export async function getActiveSession(memberUid: string): Promise<AttendanceSession | null> {
  const stateDoc = await db.collection('memberAttendanceState').doc(memberUid).get();
  if (!stateDoc.exists) return null;

  const state = stateDoc.data() as MemberAttendanceState;
  if (!state.activeSessionId) return null;

  const sessionDoc = await db.collection('attendanceSessions').doc(state.activeSessionId).get();
  if (!sessionDoc.exists) return null;

  return sessionDoc.data() as AttendanceSession;
}

/**
 * Transaction-safe Clock-In.
 * Invariant: A member can have at most ONE active session.
 * Uses atomic per-member state lock to prevent concurrent duplicate sessions.
 */
export async function clockInMember(
  user: User,
  options?: {
    notes?: string;
    unitCallsign?: string;
    station?: string;
    partnerName?: string;
    dutyStatusCode?: DutyStatusCode;
  }
): Promise<AttendanceSession> {
  const stateRef = db.collection('memberAttendanceState').doc(user.uid);
  const sessionRef = db.collection('attendanceSessions').doc();
  const now = new Date().toISOString();

  const newSession: AttendanceSession = {
    id: sessionRef.id,
    memberUid: user.uid,
    discordUserId: user.discordUserId,
    emsIdSnapshot: user.emsId,
    displayNameSnapshot: user.displayName || user.discordDisplayName,
    clockInAt: now,
    clockOutAt: null,
    durationSeconds: null,
    status: 'in_progress',
    createdAt: now,
    updatedAt: now,
    unitCallsign: options?.unitCallsign || user.callsignNumber || null,
    station: options?.station || null,
    partnerName: options?.partnerName || null,
    dutyStatusCode: options?.dutyStatusCode || '10-8',
    notes: options?.notes || null,
    breakStartedAt: null,
    totalBreakSeconds: 0,
  };

  await db.runTransaction(async (transaction) => {
    const stateDoc = await transaction.get(stateRef);
    if (stateDoc.exists) {
      const state = stateDoc.data() as MemberAttendanceState;
      if (state.activeSessionId) {
        throw new ConflictError('You already have an active duty session in progress');
      }
    }

    transaction.set(sessionRef, newSession);
    transaction.set(stateRef, {
      memberUid: user.uid,
      activeSessionId: sessionRef.id,
      clockInAt: now,
      updatedAt: now,
    });
  });

  logger.info(`Member clocked in: ${user.displayName} (${user.uid}), session: ${sessionRef.id}`);

  await createAuditLog({
    actorUid: user.uid,
    actorDisplayName: user.displayName || user.discordDisplayName,
    action: 'clock_in',
    targetType: 'session',
    targetId: sessionRef.id,
    reason: options?.notes || null,
    metadata: {
      clockInAt: now,
      emsId: user.emsId,
      unitCallsign: newSession.unitCallsign,
      station: newSession.station,
      dutyStatusCode: newSession.dutyStatusCode,
    },
  });

  void sendDiscordNotification('clock', {
    title: '🚑 Medic Clocked In',
    color: 0x10b981,
    fields: [
      { name: 'Medic', value: `${newSession.displayNameSnapshot} (${user.emsId || 'N/A'})`, inline: true },
      { name: 'Unit', value: newSession.unitCallsign || 'Unassigned', inline: true },
      { name: 'Station', value: newSession.station || 'Not specified', inline: true },
      { name: 'Status', value: newSession.dutyStatusCode || '10-8', inline: true },
      ...(newSession.partnerName ? [{ name: 'Partner', value: newSession.partnerName, inline: true }] : []),
    ],
  });

  return newSession;
}

/**
 * Live update unit, station, partner, 10-code status, or break state for active duty session.
 */
export async function updateActiveSession(
  user: User,
  updates: {
    unitCallsign?: string | null;
    station?: string | null;
    partnerName?: string | null;
    dutyStatusCode?: DutyStatusCode;
    notes?: string | null;
    breakAction?: 'start' | 'end';
  }
): Promise<AttendanceSession> {
  const stateDoc = await db.collection('memberAttendanceState').doc(user.uid).get();
  if (!stateDoc.exists) {
    throw new NotFoundError('No active duty session found');
  }
  const state = stateDoc.data() as MemberAttendanceState;
  if (!state.activeSessionId) {
    throw new NotFoundError('No active duty session found');
  }

  const sessionRef = db.collection('attendanceSessions').doc(state.activeSessionId);
  const now = new Date().toISOString();
  let updatedSession: AttendanceSession | null = null;

  await db.runTransaction(async (transaction) => {
    const doc = await transaction.get(sessionRef);
    if (!doc.exists) {
      throw new NotFoundError('Active session record not found');
    }
    const session = doc.data() as AttendanceSession;
    if (session.status !== 'in_progress') {
      throw new ConflictError('Cannot update a completed duty session');
    }

    let breakStartedAt = session.breakStartedAt || null;
    let totalBreakSeconds = session.totalBreakSeconds || 0;
    let dutyStatusCode: DutyStatusCode = updates.dutyStatusCode || session.dutyStatusCode || '10-8';

    if (updates.breakAction === 'start') {
      if (breakStartedAt) {
        throw new ConflictError('Break is already active');
      }
      breakStartedAt = now;
      dutyStatusCode = '10-7';
    } else if (updates.breakAction === 'end') {
      if (!breakStartedAt) {
        throw new ConflictError('You are not currently on break');
      }
      const addedBreak = Math.max(
        0,
        Math.floor((new Date(now).getTime() - new Date(breakStartedAt).getTime()) / 1000)
      );
      totalBreakSeconds += addedBreak;
      breakStartedAt = null;
      if (!updates.dutyStatusCode) {
        dutyStatusCode = '10-8';
      }
    }

    updatedSession = {
      ...session,
      ...(updates.unitCallsign !== undefined ? { unitCallsign: updates.unitCallsign } : {}),
      ...(updates.station !== undefined ? { station: updates.station } : {}),
      ...(updates.partnerName !== undefined ? { partnerName: updates.partnerName } : {}),
      ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
      dutyStatusCode,
      breakStartedAt,
      totalBreakSeconds,
      updatedAt: now,
    };

    transaction.set(sessionRef, updatedSession);
  });

  if (!updatedSession) {
    throw new NotFoundError('Failed to update active session');
  }

  return updatedSession;
}

/**
 * Transaction-safe Clock-Out.
 * Calculates authoritative duration from server timestamps minus recorded break time.
 */
export async function clockOutMember(
  user: User,
  options?: { notes?: string; targetSessionId?: string }
): Promise<AttendanceSession> {
  const stateRef = db.collection('memberAttendanceState').doc(user.uid);
  const now = new Date().toISOString();

  let closedSession: AttendanceSession | null = null;

  await db.runTransaction(async (transaction) => {
    const stateDoc = await transaction.get(stateRef);
    if (!stateDoc.exists) {
      throw new NotFoundError('No active duty session found');
    }

    const state = stateDoc.data() as MemberAttendanceState;
    const sessionIdToClose = options?.targetSessionId || state.activeSessionId;

    if (!sessionIdToClose) {
      throw new NotFoundError('No active duty session found to clock out from');
    }

    const sessionRef = db.collection('attendanceSessions').doc(sessionIdToClose);
    const sessionDoc = await transaction.get(sessionRef);

    if (!sessionDoc.exists) {
      throw new NotFoundError('Session document not found');
    }

    const session = sessionDoc.data() as AttendanceSession;

    if (session.status !== 'in_progress' || session.clockOutAt !== null) {
      throw new ConflictError('This duty session has already been closed');
    }

    let finalBreakSeconds = session.totalBreakSeconds || 0;
    if (session.breakStartedAt) {
      finalBreakSeconds += Math.max(
        0,
        Math.floor((new Date(now).getTime() - new Date(session.breakStartedAt).getTime()) / 1000)
      );
    }

    const rawDuration = calculateSessionDuration(session.clockInAt, now) || 0;
    const durationSeconds = Math.max(0, rawDuration - finalBreakSeconds);

    closedSession = {
      ...session,
      clockOutAt: now,
      durationSeconds,
      status: 'completed',
      breakStartedAt: null,
      totalBreakSeconds: finalBreakSeconds,
      notes: options?.notes ?? session.notes ?? null,
      updatedAt: now,
    };

    transaction.set(sessionRef, closedSession);
    transaction.set(stateRef, {
      memberUid: user.uid,
      activeSessionId: null,
      clockInAt: null,
      updatedAt: now,
    });
  });

  if (!closedSession) {
    throw new NotFoundError('Failed to close session');
  }

  const finalSession = closedSession as AttendanceSession;

  logger.info(`Member clocked out: ${user.displayName} (${user.uid}), duration: ${finalSession.durationSeconds}s`);

  await createAuditLog({
    actorUid: user.uid,
    actorDisplayName: user.displayName || user.discordDisplayName,
    action: 'clock_out',
    targetType: 'session',
    targetId: finalSession.id,
    reason: options?.notes || null,
    metadata: {
      clockInAt: finalSession.clockInAt,
      clockOutAt: finalSession.clockOutAt,
      durationSeconds: finalSession.durationSeconds,
      totalBreakSeconds: finalSession.totalBreakSeconds || 0,
    },
  });

  void sendDiscordNotification('clock', {
    title: '🏁 Medic Clocked Out',
    color: 0x64748b,
    fields: [
      { name: 'Medic', value: `${finalSession.displayNameSnapshot} (${user.emsId || 'N/A'})`, inline: true },
      { name: 'Net Duration', value: formatDurationCompact(finalSession.durationSeconds || 0), inline: true },
      { name: 'Unit', value: finalSession.unitCallsign || 'Unassigned', inline: true },
    ],
  });

  return finalSession;
}

/**
 * Supervisor / Admin Force Clock-Out for stuck or overdue shifts.
 */
export async function forceClockOutMember(
  targetUid: string,
  actor: { uid: string; displayName: string },
  options: { clockOutAt?: string; reason: string }
): Promise<AttendanceSession> {
  const stateRef = db.collection('memberAttendanceState').doc(targetUid);
  const now = new Date().toISOString();
  const effectiveClockOut = options.clockOutAt || now;

  let closedSession: AttendanceSession | null = null;

  await db.runTransaction(async (transaction) => {
    const stateDoc = await transaction.get(stateRef);
    let sessionId: string | null = null;

    if (stateDoc.exists) {
      sessionId = (stateDoc.data() as MemberAttendanceState).activeSessionId;
    }

    if (!sessionId) {
      const openSnap = await db
        .collection('attendanceSessions')
        .where('memberUid', '==', targetUid)
        .where('status', '==', 'in_progress')
        .limit(1)
        .get();
      if (!openSnap.empty) {
        sessionId = openSnap.docs[0]!.id;
      }
    }

    if (!sessionId) {
      throw new NotFoundError('No active duty session found for this member');
    }

    const sessionRef = db.collection('attendanceSessions').doc(sessionId);
    const sessionDoc = await transaction.get(sessionRef);
    if (!sessionDoc.exists) {
      throw new NotFoundError('Active session document not found');
    }

    const session = sessionDoc.data() as AttendanceSession;
    if (session.status !== 'in_progress' || session.clockOutAt !== null) {
      throw new ConflictError('This duty session has already been closed');
    }

    if (new Date(effectiveClockOut) <= new Date(session.clockInAt)) {
      throw new ValidationError('Clock-out time must be chronologically after clock-in time');
    }

    let finalBreakSeconds = session.totalBreakSeconds || 0;
    if (session.breakStartedAt) {
      finalBreakSeconds += Math.max(
        0,
        Math.floor((new Date(effectiveClockOut).getTime() - new Date(session.breakStartedAt).getTime()) / 1000)
      );
    }

    const rawDuration = calculateSessionDuration(session.clockInAt, effectiveClockOut) || 0;
    const durationSeconds = Math.max(0, rawDuration - finalBreakSeconds);

    closedSession = {
      ...session,
      clockOutAt: effectiveClockOut,
      durationSeconds,
      status: 'completed',
      breakStartedAt: null,
      totalBreakSeconds: finalBreakSeconds,
      forcedClockOutBy: actor.uid,
      forcedClockOutByName: actor.displayName,
      forcedClockOutReason: options.reason,
      updatedAt: now,
    };

    transaction.set(sessionRef, closedSession);
    transaction.set(stateRef, {
      memberUid: targetUid,
      activeSessionId: null,
      clockInAt: null,
      updatedAt: now,
    });
  });

  if (!closedSession) {
    throw new NotFoundError('Failed to force close session');
  }

  const finalSession = closedSession as AttendanceSession;

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'force_clock_out',
    targetType: 'session',
    targetId: finalSession.id,
    reason: options.reason,
    metadata: {
      memberUid: targetUid,
      memberName: finalSession.displayNameSnapshot,
      clockOutAt: finalSession.clockOutAt,
      durationSeconds: finalSession.durationSeconds,
    },
  });

  void sendDiscordNotification('overdue', {
    title: '⚠️ Supervisor Force Clock-Out',
    color: 0xf59e0b,
    fields: [
      { name: 'Medic', value: `${finalSession.displayNameSnapshot} (${finalSession.emsIdSnapshot || 'N/A'})`, inline: true },
      { name: 'Closed By', value: actor.displayName, inline: true },
      { name: 'Duration', value: formatDurationCompact(finalSession.durationSeconds || 0), inline: true },
      { name: 'Reason', value: options.reason },
    ],
  });

  return finalSession;
}

/**
 * Lightweight active duty roster accessible to all approved members.
 * Exposes ONLY currently on-duty medics and live operational info (no private hour totals).
 */
export async function getActiveDutyRoster(): Promise<ActiveRosterEntry[]> {
  const [usersSnap, activeSnap] = await Promise.all([
    db.collection('users').where('accountStatus', '==', 'approved').get(),
    db.collection('attendanceSessions').where('status', '==', 'in_progress').get(),
  ]);

  const userMap = new Map<string, User>();
  usersSnap.docs.forEach((d) => {
    const u = d.data() as User;
    userMap.set(u.uid, u);
  });

  const nowMs = Date.now();
  const entries: ActiveRosterEntry[] = [];

  activeSnap.docs.forEach((d) => {
    const s = d.data() as AttendanceSession;
    const u = userMap.get(s.memberUid);
    if (!u) return;

    const elapsedSeconds = Math.max(0, Math.floor((nowMs - new Date(s.clockInAt).getTime()) / 1000));
    entries.push({
      uid: u.uid,
      emsId: u.emsId || null,
      displayName: u.displayName || u.discordDisplayName || u.discordUsername,
      discordAvatarUrl: u.discordAvatarUrl || null,
      emsRank: u.emsRank || null,
      certifications: u.certifications || [],
      unitCallsign: s.unitCallsign || null,
      station: s.station || null,
      partnerName: s.partnerName || null,
      dutyStatusCode: s.dutyStatusCode || '10-8',
      isOnBreak: !!s.breakStartedAt,
      clockInAt: s.clockInAt,
      elapsedSeconds,
    });
  });

  entries.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return entries;
}

/**
 * Queries attendance records with filters, pagination, and sorting.
 */
export async function getAttendanceRecords(options: {
  memberUid?: string;
  emsId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<{ records: AttendanceSession[]; total: number; page: number; limit: number }> {
  let query: FirebaseFirestore.Query = db.collection('attendanceSessions');

  if (options.memberUid) {
    query = query.where('memberUid', '==', options.memberUid);
  }
  if (options.status && options.status !== 'all') {
    query = query.where('status', '==', options.status);
  }

  const snapshot = await query.get();
  let allRecords = snapshot.docs.map((doc) => doc.data() as AttendanceSession);

  if (options.emsId) {
    allRecords = allRecords.filter((r) => r.emsIdSnapshot?.toLowerCase().includes(options.emsId!.toLowerCase()));
  }
  if (options.startDate) {
    const startMs = new Date(options.startDate).getTime();
    allRecords = allRecords.filter((r) => new Date(r.clockInAt).getTime() >= startMs);
  }
  if (options.endDate) {
    const endMs = new Date(options.endDate).getTime();
    allRecords = allRecords.filter((r) => new Date(r.clockInAt).getTime() <= endMs);
  }

  const sortBy = options.sortBy || 'clockInAt';
  const sortOrder = options.sortOrder || 'desc';

  allRecords.sort((a, b) => {
    const valA = (a as unknown as Record<string, unknown>)[sortBy];
    const valB = (b as unknown as Record<string, unknown>)[sortBy];
    const strA = valA !== null && valA !== undefined ? String(valA) : '';
    const strB = valB !== null && valB !== undefined ? String(valB) : '';

    return sortOrder === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
  });

  const total = allRecords.length;
  const page = options.page || 1;
  const limit = options.limit || 50;
  const startIndex = (page - 1) * limit;
  const paginated = allRecords.slice(startIndex, startIndex + limit);

  return {
    records: paginated,
    total,
    page,
    limit,
  };
}

export interface DutyBoardMember {
  uid: string;
  emsId: string | null;
  displayName: string;
  discordUsername: string;
  discordDisplayName: string | null;
  discordAvatarUrl: string | null;
  roleIds: string[];
  roleNames: string[];
  emsRank: string | null;
  certifications: string[];
  isOnDuty: boolean;
  isOverdue: boolean;
  isOnLoa: boolean;
  weeklyQuotaHours: number;
  quotaStatus: 'met' | 'behind' | 'on_loa';
  callsHandledThisWeek: number;
  activeSession: {
    id: string;
    clockInAt: string;
    elapsedSeconds: number;
    unitCallsign: string | null;
    station: string | null;
    partnerName: string | null;
    dutyStatusCode: DutyStatusCode;
    isOnBreak: boolean;
  } | null;
  dutyMinutesToday: number;
  dutyMinutesThisWeek: number;
  dutyMinutesAllTime: number;
  totalShiftsCount: number;
  lastClockOutAt: string | null;
}

export interface DepartmentDutyBoard {
  summary: {
    currentlyOnDutyCount: number;
    totalDepartmentMinutesToday: number;
    totalDepartmentMinutesThisWeek: number;
    totalApprovedMembersCount: number;
    overdueSessionsCount: number;
    onLoaCount: number;
    reportingTimezone: string;
    generatedAt: string;
  };
  members: DutyBoardMember[];
}

/**
 * Aggregates live on-duty status, quotas, LOA, and ePCR call counts for department leadership.
 */
export async function getDepartmentDutyBoard(timezone = 'Asia/Kolkata'): Promise<DepartmentDutyBoard> {
  const { DateTime, Interval } = await import('luxon');
  const settings = await getSystemSettings();

  const [usersSnapshot, rolesSnapshot, activeSessionsSnapshot, allSessionsSnapshot, loaSnap, epcrSnap] =
    await Promise.all([
      db.collection('users').where('accountStatus', '==', 'approved').get(),
      db.collection('roles').get(),
      db.collection('attendanceSessions').where('status', '==', 'in_progress').get(),
      db.collection('attendanceSessions').get(),
      db.collection('loaRequests').where('status', '==', 'approved').get(),
      db.collection('epcrReports').get(),
    ]);

  const members = usersSnapshot.docs.map((d) => d.data() as User);

  const roleMap = new Map<string, string>();
  rolesSnapshot.docs.forEach((doc) => {
    const data = doc.data();
    if (data.id && data.name) {
      roleMap.set(data.id, data.name);
    }
  });

  const activeSessionsMap = new Map<string, AttendanceSession>();
  activeSessionsSnapshot.docs.forEach((d) => {
    const s = d.data() as AttendanceSession;
    activeSessionsMap.set(s.memberUid, s);
  });

  const allSessions = allSessionsSnapshot.docs.map((d) => d.data() as AttendanceSession);

  const now = DateTime.now().setZone(timezone);
  const nowMs = now.toMillis();
  const todayStart = now.startOf('day');
  const weekStart = now.startOf('week'); // Monday
  const todayYmd = now.toFormat('yyyy-MM-dd');
  const maxSessionSeconds = (settings.maxSessionHoursWarning || 16) * 3600;

  const activeLoaSet = new Set<string>();
  loaSnap.docs.forEach((d) => {
    const loa = d.data() as LoaRequest;
    if (loa.startDate <= todayYmd && loa.endDate >= todayYmd) {
      activeLoaSet.add(loa.memberUid);
    }
  });

  const weekStartMs = weekStart.toMillis();
  const epcrCountMap = new Map<string, number>();
  epcrSnap.docs.forEach((d) => {
    const report = d.data() as PatientCareReport;
    if (new Date(report.createdAt).getTime() >= weekStartMs) {
      epcrCountMap.set(report.memberUid, (epcrCountMap.get(report.memberUid) || 0) + 1);
    }
  });

  const todayInterval = Interval.fromDateTimes(todayStart, now);
  const weekInterval = Interval.fromDateTimes(weekStart, now);

  let overdueSessionsCount = 0;

  const boardMembers: DutyBoardMember[] = members.map((member) => {
    const active = activeSessionsMap.get(member.uid) || null;
    const memberSessions = allSessions.filter((s) => s.memberUid === member.uid);

    let dutySecondsToday = 0;
    let dutySecondsWeek = 0;
    let dutySecondsAllTime = 0;
    let lastClockOutAt: string | null = null;
    let completedShiftsCount = 0;

    for (const s of memberSessions) {
      if (!s.clockOutAt || s.durationSeconds === null) continue;
      completedShiftsCount++;

      const sStart = DateTime.fromISO(s.clockInAt).setZone(timezone);
      const sEnd = DateTime.fromISO(s.clockOutAt).setZone(timezone);

      if (!lastClockOutAt || new Date(s.clockOutAt).getTime() > new Date(lastClockOutAt).getTime()) {
        lastClockOutAt = s.clockOutAt;
      }

      dutySecondsAllTime += s.durationSeconds;

      if (todayInterval.isValid) {
        const sInterval = Interval.fromDateTimes(sStart, sEnd);
        const overlapToday = todayInterval.intersection(sInterval);
        if (overlapToday && overlapToday.isValid) {
          dutySecondsToday += Math.floor(overlapToday.toDuration('seconds').seconds);
        }
      }

      if (weekInterval.isValid) {
        const sInterval = Interval.fromDateTimes(sStart, sEnd);
        const overlapWeek = weekInterval.intersection(sInterval);
        if (overlapWeek && overlapWeek.isValid) {
          dutySecondsWeek += Math.floor(overlapWeek.toDuration('seconds').seconds);
        }
      }
    }

    let activeData: DutyBoardMember['activeSession'] = null;
    let isOverdue = false;

    if (active) {
      const activeStart = DateTime.fromISO(active.clockInAt).setZone(timezone);
      const activeStartMs = activeStart.toMillis();
      const elapsedSec = Math.max(0, Math.floor((nowMs - activeStartMs) / 1000));
      isOverdue = elapsedSec >= maxSessionSeconds;
      if (isOverdue) overdueSessionsCount++;

      activeData = {
        id: active.id,
        clockInAt: active.clockInAt,
        elapsedSeconds: elapsedSec,
        unitCallsign: active.unitCallsign || null,
        station: active.station || null,
        partnerName: active.partnerName || null,
        dutyStatusCode: active.dutyStatusCode || '10-8',
        isOnBreak: !!active.breakStartedAt,
      };

      dutySecondsAllTime += elapsedSec;

      const activeInterval = Interval.fromDateTimes(activeStart, now);
      const overlapToday = todayInterval.intersection(activeInterval);
      if (overlapToday && overlapToday.isValid) {
        dutySecondsToday += Math.floor(overlapToday.toDuration('seconds').seconds);
      }

      const overlapWeek = weekInterval.intersection(activeInterval);
      if (overlapWeek && overlapWeek.isValid) {
        dutySecondsWeek += Math.floor(overlapWeek.toDuration('seconds').seconds);
      }
    }

    const roleNames = (member.roleIds || []).map((id) => roleMap.get(id) || id);
    const dutyMinutesThisWeek = Math.round(dutySecondsWeek / 60);
    const isOnLoa = activeLoaSet.has(member.uid);

    const rankQuota =
      member.emsRank && settings.rankWeeklyQuotas
        ? settings.rankWeeklyQuotas[member.emsRank]
        : undefined;
    const weeklyQuotaHours =
      member.weeklyQuotaHoursOverride ??
      rankQuota ??
      settings.defaultWeeklyQuotaHours ??
      6;

    const quotaStatus: DutyBoardMember['quotaStatus'] = isOnLoa
      ? 'on_loa'
      : dutyMinutesThisWeek >= weeklyQuotaHours * 60
        ? 'met'
        : 'behind';

    return {
      uid: member.uid,
      emsId: member.emsId || null,
      displayName: member.displayName || member.discordDisplayName || member.discordUsername,
      discordUsername: member.discordUsername,
      discordDisplayName: member.discordDisplayName || null,
      discordAvatarUrl: member.discordAvatarUrl || null,
      roleIds: member.roleIds || [],
      roleNames,
      emsRank: member.emsRank || null,
      certifications: member.certifications || [],
      isOnDuty: !!active,
      isOverdue,
      isOnLoa,
      weeklyQuotaHours,
      quotaStatus,
      callsHandledThisWeek: epcrCountMap.get(member.uid) || 0,
      activeSession: activeData,
      dutyMinutesToday: Math.round(dutySecondsToday / 60),
      dutyMinutesThisWeek,
      dutyMinutesAllTime: Math.round(dutySecondsAllTime / 60),
      totalShiftsCount: completedShiftsCount + (active ? 1 : 0),
      lastClockOutAt,
    };
  });

  boardMembers.sort((a, b) => {
    if (a.isOnDuty && !b.isOnDuty) return -1;
    if (!a.isOnDuty && b.isOnDuty) return 1;
    return b.dutyMinutesThisWeek - a.dutyMinutesThisWeek;
  });

  const onDutyCount = boardMembers.filter((m) => m.isOnDuty).length;
  const totalDeptMinutesToday = boardMembers.reduce((acc, m) => acc + m.dutyMinutesToday, 0);
  const totalDeptMinutesThisWeek = boardMembers.reduce((acc, m) => acc + m.dutyMinutesThisWeek, 0);

  return {
    summary: {
      currentlyOnDutyCount: onDutyCount,
      totalDepartmentMinutesToday: totalDeptMinutesToday,
      totalDepartmentMinutesThisWeek: totalDeptMinutesThisWeek,
      totalApprovedMembersCount: members.length,
      overdueSessionsCount,
      onLoaCount: activeLoaSet.size,
      reportingTimezone: timezone,
      generatedAt: now.toISO()!,
    },
    members: boardMembers,
  };
}
