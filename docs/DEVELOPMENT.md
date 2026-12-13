# 🛠️ Development guide

## Requirements

- Node.js 22 or newer.
- npm.
- A TMDB API Read Access Token for catalogue requests.

Use the Node.js version declared by the repository/tooling when it is added. Keep the lockfile committed and use `npm ci` in CI for reproducible installs.

## Setup

```bash
git clone https://github.com/Wenodh/movietickethunt.git
cd movietickethunt
npm ci
cp .env.example .env.local
```

Set `TMDB_ACCESS_TOKEN` in `.env.local`. The current catalogue does not require the v3 API key for its Bearer-authenticated requests. Never commit `.env.local`.

```bash
npm run dev
```

## Quality gates

Run before pushing:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

The pull-request CI should run the same checks. A green lint job alone does not prove that typecheck or production build succeeds.

## Code organization

| Path | Responsibility |
| --- | --- |
| `app/api/movies/route.ts` | Validate and serve catalogue requests |
| `app/api/movies/search/route.ts` | Validate and serve search requests |
| `app/api/cinemas/route.ts` | Read-only, paginated Supabase cinema directory API |
| `components/cinema-directory.tsx` | City selection, cinema search, verification filter and map links |
| `app/cinemas/page.tsx` | Cinema directory page composition and metadata |
| `app/movies/page.tsx` | Server-rendered page composition and metadata |
| `components/movie-browser.tsx` | Client-side search, filters, pagination and UI states |
| `components/movie-card.tsx` | Movie presentation |
| `lib/movies/tmdb.ts` | Server-only TMDB integration and normalization |
| `lib/movies/client-cache.ts` | Browser response cache and in-flight deduplication |
| `components/booking-tracker.tsx` | Interactive Booking Tracker demo filters, fixtures and session selection |
| `lib/providers/` | Server-only booking-provider contracts and empty-by-default registry |
| `app/api/booking-tracker/` | Validated live-provider route contracts and status |
| `types/index.ts` | Shared domain types |
| `docs/` | Architecture, development, security and provider decisions |

## Implementation conventions

- Keep external-provider logic out of UI components.
- Validate and normalize untrusted input at the API boundary.
- Use explicit domain types; avoid spreading raw provider payloads through the app.
- Keep credentials in server-only modules and never serialize them to client props.
- Prefer native platform APIs and existing dependencies over adding packages.
- Keep cache keys deterministic and cache only data safe for the cache's full audience.
- Do not cache failures as successful empty data.
- Use request sequence/cancellation guards for rapidly changing search input.
- Keep loading, empty, error and success states distinct.
- Do not disable lint rules to bypass React/TypeScript warnings without documenting a justified exception.
- Avoid premature abstractions, global state libraries and extra infrastructure for the current app size.

## Search behavior contract

- Debounce: 400 ms after typing stops.
- Minimum query length: 2 characters.
- Maximum API query length: 80 characters.
- Search client cache TTL: 2 minutes.
- Catalogue page cache TTL: 3 minutes.
- Duplicate concurrent requests for the same URL share a Promise.
- Stale UI responses are ignored; already-started network requests are not necessarily aborted.
- Pagination appends unique movie IDs only.

Update this document whenever these values or behavior change in code.

## Adding a new API route

1. Define the exact request/response contract.
2. Validate query/path/body input at the boundary.
3. Apply bounded pagination and query lengths.
4. Use a server-only provider adapter.
5. Set cache headers only when the response is public and safe to share.
6. Map upstream errors to stable HTTP statuses.
7. Add tests for valid, invalid, boundary, timeout and provider-error cases.
8. Document provider permissions, rate limits and data freshness.

## Testing expectations

