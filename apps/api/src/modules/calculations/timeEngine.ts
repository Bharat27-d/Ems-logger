import { DateTime, Interval } from 'luxon';
import {
  AttendanceSession,
  DailyDutyAllocation,
  WeeklyDutyAllocation,
  MemberAttendanceStats,
  DepartmentDutySummary,
  User,
} from '@ems/shared';

export interface CalculationOptions {
  timezone?: string;
  weekStartDay?: number; // 1 = Monday (Luxon default: 1 is Monday, 7 is Sunday)
}

/**
 * Calculates total session duration in seconds.
 * Returns null if the session is still active (clockOutAt is null).
 */
export function calculateSessionDuration(
  clockInAt: string | Date,
  clockOutAt: string | Date | null
): number | null {
  if (!clockOutAt) return null;
  const startMs = new Date(clockInAt).getTime();
  const endMs = new Date(clockOutAt).getTime();
  if (isNaN(startMs) || isNaN(endMs) || endMs < startMs) {
    return 0;
  }
  return Math.floor((endMs - startMs) / 1000);
}

/**
 * Calculates interval overlap between two time windows in milliseconds.
 * Formula: max(0, min(sessionEnd, periodEnd) - max(sessionStart, periodStart))
 */
export function calculateIntervalOverlapMs(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): number {
  const overlap = Math.min(endA, endB) - Math.max(startA, startB);
  return Math.max(0, overlap);
}

/**
 * Splits an attendance session across calendar days in the specified timezone.
 * Does NOT modify the original session record.
 */
export function allocateSessionDaily(
  session: AttendanceSession,
  timezone = 'Asia/Kolkata'
): Array<{ date: string; seconds: number; minutes: number; hours: number }> {
  // If session is still in progress, we don't allocate finalized completed duty time
  if (!session.clockOutAt) {
    return [];
  }

  const sessionStartDt = DateTime.fromISO(session.clockInAt).setZone(timezone);
  const sessionEndDt = DateTime.fromISO(session.clockOutAt).setZone(timezone);

  if (!sessionStartDt.isValid || !sessionEndDt.isValid || sessionEndDt <= sessionStartDt) {
    return [];
  }

  const results: Array<{ date: string; seconds: number; minutes: number; hours: number }> = [];

  // Start from the calendar day start of the session start
  let currentDayStart = sessionStartDt.startOf('day');
  const sessionEndMs = sessionEndDt.toMillis();
  const sessionStartMs = sessionStartDt.toMillis();

  while (currentDayStart.toMillis() < sessionEndMs) {
    const currentDayEnd = currentDayStart.endOf('day');
    const dayStartMs = currentDayStart.toMillis();
    const dayEndMs = currentDayEnd.toMillis() + 1; // inclusive boundary to next ms (00:00:00.000)

    const overlapMs = calculateIntervalOverlapMs(
      sessionStartMs,
      sessionEndMs,
      dayStartMs,
      dayEndMs
    );

    if (overlapMs > 0) {
      const seconds = Math.floor(overlapMs / 1000);
      const minutes = Math.floor(seconds / 60);
      const hours = Number((seconds / 3600).toFixed(2));
      results.push({
        date: currentDayStart.toFormat('yyyy-MM-dd'),
        seconds,
        minutes,
        hours,
      });
    }

    currentDayStart = currentDayStart.plus({ days: 1 });
  }

  return results;
}

/**
 * Splits an attendance session across reporting weeks in the specified timezone.
 * By default: Monday 00:00 to following Monday 00:00.
 */
export function allocateSessionWeekly(
  session: AttendanceSession,
  timezone = 'Asia/Kolkata',
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _weekStartDay = 1
): Array<{ weekStart: string; weekEnd: string; seconds: number; minutes: number; hours: number }> {
  if (!session.clockOutAt) {
    return [];
  }

  const sessionStartDt = DateTime.fromISO(session.clockInAt).setZone(timezone);
  const sessionEndDt = DateTime.fromISO(session.clockOutAt).setZone(timezone);

  if (!sessionStartDt.isValid || !sessionEndDt.isValid || sessionEndDt <= sessionStartDt) {
    return [];
  }

  const results: Array<{ weekStart: string; weekEnd: string; seconds: number; minutes: number; hours: number }> = [];

  const sessionStartMs = sessionStartDt.toMillis();
  const sessionEndMs = sessionEndDt.toMillis();

  // In Luxon, .startOf('week') returns Monday 00:00:00.000
  let currentWeekStart = sessionStartDt.startOf('week');

  while (currentWeekStart.toMillis() < sessionEndMs) {
    const nextWeekStart = currentWeekStart.plus({ weeks: 1 });
    const weekStartMs = currentWeekStart.toMillis();
    const weekEndMs = nextWeekStart.toMillis();

    const overlapMs = calculateIntervalOverlapMs(
      sessionStartMs,
      sessionEndMs,
      weekStartMs,
      weekEndMs
    );

    if (overlapMs > 0) {
      const seconds = Math.floor(overlapMs / 1000);
      const minutes = Math.floor(seconds / 60);
      const hours = Number((seconds / 3600).toFixed(2));
      const weekEndSunday = currentWeekStart.plus({ days: 6 });

      results.push({
        weekStart: currentWeekStart.toFormat('yyyy-MM-dd'),
        weekEnd: weekEndSunday.toFormat('yyyy-MM-dd'),
        seconds,
        minutes,
        hours,
      });
    }

    currentWeekStart = nextWeekStart;
  }

  return results;
}

