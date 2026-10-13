import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let app: admin.app.App;

try {
  if (admin.apps.length > 0) {
    app = admin.apps[0]!;
  } else {
    let credential: admin.credential.Credential | undefined;

    if (env.FIREBASE_SERVICE_ACCOUNT_PATH && fs.existsSync(env.FIREBASE_SERVICE_ACCOUNT_PATH)) {
      const resolvedPath = path.resolve(env.FIREBASE_SERVICE_ACCOUNT_PATH);
      const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
      credential = admin.credential.cert(serviceAccount);
      logger.info(`Loaded Firebase credentials from file: ${resolvedPath}`);
    } else if (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
      credential = admin.credential.cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      });
      logger.info('Loaded Firebase credentials from environment variables');
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      credential = admin.credential.applicationDefault();
      logger.info('Loaded Firebase credentials from GOOGLE_APPLICATION_CREDENTIALS');
    } else {
      // Development / Emulator / Cloud Run Default Service Account
      logger.warn('No explicit Firebase service account key provided. Falling back to default project credentials.');
      credential = admin.credential.applicationDefault();
    }

    app = admin.initializeApp({
      credential,
      projectId: env.FIREBASE_PROJECT_ID,
    });
  }
} catch (error) {
  logger.warn('Firebase initialization with credentials failed, initializing with projectId only (Emulator / Test mode):', {
    error: (error as Error).message,
  });
  if (admin.apps.length === 0) {
    app = admin.initializeApp({
      projectId: env.FIREBASE_PROJECT_ID,
    });
  } else {
    app = admin.apps[0]!;
  }
}

export const firebaseAdmin = admin;
export const firebaseAuth = app.auth();
export const db = app.firestore();

// Configure Firestore settings
db.settings({
  ignoreUndefinedProperties: true,
});
