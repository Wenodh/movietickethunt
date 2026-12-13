# 🔐 Security and privacy

Last reviewed: 2026-12-10

## Security posture today

MovieTickHunt is currently a small public catalogue application. It does not yet have accounts, server-side user profiles, remote alert subscriptions or booking-provider polling.

| Area | Current behavior | Security implication |
| --- | --- | --- |
| TMDB token | Server-side environment variable | Never expose in client bundles or logs |
| API routes | Public read-only catalogue/search endpoints | Validate input and plan abuse controls |
| Browser preferences | Server-managed MovieTickHunt guest session for cloud alerts, plus localStorage fallback and JSON backup | Device/browser scoped until account linking; cookie is HttpOnly and session token is hashed in the database |
| Notifications | Browser permission and local test | Not a trusted server notification channel |
| Booking Tracker fixtures | Fictional client-side demo data | Must never be treated as inventory or booking evidence |
| Shared cache | Public catalogue metadata | Do not place private/user-specific data in it |

## Secrets management

- Keep real values in local `.env.local` and server-side deployment environment settings.
- Never commit `.env.local`, API tokens, cookies, passwords, private keys or service-role keys.
- Never prefix secrets with `NEXT_PUBLIC_`.
- Do not pass provider credentials as React props or API response fields.
- Keep `import "server-only"` in provider modules that read secrets.
- Redact authorization headers and tokens from logs, error reports and screenshots.
- Rotate a credential immediately if it is exposed.

## Public API route controls

The catalogue endpoints are publicly callable. Current input validation bounds the search query and page number, and upstream TMDB responses are cached. This is not equivalent to application-level abuse protection.

Before significant public traffic:
- Add an appropriate per-IP or abuse-aware rate limit that does not rely solely on the upstream provider's 429 response.
- Consider request concurrency limits and response-size bounds.
- Ensure cache keys cannot be manipulated to bypass normalization or create unbounded unique requests.
- Avoid logging raw user search terms if they may contain personal information.
- Return generic public errors; keep detailed provider diagnostics in redacted server logs.

Do not add a paid rate-limiting product. If a legitimate free/self-hosted control is not available, document the limitation and keep traffic exposure appropriate.

## Cache isolation

- Current cached catalogue data is public and identical for all users.
- Never cache private alert preferences, authentication responses, personal identifiers or user-specific booking subscriptions under a shared public cache key.
- If future data varies by user, tenant, region or permission, enforce authorization before returning it and include every data-affecting dimension in the cache design.
- Do not use raw bearer tokens or cookies as cache keys.
- Revalidate data according to its freshness requirements; stale data must not be presented as live booking status.

## Browser storage and privacy

- localStorage is accessible to JavaScript running on the same origin. Do not store passwords, API credentials, payment data, identity documents or sensitive personal information there.
- Treat browser-stored alert preferences as user-controlled and potentially editable.
- Do not assume localStorage is backed up, synchronized or available across devices.
- Request browser notification permission only in response to a clear user action.
- Provide a way to remove locally stored preferences.

## External data and rendering

- Treat TMDB and future provider payloads as untrusted external data.
- Render text through React's normal escaping; do not use `dangerouslySetInnerHTML` for provider descriptions.
- Validate external URLs before rendering links and use safe link attributes for new tabs.
- Keep the Next.js image remote-host allowlist narrow.
- Do not allow user input to choose arbitrary server-side fetch destinations.

## Booking Tracker demo-data isolation

- Demo fixtures are fictional and reside in the Booking Tracker client component.
- They must not be imported by server API routes, provider adapters, Supabase seed scripts, booking state transitions or notification jobs.
- Demo UI labels must clearly communicate that the cinema, movie, session and availability data are not real.
- Never use demo fixtures as a fallback when a live provider is unavailable or returns an error.
- A demo session selection may prefill a local alert form; it does not create a live monitor or authorize a notification.
- Keep the provider registry empty until written provider permission has been reviewed and recorded.

## Release security checklist

- [ ] TMDB commercial/non-commercial eligibility confirmed for the intended release.
- [ ] Production secrets configured server-side only.
- [ ] No secrets or local environment files in Git history.
- [ ] Public route validation and abuse controls reviewed.
- [ ] Cache contents and audience are classified.
- [ ] Error messages and logs do not leak credentials.
- [ ] Dependencies and Next.js version are reviewed for security updates.
- [ ] Production build and CI checks pass.
- [ ] Privacy notice accurately describes local storage and notifications.
- [ ] Any new provider's authorization and data-retention rules are documented.

## Known gaps (do not assume these are already implemented)

- No application-level IP rate limiter is currently present in the catalogue routes.
- Cloud alert API uses a server-managed guest session and server-only service-role access; production cloud writes remain gated on migration 0008 and server-side SUPABASE_SERVICE_ROLE_KEY configuration.
- No dedicated CSP policy or security-header suite has been verified.
- No server-side push subscription store or notification sender exists.
- Demo UI is not a substitute for end-to-end browser tests; add coverage when a free test approach is selected.

Reassess this list whenever the app adds accounts, persistence, provider polling, user-generated content or remote notifications.

## Booking Tracker safeguards

The provider registry is empty by default. Booking routes validate required query fields, return generic errors and use Cache-Control: no-store. Provider inventory and mapping tables have RLS enabled without client policies. Provider codes are untrusted external identifiers. QUICKBOOK feed presence is not cinema-level proof; require fresh showtime verification. Failed or stale checks must never become NOT_DETECTED. Deterministic unique event keys prevent duplicate booking events. No scheduled polling, push sender, SMS, Telegram or email delivery is enabled. The manual legacy probe remains a local one-shot diagnostic only.


## Guest cloud watchlist safeguards

MovieTickethunt guest sessions are independent of Supabase Auth. The browser receives only a random Secure/HttpOnly/SameSite cookie; the database stores a SHA-256 token hash. Guest-session and guest-alert tables have RLS enabled with no client policies or anon/authenticated table grants. Server routes validate the cookie and use SUPABASE_SERVICE_ROLE_KEY, which must never be exposed to client code or prefixed with NEXT_PUBLIC_.

- Do not enable Supabase anonymous sign-ins for MovieTickethunt in the shared Wenodh-Academy project. Its Auth user trigger writes to the Academy user_profiles table.
- Guest sessions expire after 30 days and are browser/device scoped. Clearing cookies loses access; retain local JSON export/restore.
- Session creation is limited to 10 new sessions per IP hash per hour. The hash is keyed with the server-only service-role secret; raw IP addresses are not stored.
- Every read/update/delete must filter by the validated guest session ID. Never trust a session ID supplied by the browser.
- Cloud preference writes are not booking checks. Do not send alerts until the provider observation is fresh and verified.
