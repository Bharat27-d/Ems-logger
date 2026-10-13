import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import {
  generateAttendanceExcelWorkbook,
  sanitizeExcelCell,
} from '../src/modules/reports/excelService.js';
import { AttendanceSession, User, SystemSettings } from '@ems/shared';

describe('ExcelJS Export Engine', () => {
  it('escapes potential formula injection tokens (=, +, -, @)', () => {
    expect(sanitizeExcelCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(sanitizeExcelCell('+CMD|calc')).toBe("'+CMD|calc");
    expect(sanitizeExcelCell('-123')).toBe("'-123");
    expect(sanitizeExcelCell('@SUM()')).toBe("'@SUM()");
    expect(sanitizeExcelCell('Normal Text')).toBe('Normal Text');
    expect(sanitizeExcelCell(1234)).toBe(1234);
  });

  it('generates a valid, reopenable .xlsx workbook with all 5 mandatory worksheets', async () => {
    const mockUser: User = {
      uid: 'user_test_1',
      discordUserId: '123456789',
      discordUsername: 'medic_dave',
      discordDisplayName: 'Dave Medic',
      discordAvatarUrl: null,
      displayName: 'Dave Medic',
      emsId: 'EMS-0001',
      roleIds: ['role_ems_member'],
      accountStatus: 'approved',
      createdAt: '2026-10-10T00:00:00Z',
      updatedAt: '2026-10-10T00:00:00Z',
      lastLoginAt: '2026-10-10T00:00:00Z',
    };

    const mockSession: AttendanceSession = {
      id: 'sess_oct10',
      memberUid: 'user_test_1',
      discordUserId: '123456789',
      emsIdSnapshot: 'EMS-0001',
      displayNameSnapshot: 'Dave Medic',
      clockInAt: '2026-10-10T22:45:00+05:30',
      clockOutAt: '2026-10-11T02:00:00+05:30',
      durationSeconds: 195 * 60,
      status: 'completed',
      createdAt: '2026-10-10T22:45:00+05:30',
      updatedAt: '2026-10-11T02:00:00+05:30',
    };

    const mockSettings: SystemSettings = {
      departmentName: 'San Andreas Emergency Medical Services',
      reportingTimezone: 'Asia/Kolkata',
      reportingWeekStartDay: 1,
      emsIdPrefix: 'EMS',
      emsIdPadding: 4,
      allowSelfCorrectionRequests: true,
      maxSessionHoursWarning: 16,
      exportDefaultPeriod: 'current_week',
    };

    const workbook = await generateAttendanceExcelWorkbook({
      sessions: [mockSession],
      members: [mockUser],
      settings: mockSettings,
      exportedBy: { uid: 'admin_1', displayName: 'Chief Administrator' },
      periodLabel: 'Current Reporting Week',
      appliedFilters: { status: 'all' },
      includeDiscordId: true,
    });

    // Write to buffer
    const buffer = await workbook.xlsx.writeBuffer();
    expect(buffer).toBeDefined();
    expect(buffer.byteLength).toBeGreaterThan(1000);

    // Reopen buffer with new ExcelJS instance to verify workbook validity
    const reopenedWorkbook = new ExcelJS.Workbook();
    await reopenedWorkbook.xlsx.load(buffer as any);

    const worksheetNames = reopenedWorkbook.worksheets.map((ws) => ws.name);
    expect(worksheetNames).toEqual([
      'Attendance Details',
      'Daily Summary',
      'Weekly Summary',
      'Member Summary',
      'Export Information',
    ]);

    // Validate Attendance Details Worksheet
    const wsDetails = reopenedWorkbook.getWorksheet('Attendance Details');
    expect(wsDetails).toBeDefined();
    expect(wsDetails?.rowCount).toBeGreaterThanOrEqual(2); // Header + 1 row
    const firstDataRow = wsDetails?.getRow(2);
    expect(firstDataRow?.getCell(1).value).toBe('sess_oct10');
    expect(firstDataRow?.getCell(2).value).toBe('Dave Medic');
    expect(firstDataRow?.getCell(3).value).toBe('EMS-0001');

    // Validate Daily Summary Worksheet (verifying midnight split)
    const wsDaily = reopenedWorkbook.getWorksheet('Daily Summary');
    expect(wsDaily).toBeDefined();
    expect(wsDaily?.rowCount).toBe(3); // Header + 2 split rows (10th and 11th)

    // Validate Export Information
    const wsInfo = reopenedWorkbook.getWorksheet('Export Information');
    expect(wsInfo).toBeDefined();
    expect(wsInfo?.rowCount).toBeGreaterThanOrEqual(8);
  });
});
