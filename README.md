# EMS Logger & Attendance Management Platform

> [!CAUTION]
> **Proprietary Software — All Rights Reserved. No License Granted.**
>
> This repository is publicly visible **strictly for portfolio and review purposes**. No permission or license is granted to copy, reproduce, modify, distribute, host, deploy, sublicense, or create derivative works from any code, documentation, or assets in this repository without explicit prior written consent from the author.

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

## 🛠️ Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts
- **Backend**: Node.js, Express, TypeScript, Firebase Admin SDK, ExcelJS, Zod
- **Database & Security**: Cloud Firestore with restrictive security rules
- **Testing**: Vitest (covering `TimeEngine`, `Authorization`, and `ExcelService`)

---

## 📄 Copyright & Terms of Use

**Copyright © 2026 Bharat Digrase. All Rights Reserved.**

This source code is proprietary and confidential. Making this repository publicly viewable does **not** grant any open-source or usage license:

- **No Copying or Redistribution**: You may not copy, download for reuse, mirror, publish, or redistribute this codebase in whole or in part.
- **No Derivative Works**: You may not modify, adapt, translate, or build derivative applications or services from this repository.
- **No Commercial or Self-Hosted Use**: You may not deploy, run, or use this software (or any portion of it) for personal, organizational, or commercial purposes without written authorization from the copyright owner.
- **GitHub Visibility Notice**: While GitHub's platform rules allow viewing public repositories, all intellectual property rights remain exclusively with the author.

For licensing or permission inquiries, please contact the repository owner directly.
