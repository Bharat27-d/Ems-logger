# Discord OAuth2 & Firebase Authentication Integration

## 1. Authentication Architecture
EMS Logger uses Discord OAuth2 as the external identity provider and Firebase Authentication for authenticated application sessions.

```mermaid
sequenceDiagram
    actor Member
    participant Client as React Client (apps/web)
    participant API as Express API (apps/api)
    participant Discord as Discord OAuth2 API
    participant FB as Firebase Authentication
    participant FS as Cloud Firestore

    Member->>Client: Clicks "Continue with Discord"
    Client->>API: GET /api/v1/auth/discord
    API->>API: Generate random cryptographic state
    API->>Client: Sets httpOnly "oauth_state" cookie & redirects
    Client->>Discord: Authorize redirect (/oauth2/authorize)
    Member->>Discord: Consents to "identify" scope
    Discord->>API: GET /api/v1/auth/discord/callback?code=...&state=...
    API->>API: Validate state matches cookie
    API->>Discord: POST /api/oauth2/token (exchange code)
    Discord-->>API: Access Token
    API->>Discord: GET /api/users/@me
    Discord-->>API: User profile (id, username, global_name, avatar)
    API->>FS: Query users by discordUserId
    alt New User
        API->>FS: Create user (status: pending)
        API->>FS: Create accountRequest (status: pending)
        API->>Client: Redirect to /pending-approval
    else Approved User
        API->>FB: createCustomToken(uid, { accountStatus, emsId })
        FB-->>API: Custom Token JWT
        API->>Client: Redirect to /auth/callback?customToken=...
        Client->>FB: signInWithCustomToken(customToken)
        FB-->>Client: Firebase ID Token & Session
        Client->>API: GET /api/v1/auth/me (Bearer ID Token)
        API-->>Client: Member Profile & Active Permissions
        Client->>Client: Navigate to /dashboard
    else Suspended or Rejected
        API->>Client: Redirect to /suspended or /rejected
    end
```

---

## 2. Discord Developer Portal Setup
1. Visit the [Discord Developer Portal](https://discord.com/developers/applications).
2. Create a new Application named `EMS Logger`.
3. Navigate to **OAuth2** -> **General**.
4. Add Redirect URIs:
   - Development: `http://localhost:5000/api/v1/auth/discord/callback`
   - Production Cloud Run: `https://api.yourdomain.com/api/v1/auth/discord/callback`
5. Copy **Client ID** and **Client Secret** into your `.env` file (`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`).

---

## 3. Account States & Access Restrictions
| Account State | Access Policy |
|---|---|
| `pending` | Restricted to `/pending-approval`. Cannot clock in, view roster, or access records. |
| `approved` | Granted operational clearance. Issues Firebase custom tokens and resolves role permissions. |
| `rejected` | Denied access. Tokens revoked. Redirected to `/rejected`. |
| `suspended` | Denied access. Tokens immediately revoked via `firebaseAuth.revokeRefreshTokens(uid)`. Redirected to `/suspended`. |

---

## 4. Security Rules & CSRF Protections
- **State Verification**: A cryptographically random state parameter (`crypto.randomBytes(24).toString('hex')`) is stored in an `httpOnly`, `SameSite: lax` cookie and checked on callback.
- **Client Isolation**: Discord `client_secret` and access tokens are strictly server-side and never exposed to the browser.
- **Real-Time Token Invalidation**: When an administrator suspends a user, the backend calls `firebaseAuth.revokeRefreshTokens(uid)` and rejects subsequent API calls immediately.