Prioritize tests for:
- Query normalization and validation.
- Pagination boundaries.
- Provider payload normalization, missing fields and null poster paths.
- Cache hit, expiry, eviction and concurrent request deduplication.
- Failed request cleanup so a later retry can succeed.
- Search debounce and stale-response behavior.
- Duplicate removal across pagination pages.
- Accessible names, keyboard interaction and loading/error announcements.
- Booking-state transitions, stale/unknown observations and deterministic event keys.
- Demo filters, empty states and selected-session behavior when UI tests are introduced.

The repository currently uses Node's built-in test runner through `npm test`; do not add a paid test service or unnecessary dependency.

## Manual BookMyShow compatibility probe

For local research only, the repository includes a one-request diagnostic for endpoint conventions documented in an old community reverse-engineering repository:

```bash
npm run bookmyshow:check -- regions
npm run bookmyshow:check -- cinemas --region-code=HYD --region-name=Hyderabad
npm run bookmyshow:check -- open-movies --region-code=HYD --region-name=Hyderabad
npm run bookmyshow:check -- showtimes --region-code=HYD --region-name=Hyderabad --venue-code=VENUE --event-code=EVENT --date=YYYY-MM-DD
```

The script is deliberately outside the Next.js runtime. It uses a fixed host, one request, an eight-second timeout, no retry loop and no persistence. It is not a supported provider adapter. Do not call it from a route, scheduled job or alert worker. A successful response is not authorization; production integration remains blocked pending written BookMyShow approval for the exact data and use case. See [Provider research](PROVIDER_RESEARCH.md).

## Booking Tracker demo rules

- Demo fixtures live in `components/booking-tracker.tsx` and are explicitly fictional.
- Do not move fixtures into provider adapters, API responses, Supabase seeds or alert-event generation.
- Keep demo mode visually labelled; include a clear "not live" warning.
- A sample session can prefill the local alert form, but the alert remains a saved preference, not an active monitor.
- Never silently fall back from a failed live provider request to demo records.
- Keep the provider registry empty until written permission covers the intended data and use case.
- See [Booking Tracker documentation](BOOKING_TRACKER.md).

## Pull request checklist

- [ ] Scope is small and focused.
- [ ] No secrets, personal tokens or local environment files are committed.
- [ ] No paid service, paid dependency or hidden billing path is introduced.
- [ ] External API use is authorized and terms are reviewed.
- [ ] Loading, empty, error and retry states are handled.
- [ ] Cache scope, key, TTL and failure behavior are documented.
- [ ] Accessibility and mobile layout are considered.
- [ ] Demo fixtures are clearly labelled and cannot be mistaken for live data.
- [ ] `npm test` passes.
- [ ] `npm run lint` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] Relevant docs and `.env.example` are updated.

## Booking Tracker live integration

The provider registry in `lib/providers/index.ts` is intentionally empty. All five data routes return 503 until an approved adapter is added. Do not implement historical undocumented endpoints in application runtime. Apply Supabase migrations in order, including `0002_theatre_directory_metadata.sql` and `0003_booking_tracker.sql`. Run `npm test` for state-machine, date, normalization and event-key tests.


## Cloud watchlist setup

The cloud watchlist uses MovieTickHunt-owned guest sessions; it does not create Supabase Auth users or require an account form. Before enabling it:

1. Configure SUPABASE_SERVICE_ROLE_KEY in Vercel for production, preview and development as a server-only environment variable. Never prefix it with NEXT_PUBLIC_ or expose it to browser code.
2. Keep NEXT_PUBLIC_SUPABASE_URL and the publishable key configured for public cinema-directory reads.
3. Apply migrations in order through 0008_cloud_watchlist_subscriptions.sql after PR merge.
4. Test two independent browser profiles: each should see only its own alerts. Verify session creation, create, duplicate create, pause/resume, delete, expiry handling, reload and backup/restore.

Do not enable Supabase anonymous sign-ins in the shared Wenodh-Academy project; the Academy Auth trigger writes to Academy's user_profiles table. Guest sessions expire after 30 days and are device/browser scoped. Clearing cookies loses access, so keep JSON backup/restore available. Guest sessions do not activate provider polling or real booking notifications.
