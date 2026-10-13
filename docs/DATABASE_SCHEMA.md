# Cloud Firestore Database Schema

## Overview
EMS Logger utilizes Google Cloud Firestore in native mode. All sensitive mutations are performed strictly through the trusted Node.js/Express backend using the Firebase Admin SDK. Direct client mutations are rejected by `firestore.rules`.

---

## 1. Collections & Document Specifications

### `users/{uid}`
Represents authenticated application users mapped 1-to-1 to Discord identities.
| Field | Type | Description |
|---|---|---|
| `uid` | string | Firebase Authentication UID (deterministic or generated) |
| `discordUserId` | string | Immutable Discord Snowflake ID |
| `discordUsername` | string | Discord handle (e.g., `medic_john`) |
| `discordDisplayName` | string | Discord Guild/Global display name |
| `discordAvatarUrl` | string? | Full CDN URL to Discord avatar |
| `displayName` | string | Official EMS department member name |
| `emsId` | string? | Assigned department identifier (e.g., `EMS-0042`) |
| `roleIds` | array<string> | Active role IDs (references `roles/{roleId}`) |
| `accountStatus` | string | `pending` \| `approved` \| `rejected` \| `suspended` |
| `createdAt` | Timestamp | Account creation timestamp |
| `updatedAt` | Timestamp | Last profile update timestamp |
| `approvedAt` | Timestamp? | Timestamp when approved by admin |
| `approvedBy` | string? | Admin UID who approved access |
| `lastLoginAt` | Timestamp | Last authentication timestamp |
| `suspendedAt` | Timestamp? | Timestamp of suspension |
| `suspendedBy` | string? | Admin UID who applied suspension |
| `rejectionReason`| string? | Reason provided if rejected |

### `accountRequests/{requestId}`
Manages initial Discord account onboarding before EMS department vetting.
| Field | Type | Description |
|---|---|---|
| `id` | string | Unique request ID (often equal to `discordUserId` to enforce uniqueness) |
| `discordUserId` | string | Discord Snowflake identity |
| `uid` | string? | Firebase UID (if provisional account created) |
| `requestedDisplayName` | string | Member's requested in-game / department name |
| `discordUsername` | string | Discord handle snapshot |
| `discordAvatarUrl` | string? | Avatar snapshot |
| `reason` | string? | Reason for joining or notes |
| `status` | string | `pending` \| `approved` \| `rejected` |
| `requestedAt` | Timestamp | Request submission timestamp |
| `reviewedAt` | Timestamp? | Admin review timestamp |
| `reviewedBy` | string? | Admin UID |
| `reviewerName` | string? | Admin display name snapshot |
| `reviewNotes` | string? | Approval/rejection notes |

### `attendanceSessions/{sessionId}`
Authoritative duty sessions. Each document represents a single continuous period of duty.
| Field | Type | Description |
|---|---|---|
| `id` | string | Unique session document ID |
| `memberUid` | string | Reference to `users/{uid}` |
| `discordUserId` | string | Discord Snowflake snapshot |
| `emsIdSnapshot` | string? | EMS ID at time of duty (e.g., `EMS-0012`) |
| `displayNameSnapshot` | string | Member name at time of duty |
| `clockInAt` | Timestamp | Server-authoritative start timestamp (UTC) |
| `clockOutAt` | Timestamp? | Server-authoritative end timestamp (UTC, null if in-progress) |
| `durationSeconds` | number? | Server-computed duration in seconds (null if in-progress) |
| `status` | string | `in_progress` \| `completed` \| `flagged` |
| `createdAt` | Timestamp | Document creation timestamp |
| `updatedAt` | Timestamp | Last update timestamp |
| `correctedAt` | Timestamp? | Timestamp of approved correction |
| `correctedBy` | string? | Admin UID who approved correction |
| `correctionReason` | string? | Reason for manual correction |
| `isOverdue` | boolean? | Flagged if active duration exceeds department warning threshold |

