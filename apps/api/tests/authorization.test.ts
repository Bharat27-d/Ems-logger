import { describe, it, expect, vi } from 'vitest';
import { SYSTEM_ROLE_IDS, PERMISSIONS, DEFAULT_ROLES } from '@ems/shared';

// Mock Firestore db so test executes instantaneously without network
vi.mock('../src/config/firebase.js', () => {
  return {
    db: {
      collection: (name: string) => ({
        get: async () => {
          if (name === 'permissions') {
            return {
              empty: false,
              docs: PERMISSIONS.map((p) => ({
                data: () => p,
              })),
            };
          }
          return {
            empty: false,
            docs: DEFAULT_ROLES.map((r) => ({
              data: () => r,
            })),
          };
        },
      }),
    },
    firebaseAuth: {},
    firebaseAdmin: {},
  };
});

import { resolvePermissionsForRoles } from '../src/modules/roles/roleService.js';

describe('Role-Based Access Control Engine', () => {
  it('Super Admin automatically resolves all system permissions', async () => {
    const perms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.SUPER_ADMIN]);
    expect(perms.length).toBe(PERMISSIONS.length);
    expect(perms).toContain('attendance.clock_in');
    expect(perms).toContain('roles.create');
    expect(perms).toContain('settings.edit');
    expect(perms).toContain('attendance.export');
  });

  it('Pending Member resolves zero protected operational permissions', async () => {
    const perms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.PENDING_MEMBER]);
    expect(perms).toEqual([]);
    expect(perms).not.toContain('attendance.clock_in');
    expect(perms).not.toContain('members.view');
  });

  it('EMS Member receives standard duty permissions without administrative access', async () => {
    const perms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.EMS_MEMBER]);
    expect(perms).toContain('attendance.clock_in');
    expect(perms).toContain('attendance.clock_out');
    expect(perms).toContain('attendance.view_own');
    expect(perms).toContain('attendance.correct');

    // Forbidden for ordinary EMS Member
    expect(perms).not.toContain('members.suspend');
    expect(perms).not.toContain('members.approve');
    expect(perms).not.toContain('roles.create');
    expect(perms).not.toContain('settings.edit');
    expect(perms).not.toContain('attendance.view_department');
  });

  it('EMS Supervisor receives departmental roster and correction approval capabilities', async () => {
    const perms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.EMS_SUPERVISOR]);
    expect(perms).toContain('attendance.approve_correction');
    expect(perms).toContain('attendance.view_department');
    expect(perms).toContain('members.view');
    expect(perms).toContain('reports.export');
  });

  it('Department Duty Board access is permitted for leadership/supervisors and forbidden for standard EMS members', async () => {
    const memberPerms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.EMS_MEMBER]);
    const supervisorPerms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.EMS_SUPERVISOR]);
    const adminPerms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.ADMIN]);
    const superAdminPerms = await resolvePermissionsForRoles([SYSTEM_ROLE_IDS.SUPER_ADMIN]);

    expect(memberPerms).not.toContain('attendance.view_department');
    expect(supervisorPerms).toContain('attendance.view_department');
    expect(adminPerms).toContain('attendance.view_department');
    expect(superAdminPerms).toContain('attendance.view_department');
  });
});
