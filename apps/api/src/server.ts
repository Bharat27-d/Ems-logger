import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env, allowedOrigins } from './config/env.js';
import { logger } from './utils/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authenticateToken } from './middleware/auth.js';
import apiRouter from './routes/index.js';
import { ensureDefaultRolesAndPermissions } from './modules/roles/roleService.js';
import { getSystemSettings } from './modules/settings/settingsService.js';

export const app = express();

// Trust reverse proxies (Render, Cloudflare)
app.set('trust proxy', 1);

// Security HTTP Headers
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin or any Vercel domain or allowedOrigins
      if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app') || env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
  })
);

// Body and Cookie parsers
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// Rate Limiter
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later.',
    },
  },
});

app.use(generalLimiter);

// Health check endpoint (for Cloud Run and container monitors)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'EMS Logger API',
    version: '1.0.2',
    discordClientIdConfigured: !!env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_ID.length > 5,
    discordSecretConfigured: !!env.DISCORD_CLIENT_SECRET && env.DISCORD_CLIENT_SECRET.length > 5,
    discordRedirectUri: env.DISCORD_REDIRECT_URI,
    frontendUrl: env.FRONTEND_URL,
    environment: env.NODE_ENV,
  });
});

// Identity verification middleware
app.use(authenticateToken);

// Mount versioned REST API
app.use('/api/v1', apiRouter);

// Centralized error handling middleware
app.use(errorHandler);

// Server startup
let server: ReturnType<typeof app.listen> | undefined;

async function bootstrap() {
  try {
    logger.info('Initializing EMS Logger backend services...');
    await ensureDefaultRolesAndPermissions();
    const settings = await getSystemSettings();
    logger.info(`Department active: "${settings.departmentName}" | Timezone: ${settings.reportingTimezone}`);

    if (process.env.NODE_ENV !== 'test') {
      server = app.listen(env.PORT, () => {
        logger.info(`🚀 EMS Logger API server running on port ${env.PORT} (${env.NODE_ENV})`);
      });
    }
  } catch (err) {
    logger.error('Failed to start application server', { error: (err as Error).message });
    process.exit(1);
  }
}

// Graceful shutdown
const shutdown = () => {
  logger.info('Gracefully shutting down EMS Logger API...');
  if (server) {
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

if (process.env.NODE_ENV !== 'test') {
  bootstrap();
}