/**
 * Aggregates daily duty allocations for a list of sessions.
 */
export function aggregateDailyAllocations(
  sessions: AttendanceSession[],
  timezone = 'Asia/Kolkata'
): DailyDutyAllocation[] {
  const map = new Map<string, DailyDutyAllocation>();

  for (const session of sessions) {
    const dailySplits = allocateSessionDaily(session, timezone);
    for (const split of dailySplits) {
      const key = `${split.date}_${session.memberUid}`;
      const existing = map.get(key);

      if (existing) {
        existing.allocatedMinutes += split.minutes;
        existing.allocatedHours = Number((existing.allocatedMinutes / 60).toFixed(2));
        existing.sessionCount += 1;
      } else {
        map.set(key, {
          date: split.date,
          memberUid: session.memberUid,
          memberName: session.displayNameSnapshot,
          emsId: session.emsIdSnapshot,
          allocatedMinutes: split.minutes,
          allocatedHours: split.hours,
          sessionCount: 1,
          timezone,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Aggregates weekly duty allocations for a list of sessions.
 */
export function aggregateWeeklyAllocations(
  sessions: AttendanceSession[],
  timezone = 'Asia/Kolkata'
): WeeklyDutyAllocation[] {
  const map = new Map<string, WeeklyDutyAllocation>();

  for (const session of sessions) {
    if (!session.clockOutAt) {
      // In-progress session count
      const sessionDt = DateTime.fromISO(session.clockInAt).setZone(timezone);
      const weekStart = sessionDt.startOf('week').toFormat('yyyy-MM-dd');
      const weekEnd = sessionDt.startOf('week').plus({ days: 6 }).toFormat('yyyy-MM-dd');
      const key = `${weekStart}_${session.memberUid}`;

      const existing = map.get(key);
      if (existing) {
        existing.openSessions += 1;
      } else {
        map.set(key, {
          weekStart,
          weekEnd,
          memberUid: session.memberUid,
          memberName: session.displayNameSnapshot,
          emsId: session.emsIdSnapshot,
          totalMinutes: 0,
          totalHours: 0,
          completedSessions: 0,
          openSessions: 1,
        });
      }
      continue;
    }

    const weeklySplits = allocateSessionWeekly(session, timezone);
    for (const split of weeklySplits) {
      const key = `${split.weekStart}_${session.memberUid}`;
      const existing = map.get(key);

      if (existing) {
        existing.totalMinutes += split.minutes;
        existing.totalHours = Number((existing.totalMinutes / 60).toFixed(2));
        existing.completedSessions += 1;
      } else {
        map.set(key, {
          weekStart: split.weekStart,
          weekEnd: split.weekEnd,
          memberUid: session.memberUid,
          memberName: session.displayNameSnapshot,
          emsId: session.emsIdSnapshot,
          totalMinutes: split.minutes,
          totalHours: split.hours,
          completedSessions: 1,
          openSessions: 0,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.weekStart.localeCompare(a.weekStart));
}

/**
 * Computes individual member summary stats:
 * today, current week, previous week, rolling 7 days, rolling 14 days, lifetime.
 */
export function calculateMemberAttendanceStats(
  user: User,
  sessions: AttendanceSession[],
  roleNames: string[],
  timezone = 'Asia/Kolkata',
  referenceNow: DateTime = DateTime.now().setZone(timezone)
): MemberAttendanceStats {
  const memberSessions = sessions.filter((s) => s.memberUid === user.uid);
  const activeSession = memberSessions.find((s) => s.status === 'in_progress' || !s.clockOutAt) || null;

  // Reference windows in department timezone
  const todayStart = referenceNow.startOf('day').toMillis();
  const todayEnd = referenceNow.endOf('day').toMillis();

  const currentWeekStart = referenceNow.startOf('week').toMillis();
  const currentWeekEnd = referenceNow.startOf('week').plus({ weeks: 1 }).toMillis();

  const prevWeekStart = referenceNow.minus({ weeks: 1 }).startOf('week').toMillis();
  const prevWeekEnd = referenceNow.startOf('week').toMillis();

  const rolling7DaysStart = referenceNow.minus({ days: 7 }).toMillis();
  const rolling7DaysEnd = referenceNow.toMillis();

  const rolling14DaysStart = referenceNow.minus({ days: 14 }).toMillis();
  const rolling14DaysEnd = referenceNow.toMillis();

  let todayMs = 0;
  let currentWeekMs = 0;
  let prevWeekMs = 0;
  let rolling7Ms = 0;
  let rolling14Ms = 0;
  let lifetimeMs = 0;
  let completedCount = 0;
  let openCount = 0;

  for (const session of memberSessions) {
    if (!session.clockOutAt) {
      openCount++;
      continue;
    }

    completedCount++;
    const sStart = DateTime.fromISO(session.clockInAt).toMillis();
    const sEnd = DateTime.fromISO(session.clockOutAt).toMillis();

    if (sEnd <= sStart) continue;

    lifetimeMs += (sEnd - sStart);
    todayMs += calculateIntervalOverlapMs(sStart, sEnd, todayStart, todayEnd);
    currentWeekMs += calculateIntervalOverlapMs(sStart, sEnd, currentWeekStart, currentWeekEnd);
    prevWeekMs += calculateIntervalOverlapMs(sStart, sEnd, prevWeekStart, prevWeekEnd);
    rolling7Ms += calculateIntervalOverlapMs(sStart, sEnd, rolling7DaysStart, rolling7DaysEnd);
    rolling14Ms += calculateIntervalOverlapMs(sStart, sEnd, rolling14DaysStart, rolling14DaysEnd);
  }

  return {
    memberUid: user.uid,
    memberName: user.displayName || user.discordDisplayName,
    emsId: user.emsId,
    roleNames,
    accountStatus: user.accountStatus,
    currentDutyStatus: activeSession ? 'on_duty' : 'off_duty',
    activeSession,
    todayMinutes: Math.floor(todayMs / (1000 * 60)),
    currentWeekMinutes: Math.floor(currentWeekMs / (1000 * 60)),
    previousWeekMinutes: Math.floor(prevWeekMs / (1000 * 60)),
    last7DaysMinutes: Math.floor(rolling7Ms / (1000 * 60)),
    last14DaysMinutes: Math.floor(rolling14Ms / (1000 * 60)),
    lifetimeCompletedMinutes: Math.floor(lifetimeMs / (1000 * 60)),
    completedSessionsCount: completedCount,
    openSessionsCount: openCount,
  };
}

/**
 * Computes department-wide operational summaries.
 */
export function calculateDepartmentSummary(
  members: User[],
  sessions: AttendanceSession[],
  pendingRequestsCount: number,
  timezone = 'Asia/Kolkata',
  referenceNow: DateTime = DateTime.now().setZone(timezone)
): DepartmentDutySummary {
  const approvedMembers = members.filter((m) => m.accountStatus === 'approved');
  const activeSessions = sessions.filter((s) => s.status === 'in_progress' || !s.clockOutAt);

  const todayStart = referenceNow.startOf('day').toMillis();
  const todayEnd = referenceNow.endOf('day').toMillis();

  const currentWeekStart = referenceNow.startOf('week').toMillis();
  const currentWeekEnd = referenceNow.startOf('week').plus({ weeks: 1 }).toMillis();

  const prevWeekStart = referenceNow.minus({ weeks: 1 }).startOf('week').toMillis();
  const prevWeekEnd = referenceNow.startOf('week').toMillis();

  let completedTodayCount = 0;
  let currentWeekMs = 0;
  let prevWeekMs = 0;
  let anomaliesCount = 0;

  for (const session of sessions) {
    if (!session.clockOutAt) {
      // Check if open session duration is anomalous (> 16 hours)
      const startMs = DateTime.fromISO(session.clockInAt).toMillis();
      const elapsedHours = (referenceNow.toMillis() - startMs) / (1000 * 3600);
      if (elapsedHours > 16) {
        anomaliesCount++;
      }
      continue;
    }

    const sStart = DateTime.fromISO(session.clockInAt).toMillis();
    const sEnd = DateTime.fromISO(session.clockOutAt).toMillis();

    // Check if session ended today
    if (sEnd >= todayStart && sEnd <= todayEnd) {
      completedTodayCount++;
    }

    currentWeekMs += calculateIntervalOverlapMs(sStart, sEnd, currentWeekStart, currentWeekEnd);
    prevWeekMs += calculateIntervalOverlapMs(sStart, sEnd, prevWeekStart, prevWeekEnd);

    // Anomalous completed session (> 24 hours)
    if ((sEnd - sStart) > 24 * 3600 * 1000) {
      anomaliesCount++;
    }
  }

  return {
    totalApprovedMembers: approvedMembers.length,
    activeDutyMembersCount: activeSessions.length,
    pendingRequestsCount,
    completedSessionsToday: completedTodayCount,
    departmentHoursThisWeek: Number((currentWeekMs / (1000 * 3600)).toFixed(1)),
    departmentHoursLastWeek: Number((prevWeekMs / (1000 * 3600)).toFixed(1)),
    openAnomaliesCount: anomaliesCount,
  };
}
