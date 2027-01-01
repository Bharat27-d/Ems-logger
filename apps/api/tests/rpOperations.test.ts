import { describe, it, expect, vi } from 'vitest';
import {
  ClockInSchema,
  ActiveShiftUpdateSchema,
  ForceClockOutSchema,
  CorrectionRequestCreateSchema,
  LoaCreateSchema,
  EpcrCreateSchema,
  AnnouncementCreateSchema,
  SopProtocolUpsertSchema,
  DisciplineCreateSchema,
  PERMISSIONS,
  DEFAULT_ROLES,
  SYSTEM_ROLE_IDS,
} from '@ems/shared';

vi.mock('../src/config/firebase.js', () => ({
  db: {
    collection: (name: string) => ({
      get: async () => ({
        empty: false,
        docs: (name === 'permissions' ? PERMISSIONS : DEFAULT_ROLES).map((d) => ({
          data: () => d,
        })),
      }),
    }),
  },
  firebaseAuth: {},
  firebaseAdmin: {},
}));

import { resolvePermissionsForRoles } from '../src/modules/roles/roleService.js';

describe('Standalone RP EMS Schemas & Permissions', () => {
  it('validates clock-in unit/station/partner/10-code fields', () => {
    const parsed = ClockInSchema.parse({
      unitCallsign: 'Rescue-1',
      station: 'Pillbox Hill Medical Center',
      partnerName: 'Medic Alex',
      dutyStatusCode: '10-8',
      notes: 'Patrol shift',
    });
    expect(parsed.unitCallsign).toBe('Rescue-1');
    expect(parsed.dutyStatusCode).toBe('10-8');
  });

  it('validates break toggles and force clock-out payloads', () => {
    expect(ActiveShiftUpdateSchema.parse({ breakAction: 'start' }).breakAction).toBe('start');
    expect(ForceClockOutSchema.parse({ reason: 'Player logged off RP' }).reason).toBe('Player logged off RP');
    expect(() => ForceClockOutSchema.parse({ reason: 'no' })).toThrow();
  });

  it('supports missed_shift correction requests without an existing sessionId', () => {
    const missed = CorrectionRequestCreateSchema.parse({
      requestType: 'missed_shift',
      requestedClockInAt: '2026-11-01T10:00:00.000Z',
      requestedClockOutAt: '2026-11-01T12:30:00.000Z',
      reason: 'Forgot to click clock in before emergency dispatch',
    });
    expect(missed.requestType).toBe('missed_shift');

    expect(() =>
      CorrectionRequestCreateSchema.parse({
        requestType: 'edit_session',
        sessionId: '',
        requestedClockInAt: '2026-11-01T10:00:00.000Z',
        requestedClockOutAt: '2026-11-01T12:30:00.000Z',
        reason: 'Missing sessionId should fail',
      })
    ).toThrow();
  });

  it('validates LOA date ordering, ePCR reports, announcements, SOPs, and discipline', () => {
    const loa = LoaCreateSchema.parse({
      startDate: '2026-12-01',
      endDate: '2026-12-05',
      reason: 'Family vacation out of town',
    });
    expect(loa.endDate).toBe('2026-12-05');

    expect(() =>
      LoaCreateSchema.parse({
        startDate: '2026-12-10',
        endDate: '2026-12-05',
        reason: 'Invalid reversed range',
      })
    ).toThrow();

    const epcr = EpcrCreateSchema.parse({
      patientName: 'Jane Doe',
      location: 'Legion Square',
      incidentType: 'MVA / Traffic Collision',
      injuries: 'Fractured wrist',
      treatmentGiven: 'Splint applied, transported to Pillbox',
      outcome: 'transported',
      billingAmount: 750,
    });
    expect(epcr.billingAmount).toBe(750);

    expect(
      AnnouncementCreateSchema.parse({ title: 'ICU Alert', content: 'Bed 2 occupied' }).category
    ).toBe('command_notice');
    expect(
      SopProtocolUpsertSchema.parse({
        category: 'billing',
        title: 'Air Rescue',
        amount: 2000,
        description: 'Helicopter extraction fee',
      }).amount
    ).toBe(2000);
    expect(
      DisciplineCreateSchema.parse({ type: 'commendation', reason: 'Saved 4 civilians during mass casualty' }).type
    ).toBe('commendation');
  });

  it('grants member operational permissions while keeping command actions restricted', async () => {
    const memberPerms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.EMS_MEMBER]);
    expect(memberPerms).toContain('attendance.view_active_roster');
    expect(memberPerms).toContain('epcr.create');
    expect(memberPerms).toContain('loa.request');
    expect(memberPerms).not.toContain('attendance.force_clock_out');
    expect(memberPerms).not.toContain('loa.approve');
    expect(memberPerms).not.toContain('operations.manage');
    expect(memberPerms).not.toContain('members.discipline');

    const supervisorPerms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.EMS_SUPERVISOR]);
    expect(supervisorPerms).toContain('attendance.force_clock_out');
    expect(supervisorPerms).toContain('epcr.view_all');
    expect(supervisorPerms).toContain('loa.approve');
    expect(supervisorPerms).toContain('operations.manage');
    expect(supervisorPerms).toContain('members.discipline');
  });
});
