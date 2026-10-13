import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load .env from project root or current working dir
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  FRONTEND_URL: z.string().default('https://ems-logger-5uqk.vercel.app'),
  BACKEND_URL: z.string().default('https://ems-logger-api.onrender.com'),
  ALLOWED_ORIGINS: z.string().default('https://ems-logger-5uqk.vercel.app,http://localhost:5173,http://localhost:5174,http://localhost:5000'),

  // Discord OAuth2
  DISCORD_CLIENT_ID: z.string().default('1559511255138443304'),
  DISCORD_CLIENT_SECRET: z.string().default('c5ghJDYmsFa3ihgn4KlQ10fvg5LKR00P'),
  DISCORD_REDIRECT_URI: z.string().default('https://ems-logger-api.onrender.com/api/v1/auth/discord/callback'),

  // Cookies & Sessions
  SESSION_SECRET: z.string().default('ems-logger-dev-secret-minimum-32-chars-long!'),
  COOKIE_SECURE: z.coerce.boolean().default(false),

  // Firebase
  FIREBASE_PROJECT_ID: z.string().default('ems-logger-dev'),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),
  FIRESTORE_EMULATOR_HOST: z.string().optional(),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),

  // Department Defaults
  DEPARTMENT_NAME: z.string().default('San Andreas Emergency Medical Services'),
  DEFAULT_TIMEZONE: z.string().default('Asia/Kolkata'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Environment validation failed:', parsed.error.format());
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;

export const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