### `roles/{roleId}`
Dynamic and system role definitions.
| Field | Type | Description |
|---|---|---|
| `id` | string | Unique role ID (e.g. `role_super_admin`, `role_custom_1`) |
| `name` | string | Role name (e.g. "Field Medic") |
| `description` | string | Purpose of role |
| `permissionIds` | array<string> | Assigned permission IDs (references `permissions/{permissionId}`) |
| `isSystemRole` | boolean | True if immutable default role |
| `isActive` | boolean | Role active status |
| `createdAt` | Timestamp | Role creation timestamp |
| `updatedAt` | Timestamp | Last update timestamp |

### `permissions/{permissionId}`
Granular system permissions.
| Field | Type | Description |
|---|---|---|
| `id` | string | Unique permission ID |
| `key` | string | Unique dot-notation key (e.g. `attendance.clock_in`) |
| `name` | string | Human readable label |
| `description` | string | Capability explanation |
| `resource` | string | Resource namespace (`dashboard`, `attendance`, `members`, etc.) |
| `action` | string | Action verb (`view`, `clock_in`, `edit`, `export`, etc.) |
| `isSystemPermission` | boolean | Always true for system capabilities |

### `correctionRequests/{requestId}`
Audit trail of member-initiated or administrative duty correction requests.
| Field | Type | Description |
|---|---|---|
| `id` | string | Unique correction request ID |
| `sessionId` | string | Target `attendanceSessions` document ID |
| `memberUid` | string | Target session member UID |
| `requestedBy` | string | UID of user requesting change |
| `requestedByName` | string | Display name snapshot |
| `originalClockInAt` | Timestamp | Session clock-in before modification |
| `originalClockOutAt` | Timestamp? | Session clock-out before modification |
| `requestedClockInAt` | Timestamp | Proposed new start time |
| `requestedClockOutAt` | Timestamp | Proposed new end time |
| `reason` | string | Justification for correction |
| `status` | string | `pending` \| `approved` \| `rejected` |
| `reviewedBy` | string? | Admin reviewer UID |
| `reviewedByName` | string? | Admin reviewer name snapshot |
| `reviewedAt` | Timestamp? | Review timestamp |
| `reviewNotes` | string? | Decision notes |
| `createdAt` | Timestamp | Request creation timestamp |

### `auditLogs/{logId}`
Append-only tamper-evident operational ledger.
| Field | Type | Description |
|---|---|---|
| `id` | string | Unique auto-generated log ID |
| `actorUid` | string | UID of user performing action |
| `actorDisplayName` | string | Actor name snapshot |
| `action` | string | Action name (e.g. `clock_in`, `approve_member`, `assign_role`) |
| `targetType` | string | `user` \| `session` \| `role` \| `setting` \| `correction` \| `account_request` \| `export` |
| `targetId` | string | ID of affected resource |
| `timestamp` | Timestamp | Authoritative UTC timestamp |
| `reason` | string? | Optional user/admin provided reason |
| `metadata` | map | Contextual before/after diffs and parameters |

### `systemSettings/{settingsId}`
Department-wide configuration (primary document: `systemSettings/global`).
| Field | Type | Description |
|---|---|---|
| `departmentName` | string | Department display name |
| `reportingTimezone` | string | IANA timezone (default `Asia/Kolkata`) |
| `reportingWeekStartDay` | number | 0-6 (1 = Monday) |
| `emsIdPrefix` | string | Prefix string (default `EMS`) |
| `emsIdPadding` | number | Digits count (default `4`, e.g. `0001`) |
| `allowSelfCorrectionRequests` | boolean | Whether members can request corrections |
| `maxSessionHoursWarning` | number | Threshold in hours before session is flagged |
| `exportDefaultPeriod` | string | Default date range in export UI |
| `updatedAt` | Timestamp | Last modification timestamp |
| `updatedBy` | string | Admin UID |

### `systemCounters/ems_counter`
Atomic sequence counter for concurrency-safe EMS ID assignment.
| Field | Type | Description |
|---|---|---|
| `currentSequence` | number | Integer tracking latest allocated sequence number |
| `updatedAt` | Timestamp | Timestamp of last counter increment |
