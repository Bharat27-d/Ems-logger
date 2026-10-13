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
  const protocol = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const host = req.get('host');
  let effectiveRedirectUri = env.DISCORD_REDIRECT_URI;
  if (host && !host.includes('localhost') && (!effectiveRedirectUri || effectiveRedirectUri.includes('localhost'))) {
    effectiveRedirectUri = `${protocol}://${host}/api/v1/auth/discord/callback`;
  }

  // Store state, origin, and redirect URI in secure HTTP-only cookies
  res.cookie('oauth_state', state, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000, // 10 minutes
  });

  res.cookie('oauth_origin', frontendOrigin, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
  });

  res.cookie('oauth_redirect_uri', effectiveRedirectUri, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
  });

  const authUrl = getDiscordAuthUrl(state, effectiveRedirectUri);
  res.redirect(authUrl);
});

/**
 * Discord OAuth2 Callback
 */
router.get('/discord/callback', async (req: Request, res: Response) => {
  const code = req.query.code as string;
  const state = req.query.state as string;
  const storedState = req.cookies?.oauth_state as string;
  const targetOrigin = (req.cookies?.oauth_origin as string) || env.FRONTEND_URL;
  const protocol = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const host = req.get('host');
  let fallbackRedirectUri = env.DISCORD_REDIRECT_URI;
  if (host && !host.includes('localhost') && (!fallbackRedirectUri || fallbackRedirectUri.includes('localhost'))) {
    fallbackRedirectUri = `${protocol}://${host}/api/v1/auth/discord/callback`;
  }
  const storedRedirectUri = (req.cookies?.oauth_redirect_uri as string) || fallbackRedirectUri;

  // Clear state cookies
  res.clearCookie('oauth_state');
  res.clearCookie('oauth_origin');
  res.clearCookie('oauth_redirect_uri');

  if (!code || !state || state !== storedState) {
    logger.warn('OAuth state mismatch or missing code', { state, storedState });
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
