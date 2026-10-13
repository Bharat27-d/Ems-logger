# Attendance Calculation Engine Specification

## 1. Overview
The calculation engine (`apps/api/src/modules/calculations/timeEngine.ts`) is a shared, deterministic module responsible for computing duty session durations, midnight calendar-day splits, Monday 00:00 reporting-week allocations, rolling period totals, and department summaries.

---

## 2. Critical Calculation Invariants

### 1. Invariant: Single Active Session
A member may have **at most one active duty session** (`clockOutAt === null` / `status === 'in_progress'`) at any given moment. This is enforced via Firestore transactions locking `memberAttendanceState/{uid}`.

### 2. Timezone-Aware Date Boundaries
All stored timestamps are UTC-compatible ISO 8601 strings or Firestore Timestamps. All date boundaries (midnight 00:00:00 and Monday 00:00:00) are evaluated in the configured department timezone (default: `Asia/Kolkata`).

### 3. Interval Overlap Formula
For any session interval $[S_{\text{start}}, S_{\text{end}}]$ and target reporting window $[W_{\text{start}}, W_{\text{end}}]$, the overlap duration is computed as:
$$\text{Overlap} = \max\left(0, \min(S_{\text{end}}, W_{\text{end}}) - \max(S_{\text{start}}, W_{\text{start}})\right)$$

### 4. Precision Preservation
Internal calculations preserve exact second-level precision. Display hours are formatted as $( \text{seconds} / 3600 )$ with two decimal places.

---

## 3. Boundary Splitting Walkthrough

### Midnight Splitting Example (Mandatory Specification)
- **Session Clock-In**: 10 October 2026, 10:45 PM (`2026-10-10T22:45:00+05:30`)
- **Session Clock-Out**: 11 October 2026, 2:00 AM (`2026-10-11T02:00:00+05:30`)
- **Timezone**: `Asia/Kolkata` (+05:30)

#### Calculation:
1. Total Session Duration:
   $$\text{Start} = 22:45 \quad \text{End} = 02:00 \implies 3 \text{ hours } 15 \text{ minutes} = 195 \text{ minutes } (11,700 \text{ seconds})$$
2. 10 October Overlap (22:45:00 to 24:00:00):
   $$1 \text{ hour } 15 \text{ minutes} = 75 \text{ minutes } (4,500 \text{ seconds})$$
3. 11 October Overlap (00:00:00 to 02:00:00):
   $$2 \text{ hours } 00 \text{ minutes} = 120 \text{ minutes } (7,200 \text{ seconds})$$
4. Original session record is preserved as **one single record** in `attendanceSessions`. Midnight splits are derived allocations for daily reports.

### Reporting Week Splitting (Monday 00:00:00)
- **Session Clock-In**: Sunday 11 October 2026, 11:00 PM (`2026-10-11T23:00:00+05:30`)
- **Session Clock-Out**: Monday 12 October 2026, 2:00 AM (`2026-10-12T02:00:00+05:30`)
- **Boundary**: Monday 00:00:00 separates Week 1 (ended Sunday 11 Oct) from Week 2 (started Monday 12 Oct).

#### Allocation:
- **Week 1 Allocation** (Sunday 23:00 to 24:00): $1 \text{ hour} = 60 \text{ minutes}$
- **Week 2 Allocation** (Monday 00:00 to 02:00): $2 \text{ hours} = 120 \text{ minutes}$

---

## 4. Open-Session Handling
Sessions currently in progress (`status: 'in_progress'`) are excluded from finalized completed duty hours totals to prevent preliminary or unbounded values from contaminating official accounting. However, in the member interface and live duty board, real-time estimated elapsed duration is displayed dynamically.
