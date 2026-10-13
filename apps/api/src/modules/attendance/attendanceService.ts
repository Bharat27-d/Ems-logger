import { db } from '../../config/firebase.js';
import { AttendanceSession, User } from '@ems/shared';
import { ConflictError, NotFoundError } from '../../utils/errors.js';
import { calculateSessionDuration } from '../calculations/timeEngine.js';
import { createAuditLog } from '../audit/auditService.js';
import { logger } from '../../utils/logger.js';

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
  options?: { notes?: string }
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
  };

  await db.runTransaction(async (transaction) => {
    const stateDoc = await transaction.get(stateRef);
    if (stateDoc.exists) {
      const state = stateDoc.data() as MemberAttendanceState;
      if (state.activeSessionId) {
        throw new ConflictError('You already have an active duty session in progress');
      }
    }

    // Set new session document
    transaction.set(sessionRef, newSession);

    // Update member atomic state lock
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
    },
  });

  return newSession;
}

/**
 * Transaction-safe Clock-Out.
 * Calculates authoritative duration from server timestamps.
 * Closes session exactly once and clears active state lock.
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

    const durationSeconds = calculateSessionDuration(session.clockInAt, now) || 0;

    closedSession = {
      ...session,
      clockOutAt: now,
      durationSeconds,
      status: 'completed',
      updatedAt: now,
    };

    // Update session record
    transaction.set(sessionRef, closedSession);

    // Release member state lock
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
    },
  });

  return finalSession;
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

  // Fetch documents
  const snapshot = await query.get();
  let allRecords = snapshot.docs.map((doc) => doc.data() as AttendanceSession);

  // Filter in memory for EMS ID and Date ranges if applicable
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

  // Sort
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
  isOnDuty: boolean;
  activeSession: {
    id: string;
    clockInAt: string;
    elapsedSeconds: number;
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
    reportingTimezone: string;
    generatedAt: string;
  };
  members: DutyBoardMember[];
}

/**
 * Aggregates live on-duty status and duty times for all department personnel.
 */
export async function getDepartmentDutyBoard(timezone = 'Asia/Kolkata'): Promise<DepartmentDutyBoard> {
  const { DateTime, Interval } = await import('luxon');

  // Fetch approved members
  const usersSnapshot = await db.collection('users').where('accountStatus', '==', 'approved').get();
  const members = usersSnapshot.docs.map((d) => d.data() as User);

  // Fetch all roles for friendly role names
  const rolesSnapshot = await db.collection('roles').get();
  const roleMap = new Map<string, string>();
  rolesSnapshot.docs.forEach((doc) => {
    const data = doc.data();
    if (data.id && data.name) {
      roleMap.set(data.id, data.name);
    }
  });

  // Fetch active sessions
  const activeSessionsSnapshot = await db.collection('attendanceSessions').where('status', '==', 'in_progress').get();
  const activeSessionsMap = new Map<string, AttendanceSession>();
  activeSessionsSnapshot.docs.forEach((d) => {
    const s = d.data() as AttendanceSession;
    activeSessionsMap.set(s.memberUid, s);
  });

  // Fetch all attendance records
  const allSessionsSnapshot = await db.collection('attendanceSessions').get();
  const allSessions = allSessionsSnapshot.docs.map((d) => d.data() as AttendanceSession);

  // Time boundaries in department timezone
  const now = DateTime.now().setZone(timezone);
  const nowMs = now.toMillis();
  const todayStart = now.startOf('day');
  const weekStart = now.startOf('week'); // Monday

  const todayInterval = Interval.fromDateTimes(todayStart, now);
  const weekInterval = Interval.fromDateTimes(weekStart, now);

  const boardMembers: DutyBoardMember[] = members.map((member) => {
    const active = activeSessionsMap.get(member.uid) || null;
    const memberSessions = allSessions.filter((s) => s.memberUid === member.uid);

    let dutySecondsToday = 0;
    let dutySecondsWeek = 0;
    let dutySecondsAllTime = 0;
    let lastClockOutAt: string | null = null;
    let completedShiftsCount = 0;

    // Completed sessions
    for (const s of memberSessions) {
      if (!s.clockOutAt || s.durationSeconds === null) continue;
      completedShiftsCount++;

      const sStart = DateTime.fromISO(s.clockInAt).setZone(timezone);
      const sEnd = DateTime.fromISO(s.clockOutAt).setZone(timezone);

      if (!lastClockOutAt || new Date(s.clockOutAt).getTime() > new Date(lastClockOutAt).getTime()) {
        lastClockOutAt = s.clockOutAt;
      }

      dutySecondsAllTime += s.durationSeconds;

      // Overlap with today
      if (todayInterval.isValid) {
        const sInterval = Interval.fromDateTimes(sStart, sEnd);
        const overlapToday = todayInterval.intersection(sInterval);
        if (overlapToday && overlapToday.isValid) {
          dutySecondsToday += Math.floor(overlapToday.toDuration('seconds').seconds);
        }
      }

      // Overlap with this week
      if (weekInterval.isValid) {
        const sInterval = Interval.fromDateTimes(sStart, sEnd);
        const overlapWeek = weekInterval.intersection(sInterval);
        if (overlapWeek && overlapWeek.isValid) {
          dutySecondsWeek += Math.floor(overlapWeek.toDuration('seconds').seconds);
        }
      }
    }

    // Active session live contribution
    let activeData: DutyBoardMember['activeSession'] = null;
    if (active) {
      const activeStart = DateTime.fromISO(active.clockInAt).setZone(timezone);
      const activeStartMs = activeStart.toMillis();
      const elapsedSec = Math.max(0, Math.floor((nowMs - activeStartMs) / 1000));

      activeData = {
        id: active.id,
        clockInAt: active.clockInAt,
        elapsedSeconds: elapsedSec,
      };

      dutySecondsAllTime += elapsedSec;

      // Overlap with today
      const activeInterval = Interval.fromDateTimes(activeStart, now);
      const overlapToday = todayInterval.intersection(activeInterval);
      if (overlapToday && overlapToday.isValid) {
        dutySecondsToday += Math.floor(overlapToday.toDuration('seconds').seconds);
      }

      // Overlap with this week
      const overlapWeek = weekInterval.intersection(activeInterval);
      if (overlapWeek && overlapWeek.isValid) {
        dutySecondsWeek += Math.floor(overlapWeek.toDuration('seconds').seconds);
      }
    }

    const roleNames = (member.roleIds || []).map((id) => roleMap.get(id) || id);

    return {
      uid: member.uid,
      emsId: member.emsId || null,
      displayName: member.displayName || member.discordDisplayName || member.discordUsername,
      discordUsername: member.discordUsername,
      discordDisplayName: member.discordDisplayName || null,
      discordAvatarUrl: member.discordAvatarUrl || null,
      roleIds: member.roleIds || [],
      roleNames,
      isOnDuty: !!active,
      activeSession: activeData,
      dutyMinutesToday: Math.round(dutySecondsToday / 60),
      dutyMinutesThisWeek: Math.round(dutySecondsWeek / 60),
      dutyMinutesAllTime: Math.round(dutySecondsAllTime / 60),
      totalShiftsCount: completedShiftsCount + (active ? 1 : 0),
      lastClockOutAt,
    };
  });

  // Sort: On-duty first, then highest weekly duty minutes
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
      reportingTimezone: timezone,
      generatedAt: now.toISO()!,
    },
    members: boardMembers,
  };
}
