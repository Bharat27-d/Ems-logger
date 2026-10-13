# Operational Troubleshooting Guide

## Common Issues & Resolutions

### 1. "Discord OAuth state mismatch" or "invalid_oauth_state"
- **Cause**: Cookies were cleared during authorization, or the callback was initiated with an expired state parameter (>10 minutes).
- **Fix**: Return to `/login` and initiate authentication again. Ensure cookies are enabled in the browser.

### 2. "Discord OAuth credentials not configured on the server"
- **Cause**: `DISCORD_CLIENT_ID` or `DISCORD_CLIENT_SECRET` is missing in `apps/api/.env` or root `.env`.
- **Fix**: Acquire credentials from [Discord Developer Portal](https://discord.com/developers/applications) and configure in `.env`.

### 3. "No active duty session found to clock out from"
- **Cause**: The member already clocked out or has not initiated a duty shift.
- **Fix**: Refresh the dashboard to sync the active session state.

### 4. "You already have an active duty session in progress"
- **Cause**: Attempting to clock in when a shift is already open.
- **Fix**: The system invariant allows at most one active shift per member. Clock out from the current shift first.

### 5. "Firebase token verified but user document missing"
- **Cause**: A Firebase account exists but the corresponding `users/{uid}` Firestore document was deleted.
- **Fix**: The user should re-authenticate through Discord to re-provision their profile and submit an onboarding request.

### 6. Excel download opens with warning or formula error
- **Cause**: Cells starting with formulas or non-numeric duration formats.
- **Fix**: EMS Logger sanitizes all user text cells with leading single quotes (`'`) and outputs duration columns as clean floating-point numbers.
