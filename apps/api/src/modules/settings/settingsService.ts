import { db } from '../../config/firebase.js';
import { SystemSettings } from '@ems/shared';
import { env } from '../../config/env.js';
import { createAuditLog } from '../audit/auditService.js';

export const DEFAULT_SETTINGS: SystemSettings = {
  departmentName: env.DEPARTMENT_NAME || 'San Andreas Emergency Medical Services',
  reportingTimezone: env.DEFAULT_TIMEZONE || 'Asia/Kolkata',
  reportingWeekStartDay: 1, // Monday
  emsIdPrefix: 'EMS',
  emsIdPadding: 4,
  allowSelfCorrectionRequests: true,
  maxSessionHoursWarning: 16,
  exportDefaultPeriod: 'current_week',
  stations: [
    'Pillbox Hill Medical Center',
    'Sandy Shores Medical Center',
    'Paleto Bay Care Center',
    'Mount Zonah Medical Center',
  ],
  units: [
    'Rescue-1',
    'Rescue-2',
    'Rescue-3',
    'Medic-10',
    'Medic-11',
    'MedEvac-1',
    'Command-1',
  ],
  ranks: [
    'Cadet',
    'EMT-Basic',
    'Paramedic',
    'Senior Paramedic',
    'Lieutenant',
    'Captain',
    'Deputy Chief',
    'Chief of EMS',
  ],
  certificationsList: [
    'FTO',
    'MedEvac Pilot',
    'Surgical',
    'Search & Rescue',
    'Tactical EMS',
    'Hazmat',
  ],
  defaultWeeklyQuotaHours: 6,
  rankWeeklyQuotas: {
    Cadet: 5,
    'EMT-Basic': 6,
    Paramedic: 8,
    'Senior Paramedic': 8,
    Lieutenant: 6,
    Captain: 5,
    'Deputy Chief': 4,
    'Chief of EMS': 4,
  },
  discordWebhookUrl: null,
  discordNotifyClockEvents: true,
  discordNotifyRequests: true,
  discordNotifyOverdue: true,
  autoCloseOverdueEnabled: false,
};

const SETTINGS_DOC_ID = 'global';

export async function getSystemSettings(): Promise<SystemSettings> {
  const doc = await db.collection('systemSettings').doc(SETTINGS_DOC_ID).get();
  if (!doc.exists) {
    // Seed default settings document
    await db.collection('systemSettings').doc(SETTINGS_DOC_ID).set(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }
  return { ...DEFAULT_SETTINGS, ...doc.data() } as SystemSettings;
}

export async function updateSystemSettings(
  updates: Partial<SystemSettings>,
  actor: { uid: string; displayName: string }
): Promise<SystemSettings> {
  const settingsRef = db.collection('systemSettings').doc(SETTINGS_DOC_ID);
  const current = await getSystemSettings();

  const newSettings: SystemSettings = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.uid,
  };

  await settingsRef.set(newSettings, { merge: true });

  await createAuditLog({
    actorUid: actor.uid,
    actorDisplayName: actor.displayName,
    action: 'update_system_settings',
    targetType: 'setting',
    targetId: SETTINGS_DOC_ID,
    metadata: { previous: current, updated: newSettings },
  });

  return newSettings;
}

/**
 * Concurrency-safe, transactional EMS ID generation.
 * Allocates sequence number from systemCounters/ems_counter.
 * Example format: EMS-0001
 */
export async function allocateNextEmsId(customPrefix?: string, customPadding?: number): Promise<string> {
  const counterRef = db.collection('systemCounters').doc('ems_counter');
  const settings = await getSystemSettings();

  const prefix = customPrefix || settings.emsIdPrefix || 'EMS';
  const padding = customPadding || settings.emsIdPadding || 4;

  const nextId = await db.runTransaction(async (transaction) => {
    const counterDoc = await transaction.get(counterRef);
    let nextSeq = 1;

    if (counterDoc.exists) {
      const data = counterDoc.data();
      nextSeq = ((data?.currentSequence as number) || 0) + 1;
    }

    transaction.set(
      counterRef,
      {
        currentSequence: nextSeq,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    const paddedNum = String(nextSeq).padStart(padding, '0');
    return `${prefix}-${paddedNum}`;
  });

  return nextId;
}
