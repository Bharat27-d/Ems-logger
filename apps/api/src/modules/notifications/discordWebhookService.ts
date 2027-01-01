import { getSystemSettings } from '../settings/settingsService.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../utils/errors.js';

interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields?: DiscordEmbedField[];
  timestamp?: string;
  footer?: { text: string };
}

type WebhookCategory = 'clock' | 'request' | 'overdue';

const DISCORD_USER_AGENT = 'EMSLogger (https://ems-logger-5uqk.vercel.app, 1.0.0)';

function validateDiscordWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'discord.com' ||
        parsed.hostname === 'discordapp.com' ||
        parsed.hostname.endsWith('.discord.com'))
    );
  } catch {
    return false;
  }
}

function parseDiscordErrorDetail(status: number, bodyText: string): { statusCode: number; message: string } {
  const lower = bodyText.toLowerCase();
  const isHtml = lower.includes('<!doctype html') || lower.includes('<html');

  if (status === 429 || lower.includes('error 1015') || lower.includes('rate limit')) {
    return {
      statusCode: 429,
      message:
        'Discord / Cloudflare is temporarily rate-limiting requests from this server IP (HTTP 429). Please wait 10–15 minutes and try again.',
    };
  }

  if (!isHtml && bodyText.trim()) {
    try {
      const parsed = JSON.parse(bodyText);
      const detail = parsed.message || parsed.error_description || parsed.error;
      if (detail) {
        return {
          statusCode: status >= 400 && status < 500 ? status : 400,
          message: `Discord webhook rejected (${status}): ${detail}`,
        };
      }
    } catch {
      return {
        statusCode: 400,
        message: `Discord webhook HTTP ${status}: ${bodyText.slice(0, 180)}`,
      };
    }
  }

  return {
    statusCode: 400,
    message: `Discord webhook returned HTTP ${status}. Please verify the webhook URL and try again.`,
  };
}

async function postEmbed(webhookUrl: string, embed: DiscordEmbed, departmentName: string): Promise<void> {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': DISCORD_USER_AGENT,
    },
    body: JSON.stringify({
      username: `${departmentName} CAD`,
      embeds: [
        {
          ...embed,
          timestamp: embed.timestamp || new Date().toISOString(),
          footer: embed.footer || { text: departmentName },
        },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    const parsed = parseDiscordErrorDetail(response.status, text);
    throw new AppError(parsed.message, parsed.statusCode);
  }
}

/**
 * Sends a non-blocking Discord webhook notification when configured and enabled.
 */
export async function sendDiscordNotification(category: WebhookCategory, embed: DiscordEmbed): Promise<void> {
  try {
    const settings = await getSystemSettings();
    const url = settings.discordWebhookUrl?.trim();
    if (!url || !validateDiscordWebhookUrl(url)) return;

    if (category === 'clock' && settings.discordNotifyClockEvents === false) return;
    if (category === 'request' && settings.discordNotifyRequests === false) return;
    if (category === 'overdue' && settings.discordNotifyOverdue === false) return;

    await postEmbed(url, embed, settings.departmentName);
  } catch (err) {
    logger.warn('Discord webhook dispatch failed (non-fatal)', {
      error: (err as Error).message,
    });
  }
}

/**
 * Explicitly tests a Discord webhook URL and throws if delivery fails.
 */
export async function sendTestDiscordWebhook(customUrl?: string | null): Promise<void> {
  const settings = await getSystemSettings();
  const targetUrl = (customUrl ?? settings.discordWebhookUrl)?.trim();

  if (!targetUrl) {
    throw new AppError('No Discord webhook URL configured', 400);
  }
  if (!validateDiscordWebhookUrl(targetUrl)) {
    throw new AppError('Webhook URL must be a valid https://discord.com/api/webhooks/... URL', 400);
  }

  try {
    await postEmbed(
      targetUrl,
      {
        title: '✅ EMS CAD Webhook Connected',
        description: 'Your standalone EMS portal is now connected to this Discord channel for duty & command alerts.',
        color: 0x10b981,
      },
      settings.departmentName
    );
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(`Failed to deliver test webhook: ${(err as Error).message}`, 400);
  }
}

export function formatDurationCompact(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${hrs}h ${mins}m`;
}
