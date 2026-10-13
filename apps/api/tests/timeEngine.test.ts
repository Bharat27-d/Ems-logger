import { describe, it, expect } from 'vitest';
import {
  calculateSessionDuration,
  allocateSessionDaily,
  allocateSessionWeekly,
  calculateIntervalOverlapMs,
} from '../src/modules/calculations/timeEngine.js';
import { AttendanceSession } from '@ems/shared';

describe('Attendance Calculation Engine', () => {
  describe('Mandatory Midnight Splitting Specification', () => {
    it('accurately splits 10 Oct 2026 22:45 to 11 Oct 2026 02:00 in Asia/Kolkata', () => {
      // 10 October 2026 22:45:00 in Asia/Kolkata (+05:30) is 2026-10-10T17:15:00.000Z
      // 11 October 2026 02:00:00 in Asia/Kolkata (+05:30) is 2026-10-10T20:30:00.000Z
      const clockInAt = '2026-10-10T22:45:00+05:30';
      const clockOutAt = '2026-10-11T02:00:00+05:30';

      const duration = calculateSessionDuration(clockInAt, clockOutAt);
      expect(duration).toBe(195 * 60); // 11,700 seconds = 195 minutes = 3 hours 15 min

      const mockSession: AttendanceSession = {
        id: 'sess_1',
        memberUid: 'user_1',
        discordUserId: 'disc_1',
        emsIdSnapshot: 'EMS-0001',
        displayNameSnapshot: 'Officer Smith',
        clockInAt,
        clockOutAt,
        durationSeconds: duration,
        status: 'completed',
        createdAt: clockInAt,
        updatedAt: clockOutAt,
      };

      const dailySplits = allocateSessionDaily(mockSession, 'Asia/Kolkata');
      expect(dailySplits).toHaveLength(2);

      // Day 1: 10 October 2026 -> 75 minutes (22:45 to 24:00)
      const day1 = dailySplits.find((s) => s.date === '2026-10-10');
      expect(day1).toBeDefined();
      expect(day1?.minutes).toBe(75);
      expect(day1?.seconds).toBe(75 * 60);

      // Day 2: 11 October 2026 -> 120 minutes (00:00 to 02:00)
      const day2 = dailySplits.find((s) => s.date === '2026-10-11');
      expect(day2).toBeDefined();
      expect(day2?.minutes).toBe(120);
      expect(day2?.seconds).toBe(120 * 60);

      // Sum of splits must equal total session duration
      const totalSplitMinutes = dailySplits.reduce((acc, curr) => acc + curr.minutes, 0);
      expect(totalSplitMinutes).toBe(195);
    });
  });

  describe('Reporting Week Boundary Splitting (Monday 00:00:00)', () => {
    it('allocates session crossing Sunday night to Monday morning between reporting weeks', () => {
      // 2026-10-11 was Sunday. 2026-10-12 was Monday.
      // Sunday 11:00 PM (23:00) to Monday 2:00 AM (02:00)
      const clockInAt = '2026-10-11T23:00:00+05:30';
      const clockOutAt = '2026-10-12T02:00:00+05:30';

      const mockSession: AttendanceSession = {
        id: 'sess_weekly',
        memberUid: 'user_1',
        discordUserId: 'disc_1',
        emsIdSnapshot: 'EMS-0001',
        displayNameSnapshot: 'Officer Smith',
        clockInAt,
        clockOutAt,
        durationSeconds: 3 * 3600,
        status: 'completed',
        createdAt: clockInAt,
        updatedAt: clockOutAt,
      };

      const weeklySplits = allocateSessionWeekly(mockSession, 'Asia/Kolkata');
      expect(weeklySplits).toHaveLength(2);

      // Week 1 (ended Sunday 11 Oct): 1 hour = 60 minutes
      const week1 = weeklySplits.find((w) => w.weekEnd === '2026-10-11');
      expect(week1).toBeDefined();
      expect(week1?.minutes).toBe(60);

      // Week 2 (started Monday 12 Oct): 2 hours = 120 minutes
      const week2 = weeklySplits.find((w) => w.weekStart === '2026-10-12');
      expect(week2).toBeDefined();
      expect(week2?.minutes).toBe(120);

      expect(week1!.minutes + week2!.minutes).toBe(180);
    });
  });

  describe('Interval Overlap Calculation', () => {
    it('returns zero for disjoint intervals', () => {
      const overlap = calculateIntervalOverlapMs(100, 200, 300, 400);
      expect(overlap).toBe(0);
    });

    it('returns exact overlap when interval B is within A', () => {
      const overlap = calculateIntervalOverlapMs(100, 500, 200, 300);
      expect(overlap).toBe(100);
    });

    it('returns exact overlap for partial intersection', () => {
      const overlap = calculateIntervalOverlapMs(100, 300, 200, 400);
      expect(overlap).toBe(100);
    });
  });
});
