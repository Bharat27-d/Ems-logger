# Security Architecture & Hardening Standards

## 1. Zero Trust Client Model
- **No Direct Database Writes**: `firestore.rules` enforces `allow write: if false;` on all collections. All database mutations must flow through the trusted Express backend with Firebase Admin SDK.
- **Authoritative Server Timestamps**: Client-supplied timestamps or durations are strictly rejected. Start and end times are recorded by the backend using server UTC clocks.
- **Authoritative Permission Checks**: Hiding a button on the frontend is NOT an authorization mechanism. Every endpoint checks permissions dynamically on the server.

---

## 2. Authentication & Session Security
- **OAuth CSRF State Protection**: Discord OAuth authorization code flows require a cryptographically random, `httpOnly`, `SameSite: lax` state cookie to prevent cross-site request forgery.
- **Short-Lived ID Tokens**: The React frontend authenticates to Firebase via custom tokens and uses short-lived (1-hour) Firebase ID tokens.
- **Revocation on Suspension**: When an administrator suspends an account, `firebaseAuth.revokeRefreshTokens(uid)` is called immediately, terminating open sessions.

---

## 3. Data Integrity & Concurrency Protections
- **Single Active Session Invariant**: Ensured via Firestore transactions on `memberAttendanceState/{uid}` so concurrent requests cannot spawn multiple active duty sessions.
- **Idempotent Approvals**: Account approval checks if the request is already approved, preventing duplicate EMS ID generation on retry.
- **Audit Logging**: All sensitive mutations (approvals, suspensions, clock actions, role changes, settings changes) produce append-only audit entries.

---

## 4. Injection Protections
- **Excel Formula Injection (CWE-1236)**: All user-controlled text cells exported to `.xlsx` are sanitized by escaping leading `=`, `+`, `-`, or `@` characters.
- **HTTP Security Headers**: `helmet()` is enabled on Express, applying standard security headers including HSTS, X-Content-Type-Options, and frameguard.
- **Rate Limiting**: `express-rate-limit` prevents brute force and abuse on all endpoints.
