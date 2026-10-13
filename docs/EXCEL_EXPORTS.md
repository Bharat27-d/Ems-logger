# Excel Export System Specification

## 1. Overview
The Excel export engine (`apps/api/src/modules/reports/excelService.ts`) uses **ExcelJS** on the backend to generate genuine, office-ready `.xlsx` workbooks. The browser receives a native `.xlsx` binary stream rather than CSV renamed to `.xlsx`.

---

## 2. 5 Mandatory Worksheets Specification

### Worksheet 1: Attendance Details
Presents every individual duty session once:
- **Columns**: Session ID, Member Name, EMS ID, Discord User ID (Super Admin only), Clock-in Date, Clock-in Time, Clock-out Date, Clock-out Time, Duration (Hours), Duration (Minutes), Status, Corrected?, Correction Reason.
- **Open Session Handling**: Shows blank clock-out date/time and duration, with status `In Progress`.

### Worksheet 2: Daily Summary
Computes calendar-day allocations with midnight splitting:
- **Columns**: Date (YYYY-MM-DD), Member Name, EMS ID, Allocated Duty Minutes, Allocated Duty Hours, Number of Sessions, Reporting Timezone.
- Correctly splits multi-day sessions across each local calendar day.

### Worksheet 3: Weekly Summary
Computes reporting-week allocations with Monday 00:00:00 splitting:
- **Columns**: Week Start (YYYY-MM-DD), Week End (YYYY-MM-DD), Member Name, EMS ID, Total Duty Minutes, Total Duty Hours, Completed Sessions, Open Sessions.

### Worksheet 4: Member Summary
Aggregates department-wide personnel statistics:
- **Columns**: Member Name, EMS ID, Role, Lifetime Completed Hours, Current Week Hours, Previous Week Hours, Last 7 Days Hours, Last 14 Days Hours, Completed Sessions, Open Sessions.

### Worksheet 5: Export Information
Documents audit metadata and export environment:
- **Parameters**: Department Name, Report Type, Selected Date Range, Reporting Timezone, Reporting Week Definition, Exported By, Export Timestamp, Applied Filters, Application Version.

---

## 3. Formatting & Security Features
1. **Frozen Header Row**: Row 1 is frozen (`ySplit: 1`) across all sheets for easy vertical scrolling.
2. **Auto-Filters**: Native Excel auto-filters enabled on all header columns.
3. **Professional Typography & Fills**: Dark slate header fill (`#1E293B`) with bold white text.
4. **Formula Injection Sanitization (CWE-1236)**: User strings starting with `=`, `+`, `-`, or `@` are safely prefixed with a single quote (`'`).
