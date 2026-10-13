# Production Deployment Guide: Firebase Hosting & Google Cloud Run

## 1. Architecture Overview
- **Frontend**: React + Vite SPA deployed to **Firebase Hosting**.
- **Backend API**: Node.js + Express + TypeScript container deployed to **Google Cloud Run** in `asia-south1`.
- **Database**: **Cloud Firestore** in Native Mode.
- **Identity**: **Firebase Authentication** + **Discord OAuth2**.

---

## 2. Prerequisites
1. A Google Cloud / Firebase project with billing enabled.
2. [Google Cloud CLI (`gcloud`)](https://cloud.google.com/sdk/docs/install) installed and authenticated.
3. [Firebase CLI (`firebase-tools`)](https://firebase.google.com/docs/cli) installed.
4. Discord Application created in the Discord Developer Portal.

---

## 3. Step 1: Backend Deployment (Google Cloud Run)

### 1. Build and Submit the Container Image
Run from project root:
```bash
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/ems-logger-api -f apps/api/Dockerfile .
```

### 2. Deploy to Cloud Run
```bash
gcloud run deploy ems-logger-api \
  --image gcr.io/YOUR_PROJECT_ID/ems-logger-api \
  --platform managed \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,PORT=8080,FIREBASE_PROJECT_ID=YOUR_PROJECT_ID,DEFAULT_TIMEZONE=Asia/Kolkata,FRONTEND_URL=https://YOUR_FIREBASE_APP.web.app" \
  --set-secrets "DISCORD_CLIENT_ID=discord-client-id:latest,DISCORD_CLIENT_SECRET=discord-client-secret:latest,SESSION_SECRET=session-secret:latest"
```

### 3. Update Discord Developer Portal
In Discord Developer Portal -> **OAuth2** -> **Redirects**, add your production callback:
`https://YOUR_CLOUD_RUN_URL/api/v1/auth/discord/callback`

---

## 4. Step 2: Firestore Security Rules & Indexes Deployment

Deploy Firestore configuration:
```bash
firebase deploy --only firestore:rules,firestore:indexes
```

---

## 5. Step 3: Frontend Deployment (Firebase Hosting)

### 1. Configure Production Environment
In `apps/web/.env.production`:
```env
VITE_API_BASE_URL=https://YOUR_CLOUD_RUN_URL/api/v1
VITE_BACKEND_URL=https://YOUR_CLOUD_RUN_URL
VITE_FIREBASE_API_KEY=YOUR_FIREBASE_API_KEY
VITE_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
VITE_FIREBASE_AUTH_DOMAIN=YOUR_PROJECT_ID.firebaseapp.com
```

### 2. Build and Deploy
```bash
npm run build:web
firebase deploy --only hosting
```

---

## 6. Continuous Deployment & Backups
- **Scheduled Backups**: Use Google Cloud Scheduled Tasks to trigger Firestore automated export backups to a secure Cloud Storage bucket (`gs://your-project-firestore-backups/`).
- **Secret Management**: Store Discord client secrets and session keys strictly in Google Cloud Secret Manager.
