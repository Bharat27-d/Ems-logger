import ExcelJS from 'exceljs';
import { DateTime } from 'luxon';
import {
  AttendanceSession,
  User,
  SystemSettings,
} from '@ems/shared';
import {
  allocateSessionDaily,
  allocateSessionWeekly,
  calculateMemberAttendanceStats,
} from '../calculations/timeEngine.js';

export interface ExcelExportOptions {
  sessions: AttendanceSession[];
  members: User[];
  settings: SystemSettings;
  exportedBy: { uid: string; displayName: string };
  periodLabel: string;
  appliedFilters: Record<string, unknown>;
  includeDiscordId?: boolean;
}

/**
 * Prevents Excel Formula Injection (CWE-1236)
 * If a string begins with =, +, -, @, or tab/carriage return, escapes with single quote.
 */
export function sanitizeExcelCell(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${val}`;
  }
  return val;
}

export async function generateAttendanceExcelWorkbook(
  options: ExcelExportOptions
): Promise<ExcelJS.Workbook> {
  const {
    sessions,
    members,
    settings,
    exportedBy,
    periodLabel,
    appliedFilters,
    includeDiscordId = false,
  } = options;

  const timezone = settings.reportingTimezone || 'Asia/Kolkata';
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'EMS Logger Operations Platform';
  workbook.lastModifiedBy = exportedBy.displayName;
  workbook.created = new Date();
  workbook.modified = new Date();

  const HEADER_FILL: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E293B' }, // Slate 800
  };

  const HEADER_FONT: Partial<ExcelJS.Font> = {
    name: 'Calibri',
    size: 11,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };

  const applyHeaderStyle = (row: ExcelJS.Row) => {
    row.height = 24;
    row.eachCell((cell) => {
      cell.fill = HEADER_FILL;
      cell.font = HEADER_FONT;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FF475569' } },
      };
    });
  };

  // --------------------------------------------------------------------------
  // WORKSHEET 1: Attendance Details
  // --------------------------------------------------------------------------
  const wsDetails = workbook.addWorksheet('Attendance Details', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const detailColumns = [
    { header: 'Session ID', key: 'id', width: 22 },
    { header: 'Member Name', key: 'memberName', width: 24 },
    { header: 'EMS ID', key: 'emsId', width: 14 },
    ...(includeDiscordId ? [{ header: 'Discord User ID', key: 'discordUserId', width: 22 }] : []),
    { header: 'Clock-in Date', key: 'clockInDate', width: 14 },
    { header: 'Clock-in Time', key: 'clockInTime', width: 14 },
    { header: 'Clock-out Date', key: 'clockOutDate', width: 14 },
    { header: 'Clock-out Time', key: 'clockOutTime', width: 14 },
    { header: 'Duration (Hours)', key: 'durationHours', width: 16 },
    { header: 'Duration (Minutes)', key: 'durationMinutes', width: 18 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Corrected?', key: 'isCorrected', width: 12 },
    { header: 'Correction Reason', key: 'correctionReason', width: 28 },
    { header: 'Unit / Callsign', key: 'unitCallsign', width: 16 },
    { header: 'Station', key: 'station', width: 24 },
    { header: 'Forced Clock-Out?', key: 'forcedClockOut', width: 18 },
  ];

  wsDetails.columns = detailColumns;
  applyHeaderStyle(wsDetails.getRow(1));

  for (const s of sessions) {
    const inDt = DateTime.fromISO(s.clockInAt).setZone(timezone);
    const outDt = s.clockOutAt ? DateTime.fromISO(s.clockOutAt).setZone(timezone) : null;
    const durHours = s.durationSeconds ? Number((s.durationSeconds / 3600).toFixed(2)) : null;
    const durMinutes = s.durationSeconds ? Math.floor(s.durationSeconds / 60) : null;

    const row = wsDetails.addRow({
      id: sanitizeExcelCell(s.id),
      memberName: sanitizeExcelCell(s.displayNameSnapshot),
      emsId: sanitizeExcelCell(s.emsIdSnapshot || 'N/A'),
      ...(includeDiscordId ? { discordUserId: sanitizeExcelCell(s.discordUserId) } : {}),
      clockInDate: inDt.toFormat('yyyy-MM-dd'),
      clockInTime: inDt.toFormat('HH:mm:ss'),
      clockOutDate: outDt ? outDt.toFormat('yyyy-MM-dd') : '',
      clockOutTime: outDt ? outDt.toFormat('HH:mm:ss') : '',
      durationHours: durHours !== null ? durHours : '',
      durationMinutes: durMinutes !== null ? durMinutes : '',
      status: s.status === 'in_progress' ? 'In Progress' : 'Completed',
      isCorrected: s.correctedAt ? 'Yes' : 'No',
      correctionReason: sanitizeExcelCell(s.correctionReason || ''),
      unitCallsign: sanitizeExcelCell(s.unitCallsign || ''),
      station: sanitizeExcelCell(s.station || ''),
      forcedClockOut: s.forcedClockOutBy ? `Yes (${s.forcedClockOutReason || 'Supervisor'})` : 'No',
    });

    row.alignment = { vertical: 'middle', horizontal: 'left' };
  }
  wsDetails.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: detailColumns.length },
  };

  // --------------------------------------------------------------------------
  // WORKSHEET 2: Daily Summary (Midnight Splitting)
  // --------------------------------------------------------------------------
  const wsDaily = workbook.addWorksheet('Daily Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsDaily.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Member Name', key: 'memberName', width: 24 },
    { header: 'EMS ID', key: 'emsId', width: 14 },
    { header: 'Allocated Duty Minutes', key: 'allocatedMinutes', width: 22 },
    { header: 'Allocated Duty Hours', key: 'allocatedHours', width: 20 },
    { header: 'Number of Sessions', key: 'sessionCount', width: 18 },
    { header: 'Reporting Timezone', key: 'timezone', width: 18 },
  ];
  applyHeaderStyle(wsDaily.getRow(1));

  // Compute daily splits
  const dailyMap = new Map<string, { date: string; memberName: string; emsId: string; minutes: number; count: number }>();
  for (const s of sessions) {
    const splits = allocateSessionDaily(s, timezone);
    for (const split of splits) {
      const key = `${split.date}_${s.memberUid}`;
      const existing = dailyMap.get(key);
      if (existing) {
        existing.minutes += split.minutes;
        existing.count += 1;
      } else {
        dailyMap.set(key, {
          date: split.date,
          memberName: s.displayNameSnapshot,
          emsId: s.emsIdSnapshot || 'N/A',
          minutes: split.minutes,
          count: 1,
        });
      }
    }
  }

  const sortedDaily = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  for (const item of sortedDaily) {
    wsDaily.addRow({
      date: item.date,
      memberName: sanitizeExcelCell(item.memberName),
      emsId: sanitizeExcelCell(item.emsId),
      allocatedMinutes: item.minutes,
      allocatedHours: Number((item.minutes / 60).toFixed(2)),
      sessionCount: item.count,
      timezone,
    });
  }
  wsDaily.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 7 } };

  // --------------------------------------------------------------------------
  // WORKSHEET 3: Weekly Summary (Monday Splitting)
  // --------------------------------------------------------------------------
  const wsWeekly = workbook.addWorksheet('Weekly Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsWeekly.columns = [
    { header: 'Week Start', key: 'weekStart', width: 14 },
    { header: 'Week End', key: 'weekEnd', width: 14 },
    { header: 'Member Name', key: 'memberName', width: 24 },
    { header: 'EMS ID', key: 'emsId', width: 14 },
    { header: 'Total Duty Minutes', key: 'totalMinutes', width: 20 },
    { header: 'Total Duty Hours', key: 'totalHours', width: 18 },
    { header: 'Completed Sessions', key: 'completedSessions', width: 18 },
    { header: 'Open Sessions', key: 'openSessions', width: 16 },
  ];
  applyHeaderStyle(wsWeekly.getRow(1));

  const weeklyMap = new Map<string, { weekStart: string; weekEnd: string; memberName: string; emsId: string; minutes: number; completed: number; open: number }>();
  for (const s of sessions) {
    if (!s.clockOutAt) {
      const dt = DateTime.fromISO(s.clockInAt).setZone(timezone);
      const weekStart = dt.startOf('week').toFormat('yyyy-MM-dd');
      const weekEnd = dt.startOf('week').plus({ days: 6 }).toFormat('yyyy-MM-dd');
      const key = `${weekStart}_${s.memberUid}`;
      const existing = weeklyMap.get(key);
      if (existing) {
        existing.open += 1;
      } else {
        weeklyMap.set(key, {
          weekStart,
          weekEnd,
          memberName: s.displayNameSnapshot,
          emsId: s.emsIdSnapshot || 'N/A',
          minutes: 0,
          completed: 0,
          open: 1,
        });
      }
      continue;
    }

    const splits = allocateSessionWeekly(s, timezone);
    for (const split of splits) {
      const key = `${split.weekStart}_${s.memberUid}`;
      const existing = weeklyMap.get(key);
      if (existing) {
        existing.minutes += split.minutes;
        existing.completed += 1;
      } else {
        weeklyMap.set(key, {
          weekStart: split.weekStart,
          weekEnd: split.weekEnd,
          memberName: s.displayNameSnapshot,
          emsId: s.emsIdSnapshot || 'N/A',
          minutes: split.minutes,
          completed: 1,
          open: 0,
        });
      }
    }
  }

  const sortedWeekly = Array.from(weeklyMap.values()).sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  for (const item of sortedWeekly) {
    wsWeekly.addRow({
      weekStart: item.weekStart,
      weekEnd: item.weekEnd,
      memberName: sanitizeExcelCell(item.memberName),
      emsId: sanitizeExcelCell(item.emsId),
      totalMinutes: item.minutes,
      totalHours: Number((item.minutes / 60).toFixed(2)),
      completedSessions: item.completed,
      openSessions: item.open,
    });
  }
  wsWeekly.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 8 } };

  // --------------------------------------------------------------------------
  // WORKSHEET 4: Member Summary
  // --------------------------------------------------------------------------
  const wsMember = workbook.addWorksheet('Member Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsMember.columns = [
    { header: 'Member Name', key: 'memberName', width: 24 },
    { header: 'EMS ID', key: 'emsId', width: 14 },
    { header: 'Role', key: 'role', width: 18 },
    { header: 'Lifetime Completed Hours', key: 'lifetimeHours', width: 24 },
    { header: 'Current Week Hours', key: 'currentWeekHours', width: 20 },
    { header: 'Previous Week Hours', key: 'previousWeekHours', width: 20 },
    { header: 'Last 7 Days Hours', key: 'last7DaysHours', width: 20 },
    { header: 'Last 14 Days Hours', key: 'last14DaysHours', width: 20 },
    { header: 'Completed Sessions', key: 'completedSessions', width: 18 },
    { header: 'Open Sessions', key: 'openSessions', width: 16 },
    { header: 'RP Rank', key: 'emsRank', width: 18 },
    { header: 'Weekly Quota (Hours)', key: 'weeklyQuotaHours', width: 20 },
    { header: 'Current Week Quota Status', key: 'quotaStatus', width: 24 },
  ];
  applyHeaderStyle(wsMember.getRow(1));

  for (const m of members) {
    const stats = calculateMemberAttendanceStats(m, sessions, [], timezone);
    const rankQuota = m.emsRank && settings.rankWeeklyQuotas ? settings.rankWeeklyQuotas[m.emsRank] : undefined;
    const quotaHours = m.weeklyQuotaHoursOverride ?? rankQuota ?? settings.defaultWeeklyQuotaHours ?? 6;
    const currentWeekHours = Number((stats.currentWeekMinutes / 60).toFixed(2));
    const quotaStatus = currentWeekHours >= quotaHours ? 'Met' : 'Below Quota';

    wsMember.addRow({
      memberName: sanitizeExcelCell(m.displayName || m.discordDisplayName),
      emsId: sanitizeExcelCell(m.emsId || 'N/A'),
      role: sanitizeExcelCell(m.roleIds?.[0] || 'Member'),
      lifetimeHours: Number((stats.lifetimeCompletedMinutes / 60).toFixed(2)),
      currentWeekHours,
      previousWeekHours: Number((stats.previousWeekMinutes / 60).toFixed(2)),
      last7DaysHours: Number((stats.last7DaysMinutes / 60).toFixed(2)),
      last14DaysHours: Number((stats.last14DaysMinutes / 60).toFixed(2)),
      completedSessions: stats.completedSessionsCount,
      openSessions: stats.openSessionsCount,
      emsRank: sanitizeExcelCell(m.emsRank || 'Unassigned'),
      weeklyQuotaHours: quotaHours,
      quotaStatus,
    });
  }
  wsMember.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 13 } };

  // --------------------------------------------------------------------------
  // WORKSHEET 5: Export Information
  // --------------------------------------------------------------------------
  const wsInfo = workbook.addWorksheet('Export Information');
  wsInfo.columns = [
    { header: 'Configuration Parameter', key: 'param', width: 28 },
    { header: 'Value', key: 'value', width: 44 },
  ];
  applyHeaderStyle(wsInfo.getRow(1));

  const exportInfoRows = [
    { param: 'Department Name', value: settings.departmentName },
    { param: 'Report Type', value: 'Complete EMS Duty & Attendance Workbook' },
    { param: 'Selected Date Range', value: periodLabel },
    { param: 'Reporting Timezone', value: timezone },
    { param: 'Reporting Week Definition', value: 'Monday 00:00:00 to Sunday 23:59:59' },
    { param: 'Exported By', value: `${exportedBy.displayName} (${exportedBy.uid})` },
    { param: 'Export Timestamp', value: DateTime.now().setZone(timezone).toFormat('yyyy-MM-dd HH:mm:ss ZZZZ') },
    { param: 'Applied Filters', value: JSON.stringify(appliedFilters) },
    { param: 'Application Version', value: 'EMS Logger v1.0.0 (Production)' },
  ];

  for (const row of exportInfoRows) {
    wsInfo.addRow({
      param: sanitizeExcelCell(row.param),
      value: sanitizeExcelCell(row.value),
    });
  }

  return workbook;
}
