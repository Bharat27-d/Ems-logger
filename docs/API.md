# EMS Logger REST API Documentation

## Base URL
`/api/v1`

---

## 1. Authentication (`/auth`)

### `GET /auth/discord`
Initiates the Discord OAuth2 authorization-code flow. Sets a secure `oauth_state` cookie and redirects to Discord.

### `GET /auth/discord/callback`
Validates OAuth state, exchanges the authorization code, provisions/finds the user document, and redirects to the frontend with custom token or pending status.

### `GET /auth/me`
- **Headers**: `Authorization: Bearer <Firebase_ID_Token>`
- **Response**:
```json
{
  "success": true,
  "data": {
    "uid": "discord_123456789",
    "discordUserId": "123456789",
    "discordUsername": "medic_john",
    "displayName": "John Medic",
    "emsId": "EMS-0001",
    "accountStatus": "approved",
    "roleIds": ["role_ems_member"],
    "permissions": ["dashboard.view", "attendance.clock_in", "attendance.clock_out", "attendance.view_own"]
  }
}
```

### `POST /auth/logout`
Clears session cookies and logs out.

---

## 2. Attendance (`/attendance`)

### `POST /attendance/clock-in`
- **Permissions**: `attendance.clock_in`
- **Body**: `{ "notes": "string?" }`
- **Response**: Created `AttendanceSession` object.
- **Errors**: `409 Conflict` if member already has an active session in progress.

### `POST /attendance/clock-out`
- **Permissions**: `attendance.clock_out`
- **Body**: `{ "notes": "string?" }`
- **Response**: Finalized `AttendanceSession` with authoritative `clockOutAt` and `durationSeconds`.

### `GET /attendance/me`
- **Permissions**: `attendance.view_own`
- **Response**: Returns `{ activeSession, recentSessions }`.

### `GET /attendance/me/summary`
- **Permissions**: `attendance.view_own`
- **Response**: Returns calculated member summary (today, current week, previous week, rolling 7d, 14d, lifetime).

### `GET /attendance/records`
- **Query**: `status`, `startDate`, `endDate`, `page`, `limit`, `sortBy`, `sortOrder`
- **Permissions**: `attendance.view_all` or restricts results to caller's own records.

---

## 3. Account Requests (`/account-requests`)

### `GET /account-requests`
- **Permissions**: `members.approve`
- **Query**: `status=pending|approved|rejected|all`

### `POST /account-requests/:id/approve`
- **Permissions**: `members.approve`
- **Body**: `{ "initialRoleIds": ["role_ems_member"], "customEmsId": "EMS-0042?", "reviewNotes": "string?" }`
- **Behavior**: Idempotent. Allocates unique EMS ID and transitions user to `approved`.

### `POST /account-requests/:id/reject`
- **Permissions**: `members.reject`
- **Body**: `{ "reviewNotes": "string" }`

---

## 4. Reports & Exports (`/reports`)

### `GET /reports/summary`
- **Permissions**: `dashboard.view`
- **Response**: Department metrics (total approved, active on duty, pending requests, duty hours, anomalies).

### `GET /reports/daily`
- **Permissions**: `reports.view`
- **Response**: Array of daily duty allocations with midnight splits.

### `GET /reports/weekly`
- **Permissions**: `reports.view`
- **Response**: Array of weekly duty allocations with Monday splits.

### `POST /reports/export`
- **Permissions**: `reports.export` or `attendance.export`
- **Body**: `{ "period": "current_week|previous_week|last_7_days|last_14_days|custom", "memberUid": "string?" }`
- **Response**: Streamed `.xlsx` binary workbook download.

---

## 5. Members (`/members`)

### `GET /members`
- **Permissions**: `members.view`
- **Query**: `search`, `roleId`, `status`, `limit`

### `PATCH /members/:id`
- **Permissions**: `members.edit`
- **Body**: `{ "displayName": "string?", "emsId": "string?", "roleIds": ["string"]? }`

### `POST /members/:id/suspend`
- **Permissions**: `members.suspend`
- **Body**: `{ "reason": "string" }`
- **Behavior**: Sets status to `suspended` and revokes Firebase refresh tokens.

### `POST /members/:id/reactivate`
- **Permissions**: `members.reactivate`

---

## 6. Roles & Settings (`/roles`, `/admin/settings`)

### `GET /roles`
- **Permissions**: `roles.view`

### `POST /roles`
- **Permissions**: `roles.create`
- **Body**: `{ "name": "string", "description": "string", "permissionIds": ["string"] }`

### `PATCH /admin/settings`
- **Permissions**: `settings.edit`
- **Body**: `{ "departmentName": "string?", "reportingTimezone": "string?", "emsIdPrefix": "string?", "emsIdPadding": 4? }`
