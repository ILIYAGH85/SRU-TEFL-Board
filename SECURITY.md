# Security and privacy

## Trust boundaries

Public browsing has no login requirement. The private Blob store is reachable by the server only. Signing in sends credentials over HTTPS to the same-origin API. Sessions use jose HS256 with an eight-hour expiry, explicit audience, algorithm allowlist and a Secure, HttpOnly, SameSite Strict __Host- cookie. Logout expires the cookie. Each request re-reads the current account, role, membership and session epoch. Permission changes invalidate old account sessions. The existing admin account remains the recovery superadmin. Old HMAC cookies require a fresh login. Use a separate random SESSION_SECRET. The compatibility fallback uses the long existing admin secret if no signing secret is configured. No credential rotation was performed.

Student passwords use bcryptjs with cost 12 and a 72-byte limit. Student accounts use unique lowercase usernames and require no email or SMS. Guest and admin names are reserved. Registration is opt-in. There is no password reset, passkey, email verification, MFA or managed abuse protection. The in-process login throttle is best effort and per instance. It cannot enforce a global rate. Review trusted ingress IP handling and configure an institution-approved shared limiter before exposing open registration. Keep registration closed otherwise. Root recovery requires the project owner to manage Vercel secrets under separate authorization.

## Access matrix

| Role | Public read | Profile | Shared changes | Privileged controls |
|---|---|---|---|---|
| Guest | Yes | Device | None | None |
| Student | Yes | Own only | None | Explicit Morg membership |
| Course administrator | Yes | Own only | Assigned course records and review | No role administration |
| Administrator | Yes | Own only | Academic records, semesters and reviews | No system roles or trusted-source creation |
| Superadmin | Yes | Own only | All academic scopes | Membership, source registry and permissions |

Morg audience checks run before normal course permissions. Only authorized accounts receive its records and related revisions. The recovery owner is a member. The public feed projects as a guest even for a signed-in request. Never treat a hidden navigation link as authorization. Local profile data does not authenticate users. Unauthenticated writes are rejected. Only superadmins can see user-management projections. Personal object keys come from the verified account, never from submitted usernames. A project owner with infrastructure credentials could read the store. The application does not provide end-to-end encryption.

## Defensive controls

The API checks Origin, a required custom header, JSON content type, request size and allowed actions. The Telegram path requires a separate verified secret. The domain schema checks record fields, time and dates, course references, scope, links, publication conditions and version. The UI escapes stored content and uses no user-supplied HTML, script or CSS. Restrictive headers limit scripts, framing and referrers. Public external links can still track visits. Only explicit PDF preview creates a frame. Imported contents never become permission instructions.

The service worker caches a fixed allowlist of public files. API responses are private and no-store except the optional explicitly public calendar. Only a guest board snapshot is saved for offline reload. Profile data and saved PDFs are partitioned by browser account key, not encrypted at rest. Shared browsers and OS users can access local storage outside the UI. Use separate OS/browser profiles for private work. Sign out, remove saved files and clear site data after exporting when leaving a shared device. Personal reset clears the current profile, not every downloaded PDF. Guest data imports are explicit. Never upload backups to public channels.

## Recovery and retention

Preserve previous deployment IDs and restricted backups of v1, v2 and each personal object. Test a copy in staging. The administrative JSON export is not a complete database backup. It omits authentication secrets, student profiles and parts of intake state. Coursework changes are reversible within history. Role changes have a separate audit list. Failed imports are not persisted. Application error responses omit stack traces. The server has no automatic deletion or retention job. Institute an approved retention schedule before storing sensitive evidence. Monitor store size and growth. Database restores, key rotation and deletion require explicit owner authorization.
