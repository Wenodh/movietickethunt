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
npm run lint
npm run typecheck
npm run build
```

The pull-request CI should run the same three checks. A green lint job alone does not prove that typecheck or production build succeeds.

## Code organization

| Path | Responsibility |
| --- | --- |
| `app/api/movies/route.ts` | Validate and serve catalogue requests |
| `app/api/movies/search/route.ts` | Validate and serve search requests |
| `app/movies/page.tsx` | Server-rendered page composition and metadata |
| `components/movie-browser.tsx` | Client-side search, filters, pagination and UI states |
| `components/movie-card.tsx` | Movie presentation |
| `lib/movies/tmdb.ts` | Server-only TMDB integration and normalization |
| `lib/movies/client-cache.ts` | Browser response cache and in-flight deduplication |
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

There is currently no test script in `package.json`; add a test runner only when the tests are introduced and keep the dependency free/open-source.

## Manual BookMyShow compatibility probe

For local research only, the repository includes a one-request diagnostic for endpoint conventions documented in an old community reverse-engineering repository:

```bash
npm run bookmyshow:check -- regions
npm run bookmyshow:check -- cinemas --region-code=REGION_CODE --region-name=REGION_NAME
npm run bookmyshow:check -- open-movies --region-code=REGION_CODE --region-name=REGION_NAME
npm run bookmyshow:check -- showtimes --region-code=REGION_CODE --region-name=REGION_NAME --venue-code=VENUE_CODE --event-code=EVENT_CODE --date=YYYY-MM-DD
```

The script is deliberately outside the Next.js runtime. It uses a fixed host, one request, an eight-second timeout, no retry loop and no persistence. It is not a supported provider adapter. Do not call it from a route, scheduled job or alert worker. A successful response is not authorization; production integration remains blocked pending written BookMyShow approval for the exact data and use case. See [Provider research](PROVIDER_RESEARCH.md).

## Pull request checklist

- [ ] Scope is small and focused.
- [ ] No secrets, personal tokens or local environment files are committed.
- [ ] No paid service, paid dependency or hidden billing path is introduced.
- [ ] External API use is authorized and terms are reviewed.
- [ ] Loading, empty, error and retry states are handled.
- [ ] Cache scope, key, TTL and failure behavior are documented.
- [ ] Accessibility and mobile layout are considered.
- [ ] `npm run lint` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] Relevant docs and `.env.example` are updated.


## Booking Tracker development

The provider registry in lib/providers/index.ts is intentionally empty. All five data routes return 503 until an approved adapter is added. Do not implement historical undocumented endpoints in application runtime. Apply Supabase migrations in order, including 0002_theatre_directory_metadata.sql and 0003_booking_tracker.sql. Run npm test for state-machine, date, normalization and event-key tests.
