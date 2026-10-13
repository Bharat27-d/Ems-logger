# EMS Logger & Attendance Management System — Architecture & Implementation Plan

## 1. System Overview
EMS Logger is a production-grade operations and duty tracking platform for Emergency Medical Services personnel. It enforces server-side authorization, Discord OAuth2 authentication, Firestore transactions for atomic duty clock-in/out, timezone-aware midnight and weekly attendance splitting, role-based access control (RBAC), Excel reporting with ExcelJS, and full audit logging.

```mermaid
graph TD
    Client["React + Vite Frontend (apps/web)"]
    Discord["Discord OAuth2 API"]
    API["Express Backend API (apps/api)"]
    FirebaseAuth["Firebase Authentication"]
    Firestore[("Cloud Firestore")]
    ExcelEngine["ExcelJS Generator"]

    Client -->|"1. /auth/discord"| API
    API -->|"2. OAuth Exchange"| Discord
    Discord -->|"3. User Profile"| API
    API -->|"4. Check status & Issue Custom Token"| FirebaseAuth
    API -->|"5. Return Custom Token / Pending Status"| Client
    Client -->|"6. signInWithCustomToken"| FirebaseAuth
    Client -->|"7. API Requests with ID Token"| API
    API -->|"8. Verify Token & Authorize"| FirebaseAuth
    API -->|"9. Atomic Transactions & Queries"| Firestore
    API -->|"10. Generate XLSX Reports"| ExcelEngine
```

---

## 2. Monorepo Structure
```
d:/Ems-logger/
├── package.json               # Root workspace configuration
├── .gitignore
├── firebase.json              # Firebase Hosting & Emulator configuration
├── firestore.rules            # Restrictive Firestore security rules
├── firestore.indexes.json      # Firestore composite query indexes
├── .env.example               # Full environment variable template
├── packages/
│   └── shared/                # Shared TypeScript contracts & schemas
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── types/         # Domain models (User, Session, Role, Settings, Audit)
│           ├── permissions.ts # Constant permission keys & default role definitions
│           ├── schemas.ts     # Zod validation schemas
│           └── index.ts
├── apps/
│   ├── api/                   # Express + TypeScript backend
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── Dockerfile         # Production Cloud Run container
│   │   ├── src/
│   │   │   ├── config/        # Environment & Firebase Admin initialization
│   │   │   ├── middleware/    # Auth, authorization, rate limiting, error handling
│   │   │   ├── modules/
│   │   │   │   ├── auth/      # Discord OAuth2 & Firebase token issuance
│   │   │   │   ├── account-requests/ # Account approvals & EMS ID allocation
│   │   │   │   ├── members/   # Member profiles, role assignment, suspension
│   │   │   │   ├── roles/     # RBAC roles & permissions
│   │   │   │   ├── attendance/ # Clock in/out transactions & state management
│   │   │   │   ├── calculations/ # Timezone-aware midnight & weekly split engine
│   │   │   │   ├── corrections/ # Attendance correction requests workflow
│   │   │   │   ├── reports/   # Aggregation & ExcelJS 5-worksheet generator
│   │   │   │   ├── audit/     # Append-only audit logger
│   │   │   │   └── settings/  # System configuration & EMS counter
│   │   │   ├── routes.ts      # Main REST v1 route aggregator
│   │   │   └── server.ts      # Express application entrypoint
│   │   └── tests/             # Comprehensive automated test suites
│   └── web/                   # React + Vite + Tailwind frontend
│       ├── package.json
│       ├── vite.config.ts
│       ├── tailwind.config.js
│       ├── src/
│       │   ├── api/           # API client with auto Firebase ID token injection
│       │   ├── components/    # UI elements, badges, tables, modal dialogs
│       │   ├── contexts/      # AuthContext, NotificationContext
│       │   ├── hooks/         # Custom queries and mutations (TanStack Query)
│       │   ├── pages/         # Login, Dashboard, Clock-in, Records, Admin, etc.
│       │   ├── routes/        # Role-protected route guards
│       │   └── index.css      # EMS operational design system
└── docs/                      # Full technical documentation
```

---

## 3. Core Database Models (Cloud Firestore)
1. `users/{uid}`: Application user identity mapped uniquely to Discord user ID.
2. `accountRequests/{requestId}`: Idempotent account approval requests.
3. `attendanceSessions/{sessionId}`: Authoritative attendance sessions with server-generated timestamps.
4. `roles/{roleId}`: Dynamic and system roles.
5. `permissions/{permissionId}`: Granular capability definitions.
6. `correctionRequests/{requestId}`: Before/after duty interval modification requests.
7. `auditLogs/{logId}`: Append-only ledger of all sensitive state transitions.
8. `systemSettings/{settingsId}`: Department settings and atomic EMS ID sequence counter (`ems_counter`).

---

## 4. Attendance Calculation Engine
- **Invariant**: A member has at most 1 active attendance session at any instant.
- **Overlap Formula**: Overlap between session `[S_start, S_end]` and report window `[W_start, W_end]`:
  $$\text{Overlap} = \max\left(0, \min(S_{end}, W_{end}) - \max(S_{start}, W_{start})\right)$$
- **Midnight Splitting**: Breaks sessions crossing local calendar days (e.g. `Asia/Kolkata` 00:00:00) into per-day minute allocations without altering original session records.
- **Reporting Week Splitting**: Breaks sessions crossing the Monday 00:00:00 boundary into respective week allocations.
- **Precision**: Second-level exactness internally; formatting converted cleanly for UI and Excel.

---

## 5. Security & Isolation Invariants
1. Discord client secrets and Firebase service credentials are strictly server-side.
2. Frontend requests must supply a valid Firebase ID Token; the server verifies token authenticity, fetches authoritative account status, and computes active permissions on every request.
3. Client-supplied timestamps or durations are strictly rejected.
4. Direct client writes to Firestore are forbidden by `firestore.rules`.
