# MovieTickHunt architecture

## Current application

- Next.js App Router + TypeScript.
- TMDB API provides India-region movie catalogue sections and title search.
- Browser localStorage stores watch-alert preferences on the device that created them.
- Browser Notification API currently supports permission and local test notifications only.
- No authentication, cross-device sync, booking checks or remote notification delivery is active yet.
- The UI distinguishes saved preferences from monitored alerts and confirmed booking availability.

## Movie catalogue

- Server-side provider client: `lib/movies/tmdb.ts`.
- Catalogue endpoint: `GET /api/movies?section=upcoming|now_playing|popular&page=1`.
- Search endpoint: `GET /api/movies/search?q=...`.
- The server uses `TMDB_ACCESS_TOKEN` as a Bearer token. The token is never sent to the browser.
- Client search waits 400 ms after typing stops and requires at least two characters. In-flight UI results are guarded by a request sequence so older responses cannot overwrite newer search results.
- A small bounded in-memory browser cache reuses successful catalogue pages for 3 minutes and search pages for 2 minutes; identical concurrent requests share one promise. Pagination pages are cached separately and duplicate movie IDs are not appended.
- The server explicitly uses the Next.js Data Cache with time-based revalidation: genres 24 hours, search one hour, popular lists six hours and upcoming/now-playing lists three hours. Concurrent cache misses in a warm server instance are coalesced.
- Transient genre lookup failures are not cached permanently; the next request can retry.
- These in-memory maps are per browser tab/server instance. The Next.js Data Cache and CDN cache provide the cross-request caching layer; no new database or paid cache service is required.
- The UI supports original-language filtering and pagination.
- Poster images are loaded from TMDB's image CDN using Next.js image optimization.

TMDB's `region=IN` parameter filters regional release metadata; it does not guarantee that every result has an India theatrical release date. “Now playing” is TMDB's regional listing, not confirmed showtimes or ticket availability. Never use this catalogue as a booking-status signal.

## Licensing and attribution

TMDB's developer API is free for non-commercial use with attribution. Projects whose primary purpose is revenue generation require a separate commercial license. Verify that the intended deployment and use are eligible before production. Follow TMDB's current attribution requirements and use an approved TMDB logo asset from its official logos page; do not create or recolor a logo.

The interface includes a non-endorsement notice and source links. Add the approved TMDB logo in the product credits/footer before a public release.

## Provider adapter contract

Each approved booking provider implements `BookingProvider` in `lib/providers/types.ts`. Provider code must not be coupled to UI components or database table details.

A provider is not enabled until all of the following are documented:
- Published API documentation or written permission.
- Permission for automated polling, consumer alerts, and any required data storage/redistribution.
- Free access for the intended usage, without metered billing or paid fallbacks.
- Project-owned credentials stored only on the server, if authentication is required.
- Rate limits, caching, attribution and retention requirements.

Do not use reverse-engineered private endpoints, copy credentials from public repositories, rotate proxies, or automate personal accounts.

## Data and status semantics

- `saved`: user preference exists locally; it is not being checked.
- `paused`: user preference is retained but inactive.
- `available`: may be returned only by an approved provider after a successful live check.
- `unknown` or stale provider results must never be presented as booking-open.

## Future persistence and monitoring

Supabase PostgreSQL/Auth remain optional. Add them only after the owner configures a free-tier project and verifies current quotas and pause behavior. Never expose a service-role key to the browser.

A separate worker may poll due monitoring targets only after an authorized provider adapter exists. If no free always-on worker host is available, use existing hardware or a public-repository GitHub Actions runner only where the current terms permit it. Do not rely on a paid cron/queue/worker product.

## Notifications

Browser notification permission is a local capability, not a push subscription. Reliable background web push requires a service worker, project-owned VAPID keys, durable subscription storage and a trusted server-side sender. Telegram delivery requires a bot token created by the project owner and secure user-to-chat linking. Do not accept provider or bot tokens in browser code.

## Free-only controls

- No paid service dependencies or paid fallback providers.
- No automatic plan upgrades or billing configuration.
- No secrets in client-side code.
- No service-role key in browser bundles.
- Verify free-tier limits and terms before enabling any integration.
- If a capability has no authorized free option, leave it disabled.
