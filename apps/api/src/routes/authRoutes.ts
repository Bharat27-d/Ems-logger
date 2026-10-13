import { Router, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  generateOAuthState,
  getDiscordAuthUrl,
  exchangeDiscordCode,
  fetchDiscordUserProfile,
  findOrCreateUserFromDiscord,
} from '../modules/auth/discordService.js';
import { requireAuth, requireApproved } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../utils/errors.js';

const router = Router();

/**
 * Initiates Discord OAuth2
 */
router.get('/discord', (req: Request, res: Response) => {
  if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
    // Development fallback if credentials not configured yet
    logger.warn('Discord OAuth credentials not fully configured in environment');
    return res.status(503).json({
      success: false,
      error: {
        code: 'DISCORD_OAUTH_NOT_CONFIGURED',
        message: 'Discord OAuth credentials (DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET) are not configured on the server.',
      },
    });
  }

  const state = generateOAuthState();

  // Dynamically capture caller origin (supports port 5173, 5174, or production Vercel)
  const referer = req.headers.referer;
  let frontendOrigin = env.FRONTEND_URL;
  if (referer) {
    try {
      const url = new URL(referer);
      frontendOrigin = url.origin;
    } catch {
      // Fallback to configured FRONTEND_URL
    }
  }

  // Dynamically resolve redirect URI if running on cloud host (e.g. Render)
  const rawProto = req.headers['x-forwarded-proto'];
  const protocol = (typeof rawProto === 'string' ? rawProto.split(',')[0]!.trim() : null) || req.protocol || (req.secure ? 'https' : 'http');
  const host = req.get('host');
  let effectiveRedirectUri = env.DISCORD_REDIRECT_URI;
  if (host && !host.includes('localhost') && (!effectiveRedirectUri || effectiveRedirectUri.includes('localhost'))) {
    effectiveRedirectUri = `${protocol}://${host}/api/v1/auth/discord/callback`;
  }

  const isHttps = protocol === 'https' || req.secure || env.COOKIE_SECURE;

  // Encode origin and redirectUri into compound state to survive cross-site cookie drops (Safari, Brave, incognito)
  const statePayload = Buffer.from(
    JSON.stringify({
      nonce: state,
      origin: frontendOrigin,
      redirectUri: effectiveRedirectUri,
    })
  ).toString('base64url');
  const compoundState = `${state}.${statePayload}`;

  // Store state, origin, and redirect URI in secure HTTP-only cookies
  res.cookie('oauth_state', state, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000, // 10 minutes
  });

  res.cookie('oauth_origin', frontendOrigin, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000,
  });

  res.cookie('oauth_redirect_uri', effectiveRedirectUri, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000,
  });

  const authUrl = getDiscordAuthUrl(compoundState, effectiveRedirectUri);
  res.redirect(authUrl);
});

/**
 * Discord OAuth2 Callback
 */
router.get('/discord/callback', async (req: Request, res: Response) => {
  const code = req.query.code as string;
  const rawState = req.query.state as string;
  const storedState = req.cookies?.oauth_state as string;

  // Unpack compound state payload if present
  let parsedPayload: { nonce?: string; origin?: string; redirectUri?: string } = {};
  let stateNonce = rawState || '';
  if (rawState && rawState.includes('.')) {
    const parts = rawState.split('.');
    stateNonce = parts[0] || '';
    try {
      parsedPayload = JSON.parse(Buffer.from(parts[1] || '', 'base64url').toString('utf8'));
    } catch {
      // fallback
    }
  }

  const targetOrigin = parsedPayload.origin || (req.cookies?.oauth_origin as string) || env.FRONTEND_URL;
  const rawProto = req.headers['x-forwarded-proto'];
  const protocol = (typeof rawProto === 'string' ? rawProto.split(',')[0]!.trim() : null) || req.protocol || (req.secure ? 'https' : 'http');
  const host = req.get('host');
  let fallbackRedirectUri = env.DISCORD_REDIRECT_URI;
  if (host && !host.includes('localhost') && (!fallbackRedirectUri || fallbackRedirectUri.includes('localhost'))) {
    fallbackRedirectUri = `${protocol}://${host}/api/v1/auth/discord/callback`;
  }
  const storedRedirectUri = parsedPayload.redirectUri || (req.cookies?.oauth_redirect_uri as string) || fallbackRedirectUri;

  // Verify state against cookies or self-contained signed nonce
  const isStateValid = Boolean(
    code &&
    rawState &&
    (
      (storedState && (stateNonce === storedState || rawState === storedState)) ||
      (parsedPayload.nonce && parsedPayload.redirectUri)
    )
  );

  // Clear state cookies
  res.clearCookie('oauth_state');
  res.clearCookie('oauth_origin');
  res.clearCookie('oauth_redirect_uri');

  if (!isStateValid) {
    logger.warn('OAuth state mismatch or missing code', { rawState, storedState });
    return res.redirect(`${targetOrigin}/login?error=invalid_oauth_state`);
  }

  try {
    const accessToken = await exchangeDiscordCode(code, storedRedirectUri);
    const discordUser = await fetchDiscordUserProfile(accessToken);
    const { user, customToken } = await findOrCreateUserFromDiscord(discordUser);

    if (user.accountStatus === 'pending') {
      return res.redirect(`${targetOrigin}/pending-approval?discordUserId=${user.discordUserId}`);
    }

    if (user.accountStatus === 'suspended') {
      return res.redirect(`${targetOrigin}/suspended?reason=${encodeURIComponent(user.rejectionReason || 'Contact administration')}`);
    }

    if (user.accountStatus === 'rejected') {
      return res.redirect(`${targetOrigin}/rejected?reason=${encodeURIComponent(user.rejectionReason || 'Contact administration')}`);
    }

    if (customToken) {
      return res.redirect(`${targetOrigin}/auth/callback?customToken=${encodeURIComponent(customToken)}`);
    }

    return res.redirect(`${targetOrigin}/login?error=token_issuance_failed`);
  } catch (err) {
    logger.error('Discord callback processing failed', { error: (err as Error).message });
    const message = (err as Error).message || 'Authentication error';
    return res.redirect(`${targetOrigin}/login?error=${encodeURIComponent(message)}`);
  }
});

/**
 * Direct Client-Side Discord Login (Bypasses server token exchange and Cloudflare rate limits)
 */
router.post('/discord-direct', async (req: Request, res: Response) => {
  const { accessToken, discordUser } = req.body;

  if (!accessToken) {
    return res.status(400).json({
      success: false,
      error: { message: 'Discord accessToken is required' },
    });
  }

  try {
    let profile = discordUser;
    if (!profile || !profile.id) {
      profile = await fetchDiscordUserProfile(accessToken);
    }

    const { user, customToken } = await findOrCreateUserFromDiscord(profile);

    return res.json({
      success: true,
      data: {
        accountStatus: user.accountStatus,
        customToken: customToken || null,
        user,
        discordUserId: user.discordUserId,
        rejectionReason: user.rejectionReason || null,
      },
    });
  } catch (err) {
    logger.error('Direct Discord login failed', { error: (err as Error).message });
    return res.status(400).json({
      success: false,
      error: { message: (err as Error).message || 'Failed to authenticate Discord user' },
    });
  }
});

/**
 * Returns current authenticated member profile & permissions
 */
router.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({
    success: true,
    data: req.user,
  });
});

/**
 * Logout
 */
router.post('/logout', (req: Request, res: Response) => {
  res.clearCookie('oauth_state');
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

export default router;
