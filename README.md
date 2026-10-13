# EMS Logger & Attendance Management Platform

A production-grade web application engineered for managing Emergency Medical Services (EMS) personnel, active duty attendance, shift durations, administrator onboarding approvals, role-based access control (RBAC), and compliance reporting with multi-worksheet Excel workbooks.

---

## 🌟 Key Features

- **Discord OAuth2 Identity Verification**: Authenticate personnel using immutable Discord Snowflake user identities with secure state validation.
- **Vetting & Approval Workflow**: New Discord candidates are held in a pending state until vetted by command staff.
- **Atomic EMS ID Allocation**: Sequential, concurrency-safe EMS ID assignment (`EMS-0001`, `EMS-0002`) generated on the backend.
- **Single Active Session Invariant**: Strict Firestore transaction locks guarantee each member has at most one active shift at any instant.
- **Attendance Calculation Engine**:
  - Timezone-aware date boundaries (default `Asia/Kolkata`).
  - **Midnight Splitting**: Accurately splits multi-day sessions across local calendar days without duplicating records.
  - **Weekly Splitting**: Allocates shifts crossing Monday 00:00:00 between reporting weeks.
- **Live Operations Dashboard**: Large digital duty clock, live elapsed timer, real-time active duty board.
- **Attendance Corrections**: Members can submit shift interval correction requests; supervisors review and approve with full before/after audit tracking.
- **ExcelJS Export Engine**: Generates genuine 5-worksheet `.xlsx` workbooks (`Attendance Details`, `Daily Summary`, `Weekly Summary`, `Member Summary`, `Export Information`) with formula injection protection.
- **Immutable Audit Trail**: Append-only ledger recording all sensitive administrative events.
- **Zero Trust Security Rules**: Restrictive `firestore.rules` denying all direct client writes.

---

## 🏗️ Monorepo Architecture

```
d:/Ems-logger/
├── packages/
│   └── shared/                # Shared domain types, Zod validation schemas, permission constants
├── apps/
│   ├── api/                   # Express + TypeScript backend, Firebase Admin SDK, ExcelJS, Vitest
│   └── web/                   # React + Vite + Tailwind CSS frontend, TanStack Query, Recharts
├── docs/                      # Comprehensive technical documentation
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── AUTHENTICATION.md
│   ├── AUTHORIZATION.md
│   ├── ATTENDANCE_CALCULATIONS.md
│   ├── EXCEL_EXPORTS.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   ├── SECURITY.md
│   ├── TESTING.md
│   └── TROUBLESHOOTING.md
├── firebase.json              # Firebase Hosting & emulator configuration
├── firestore.rules            # Restrictive Firestore security rules
├── firestore.indexes.json      # Firestore composite indexes
└── .env.example               # Environment variables template
```

---

## 🚀 Quickstart Guide

### 1. Prerequisites
- Node.js v20+ / v22+
- npm v10+

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your Discord Client ID, Secret, and Firebase Project ID.

### 4. Run Automated Tests
```bash
npm test
```
All 11 unit and integration tests across TimeEngine, RBAC, and ExcelJS export will execute.

### 5. Build for Production
```bash
npm run build
```
Builds `@ems/shared`, compiles `@ems/api` TypeScript to `dist/`, and bundles `@ems/web` to `dist/`.

### 6. Development Server
```bash
# Start backend API (Port 5000)
npm run dev:api

# Start frontend Vite server (Port 5173)
npm run dev:web
```

---

## 📋 Automated Test Summary
- `tests/timeEngine.test.ts`:
  - Verified mandatory midnight crossing split: 10 Oct 22:45 to 11 Oct 02:00 (Asia/Kolkata) allocating 75m and 120m (total 195m).
  - Verified Monday 00:00:00 week boundary splitting.
  - Verified interval overlap formula.
- `tests/authorization.test.ts`:
  - Verified Super Admin full capability inheritance.
  - Verified Pending Member zero-permission isolation.
  - Verified EMS Member duty capabilities vs administrative restriction.
- `tests/excelService.test.ts`:
  - Verified formula injection sanitization (`=`, `+`, `-`, `@`).
  - Verified multi-worksheet `.xlsx` generation and physical binary reload with ExcelJS.

---

## 📄 License
Emergency Medical Services Operations Platform — Proprietary & Confidential.
