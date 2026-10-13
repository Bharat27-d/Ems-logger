# Testing Suite & Verification Guide

## 1. Test Architecture
EMS Logger features automated test suites powered by **Vitest** for verifying core business invariants, boundary calculations, authorization rules, and Excel generation.

---

## 2. Test Suites
1. **Attendance Calculation Engine (`tests/timeEngine.test.ts`)**:
   - Verifies the mandatory midnight splitting specification:
     - 10 Oct 2026 22:45 to 11 Oct 2026 02:00 in `Asia/Kolkata`
     - Duration: 195 minutes (11,700s)
     - 10 Oct allocation: 75 minutes
     - 11 Oct allocation: 120 minutes
   - Verifies Monday 00:00:00 reporting-week boundary crossings.
   - Verifies interval overlap calculations.
2. **Role-Based Access Control (`tests/authorization.test.ts`)**:
   - Super Admin permission inheritance.
   - Pending Member clearance isolation (zero operational permissions).
   - EMS Member duty permissions vs restricted administrative capabilities.
   - EMS Supervisor departmental oversight capabilities.
3. **Excel Workbook Generation (`tests/excelService.test.ts`)**:
   - Formula injection sanitization (`=`, `+`, `-`, `@`).
   - Generation and physical reloading of multi-worksheet `.xlsx` binary buffers.
   - Verification of all 5 mandatory worksheets:
     `Attendance Details`, `Daily Summary`, `Weekly Summary`, `Member Summary`, `Export Information`.

---

## 3. Running the Automated Tests
From the project root:
```bash
# Run all automated tests
npm test

# Run tests in watch mode
npm --workspace=apps/api run test -- --watch
```

---

## 4. Production Build Verification
Verify typechecking and bundle compilation:
```bash
# Full monorepo typecheck
npm run typecheck

# Full production build
npm run build
```
