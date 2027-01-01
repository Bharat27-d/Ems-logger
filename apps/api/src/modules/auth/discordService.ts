import crypto from 'crypto';
import { env } from '../../config/env.js';
import { db, firebaseAuth } from '../../config/firebase.js';
import { User, AccountRequest, SYSTEM_ROLE_IDS } from '@ems/shared';
import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { createAuditLog } from '../audit/auditService.js';
import { allocateNextEmsId } from '../settings/settingsService.js';
import { sendDiscordNotification } from '../notifications/discordWebhookService.js';

export interface DiscordUserIdentity {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  email?: string | null;
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function getDiscordAuthUrl(state: string, redirectUri?: string): string {
  const targetRedirectUri = redirectUri || env.DISCORD_REDIRECT_URI;
  const params = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    redirect_uri: targetRedirectUri,
    response_type: 'code',
    scope: 'identify',
    state,
    prompt: 'consent',
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

export async function exchangeDiscordCode(code: string, redirectUri?: string): Promise<string> {
  const targetRedirectUri = redirectUri || env.DISCORD_REDIRECT_URI;
  const body = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    client_secret: env.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: targetRedirectUri,
  });

  const DISCORD_USER_AGENT = 'EMSLogger (https://ems-logger-5uqk.vercel.app, 1.0.0)';

  const response = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': DISCORD_USER_AGENT,
      'Accept': 'application/json',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    logger.error('Discord token exchange failed', { status: response.status, errorText, redirectUri: targetRedirectUri });
    let detail = '';
    try {
      const parsed = JSON.parse(errorText);
      detail = parsed.error_description ||
               parsed.error ||
               parsed.message ||
               (parsed.errors ? JSON.stringify(parsed.errors) : '') ||
               errorText;
    } catch {
      detail = errorText || `HTTP ${response.status}`;
    }
    if (!detail) detail = `HTTP ${response.status} Error`;

    if (response.status === 429 || detail.toLowerCase().includes('rate limit')) {
      throw new AppError(
        'Discord is temporarily rate-limiting automated requests. Please wait 10-15 minutes for Discord cooldown before trying again.',
        429
      );
    }

    throw new AppError(`Failed to exchange authorization code with Discord: ${detail}`, 400);
  }

  const data = (await response.json()) as { access_token: string };
  return data.access_token;
}

export async function fetchDiscordUserProfile(accessToken: string): Promise<DiscordUserIdentity> {
  const response = await fetch('https://discord.com/api/users/@me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': 'EMSLogger (https://ems-logger-5uqk.vercel.app, 1.0.0)',
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new AppError('Failed to fetch user profile from Discord', 400);
  }

  return (await response.json()) as DiscordUserIdentity;
}

export function formatDiscordAvatarUrl(discordUser: DiscordUserIdentity): string {
  if (discordUser.avatar) {
    return `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`;
  }
  const defaultIndex = (BigInt(discordUser.id) >> 22n) % 6n;
  return `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;
}

/**
 * Maps Discord identity to application user.
 * Provisions user document and initial account request if new.
 * Super Admin bootstrapping: if zero users exist in Firestore, first user becomes approved Super Admin.
 */
export async function findOrCreateUserFromDiscord(discordUser: DiscordUserIdentity): Promise<{
  user: User;
  isNewUser: boolean;
  customToken?: string;
}> {
  const avatarUrl = formatDiscordAvatarUrl(discordUser);
  const displayName = discordUser.global_name || discordUser.username;

  // Search by immutable discordUserId
  const usersSnapshot = await db
    .collection('users')
    .where('discordUserId', '==', discordUser.id)
    .limit(1)
    .get();

  const now = new Date().toISOString();

  if (!usersSnapshot.empty) {
    // Existing User
    const doc = usersSnapshot.docs[0]!;
    const existing = doc.data() as User;

    // Update Discord metadata & lastLoginAt
    const updated: User = {
      ...existing,
      discordUsername: discordUser.username,
      discordDisplayName: displayName,
      discordAvatarUrl: avatarUrl,
      lastLoginAt: now,
      updatedAt: now,
    };
    await doc.ref.set(updated, { merge: true });

    // Issue custom token only for approved active accounts
    let customToken: string | undefined;
    if (existing.accountStatus === 'approved') {
      customToken = await firebaseAuth.createCustomToken(existing.uid, {
        accountStatus: existing.accountStatus,
        emsId: existing.emsId,
      });
    }

    return { user: updated, isNewUser: false, customToken };
  }

  // Check if this is the very first user in the database (bootstrap Super Admin)
  const allUsersCountSnapshot = await db.collection('users').limit(1).get();
  const isFirstUser = allUsersCountSnapshot.empty;

  // Generate deterministic UID based on Discord User ID
  const uid = `discord_${discordUser.id}`;
  const userRef = db.collection('users').doc(uid);

  let initialStatus: User['accountStatus'] = 'pending';
  let initialRoleIds: string[] = [SYSTEM_ROLE_IDS.PENDING_MEMBER];
  let emsId: string | null = null;
  let approvedAt: string | null = null;
  let approvedBy: string | null = null;

  if (isFirstUser) {
    logger.info(`Bootstrapping first user as Super Admin: ${displayName} (${discordUser.id})`);
    initialStatus = 'approved';
    initialRoleIds = [SYSTEM_ROLE_IDS.SUPER_ADMIN];
    emsId = await allocateNextEmsId();
    approvedAt = now;
    approvedBy = 'system_bootstrap';
  }

  const newUser: User = {
    uid,
    discordUserId: discordUser.id,
    discordUsername: discordUser.username,
    discordDisplayName: displayName,
    discordAvatarUrl: avatarUrl,
    displayName,
    emsId,
    roleIds: initialRoleIds,
    accountStatus: initialStatus,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
    approvedAt,
    approvedBy,
  };

  await userRef.set(newUser);

  // If not first user, create account request for administrator review
  if (!isFirstUser) {
    const requestRef = db.collection('accountRequests').doc(discordUser.id);
    const accountReq: AccountRequest = {
      id: discordUser.id,
      discordUserId: discordUser.id,
      uid,
      requestedDisplayName: displayName,
      discordUsername: discordUser.username,
      discordAvatarUrl: avatarUrl,
      status: 'pending',
      requestedAt: now,
    };
    await requestRef.set(accountReq);

    await createAuditLog({
      actorUid: uid,
      actorDisplayName: displayName,
      action: 'create_account_request',
      targetType: 'account_request',
      targetId: discordUser.id,
      metadata: { discordUserId: discordUser.id, requestedDisplayName: displayName },
    });

    void sendDiscordNotification('request', {
      title: '🪪 New Member Onboarding Request',
      color: 0x3b82f6,
      fields: [
        { name: 'Applicant', value: displayName, inline: true },
        { name: 'Discord Handle', value: discordUser.username, inline: true },
      ],
    });
  } else {
    await createAuditLog({
      actorUid: uid,
      actorDisplayName: displayName,
      action: 'bootstrap_super_admin',
      targetType: 'user',
      targetId: uid,
      metadata: { emsId, roles: initialRoleIds },
    });
  }

  let customToken: string | undefined;
  if (initialStatus === 'approved') {
    customToken = await firebaseAuth.createCustomToken(uid, {
      accountStatus: initialStatus,
      emsId,
    });
  }

  return { user: newUser, isNewUser: true, customToken };
}
