# Role-Based Access Control (RBAC) & Authorization Architecture

## 1. Overview
EMS Logger implements a configurable, real-time Role-Based Access Control (RBAC) engine. Authorization is enforced strictly on the backend via Express middleware (`requirePermission`, `requireRole`, `requireApproved`). Client-side UI visibility is for navigation convenience and is never trusted as security.

---

## 2. Default System Roles
1. **Super Admin (`role_super_admin`)**:
   - System owner with complete authority.
   - Automatically inherits all current and future permissions.
   - Protected: Cannot be deactivated or removed if it is the last active Super Admin.
2. **Admin (`role_admin`)**:
   - Operational command staff with authority to approve/reject onboarding requests, manage member roles, trigger suspensions, review corrections, and export reports.
3. **EMS Supervisor (`role_ems_supervisor`)**:
   - Shift field commander with departmental duty visibility, roster inspection, correction approval, and export capabilities.
4. **EMS Member (`role_ems_member`)**:
   - Field medical personnel. Authorized to clock in, clock out, view personal duty records, view live active board, and submit correction requests.
5. **Pending Member (`role_pending_member`)**:
   - Newly registered Discord candidate awaiting departmental vetting. Granted zero operational permissions.

---

## 3. Granular System Permissions
Permissions are scoped by resource and action:
| Resource | Permission Key | Label | Scope |
|---|---|---|---|
| Dashboard | `dashboard.view` | View Dashboard | View duty board & summary |
| Attendance | `attendance.clock_in` | Clock In | Begin active shift |
| Attendance | `attendance.clock_out` | Clock Out | Conclude active shift |
| Attendance | `attendance.view_own` | View Own Attendance | Access own history |
| Attendance | `attendance.view_department` | View Dept Attendance | Access active duty board |
| Attendance | `attendance.view_all` | View All Attendance | Search all member records |
| Attendance | `attendance.correct` | Request Correction | Submit interval adjustment |
| Attendance | `attendance.approve_correction` | Approve Corrections | Review and accept adjustments |
| Attendance | `attendance.export` | Export Attendance | Generate Excel workbooks |
| Members | `members.view` | View Members | View personnel roster |
| Members | `members.create` | Create Members | Manual provisioning |
| Members | `members.edit` | Edit Members | Update profile details |
| Members | `members.suspend` | Suspend Members | Revoke duty access |
| Members | `members.reactivate` | Reactivate Members | Restore access |
| Members | `members.assign_ems_id` | Assign EMS ID | Manual ID override |
| Members | `members.approve` | Approve Accounts | Approve onboarding requests |
| Members | `members.reject` | Reject Accounts | Reject onboarding requests |
| Members | `members.assign_roles` | Assign Member Roles | Update assigned role IDs |
| Roles | `roles.view` | View Roles | Inspect role definitions |
| Roles | `roles.create` | Create Roles | Create custom department roles |
| Roles | `roles.edit` | Edit Roles | Modify role permission matrices |
| Roles | `roles.assign` | Assign Roles | Role assignment capabilities |
| Roles | `permissions.manage`| Manage Permissions | Edit capability matrices |
| Reports | `reports.view` | View Reports | Access daily/weekly summaries |
| Reports | `reports.export` | Export Reports | Generate full Excel exports |
| Audit Logs | `audit_logs.view` | View Audit Logs | Access immutable audit trail |
| Settings | `settings.view` | View Settings | Inspect department parameters |
| Settings | `settings.edit` | Edit Settings | Modify timezone & sequence format |

---

## 4. Privilege Escalation Protections
- **Self-Escalation Guard**: A user cannot modify their own assigned roles via the API (`actor.uid === target.uid`).
- **Last Super Admin Invariant**: The system verifies in Firestore that at least one active Super Admin exists before allowing removal of the role from any account.
- **Dynamic Permission Resolution**: Permissions are evaluated in real time on every authenticated API request from Firestore documents rather than relying on stale custom claims or client tokens.
