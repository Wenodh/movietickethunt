# 🏗️ MovieTickHunt architecture

Last reviewed: 2026-12-10

## 1. Product boundaries

MovieTickHunt currently has three distinct concepts:

1. **Movie discovery:** catalogue metadata supplied by TMDB.
2. **Watch-alert preferences:** titles a user saves locally in their browser.
3. **Booking Tracker demo:** isolated fictional fixtures for testing the city/cinema/movie/session interaction flow.

These concepts must remain separate. A saved preference is not an active monitoring job, a TMDB listing is not a cinema schedule, and a demo fixture is not provider data or evidence of ticket availability.

### Current implementation status

| Capability | Status | Source of truth |
| --- | --- | --- |
| India-region movie catalogue | Implemented | TMDB API |
| Search, language filter, pagination | Implemented | TMDB API + client UI |
| Search debounce and duplicate-request coalescing | Implemented | Browser |
| Catalogue/search response caching | Implemented | Browser + Next.js + CDN |
| Saved alert preferences, search and status filters | Implemented locally | Browser localStorage |
| Pause/resume/delete and duplicate validation | Implemented locally | Browser localStorage |\n| Watchlist JSON export/import | Implemented locally; validated merge | Browser file APIs + localStorage |
| Local notification permission + test | Implemented; foreground test only | Browser Notification API |
| Theatre POI import | Developer-run, reviewable seed only | OpenStreetMap / Overpass |
| Legacy BookMyShow compatibility probe | Developer-run, one-shot diagnostic only | Historical community endpoint notes |
| Booking Tracker demo journey | Implemented; fictional data only | Isolated component fixtures |
| Live cinema-level showtimes and booking status | Disabled | No approved booking provider |
| Scheduled provider polling | Not implemented | — |
| Background push / Telegram delivery | Not implemented | — |
| Accounts and cross-device sync | Not implemented | — |

## 2. High-level request flow

```mermaid
flowchart TD
  UI[MovieBrowser client] -->|debounced GET| API[Next.js Route Handler]
  API -->|server-only module| Provider[TMDB provider client]
  Provider -->|Bearer token| TMDB[TMDB API]
  TMDB --> Provider
  Provider -->|normalized Movie data| API
  API --> UI
  UI --> Local[Browser response cache]
  UI --> Prefs[localStorage alert preferences]
  Demo[Booking Tracker UI] --> Fixtures[Fictional demo fixtures only]
  Demo -->|status request| Status[/api/booking-tracker/status/]
  Status --> Registry[Empty-by-default provider registry]
  Dev[Developer CLI] -. one-shot probe .-> BMS[Historical BookMyShow endpoint]
  Dev -. reviewable import .-> OSM[OpenStreetMap Overpass]
```

- `components/movie-browser.tsx` owns interactive search, section selection, language filtering and pagination.
- `app/api/movies/route.ts` serves catalogue sections.
- `app/api/movies/search/route.ts` serves title search.
- `lib/movies/tmdb.ts` is the server-only TMDB adapter and normalizes provider records into the app's `Movie` type.
- `lib/movies/client-cache.ts` caches successful browser API responses and coalesces identical concurrent requests.
- `components/booking-tracker.tsx` owns demo-mode filters and session selection. Its fictional fixtures are local to this component and are not API fallbacks.
- `app/api/booking-tracker/status/route.ts` exposes provider configuration state; it does not return demo records.
- `scripts/check-bookmyshow-legacy.mjs` is a manual CLI diagnostic only. It is not imported by application code, exposed as an API route, scheduled, or connected to alert delivery.
- UI components must not call TMDB directly or receive its secret token.

## 3. API contract

### Catalogue

`GET /api/movies?section=upcoming|now_playing|popular&page=1`

- `section` must be one of the supported values.
- `page` is bounded to 1–500.
- Response contains `movies`, `page`, `totalPages`, `totalResults`, `section`, `source` and `fetchedAt`.

### Search

`GET /api/movies/search?q=<query>&page=1`

- Query is trimmed and repeated whitespace is collapsed.
- Query length is 2–80 characters.
- Page is bounded to 1–500.
- Adult results are excluded at the TMDB request level.
- Search requests use the India region parameter.

### Error semantics

- Invalid input returns HTTP 400.
- Missing server credentials return HTTP 503.
- Upstream rate limiting returns HTTP 429.
- Other upstream failures return HTTP 502.
- Do not cache failed responses in the browser cache.
- UI must show an error state rather than silently treating an upstream failure as an empty successful result.

## 4. Search and request lifecycle

- Wait 400 ms after the user stops typing before starting a search.
- Do not send one-character queries; two characters are the minimum.
- Normalize whitespace and use a canonical lower-case query in the client URL/cache key.
- A request sequence/cancellation guard prevents stale responses from replacing the latest UI state.
- The UI ignores stale results; this is not a guarantee that an already-started network request was aborted.
- Identical concurrent browser requests share one Promise.
- Pagination pages are separate cache entries; append results by unique TMDB movie ID.
- Avoid adding a second effect or independent fetch path for the same catalogue state.

## 5. Cache strategy

| Layer | Scope | Current policy | Purpose |
| --- | --- | --- | --- |
| Browser response cache | Current browser tab/runtime | Search 2 min; catalogue page 3 min; max 100 entries | Avoid repeat UI requests |
| Browser in-flight map | Current browser tab/runtime | Same URL shares one Promise | Avoid duplicate concurrent requests |
| Next.js Data Cache | Server/platform cache | Search 1 h; popular 6 h; upcoming/now-playing 3 h; genres 24 h | Reduce TMDB calls across requests |
| Server in-flight map | Warm server process/instance | Same upstream URL shares one Promise during a cache miss | Coalesce concurrent misses |
| Route response/CDN cache | Shared cache where supported | Search 1 h; popular 6 h; other catalogue sections 3 h; stale-while-revalidate 24 h | Reduce repeated route execution |

**Important implementation notes**

- The browser and server in-memory Maps are process-local. They are not distributed caches and can reset on reload, deployment, cold start or instance replacement.
- Next.js Data Cache and CDN behavior depend on the deployment adapter/platform and its cache configuration. Do not assume every serverless instance shares a process-local Map.
- Cache only public catalogue metadata. Never put user-specific preferences, credentials or future private booking subscriptions in a shared public cache.
- Do not cache failed responses as successful empty results.
- Keep cache keys deterministic. If a response varies by region, language, account or permission, include the relevant normalized dimension in the key.
- Revisit TTLs when provider terms, data freshness requirements or upstream limits change.
- Do not add Redis or a paid cache product just to optimize this small public catalogue.

## 6. TMDB mapping and date semantics

- TMDB calls are made only from the server.
- Requests use `region=IN` and `language=en-US` for the current catalogue.
- Genre IDs are mapped through a cached genre list.
- Poster/backdrop paths are rendered using TMDB image URLs and the configured Next.js remote image host.
- TMDB's `upcoming` and `now_playing` endpoints are regional metadata lists, not cinema-specific schedules.
- A release date can be missing, estimated, changed or not representative of every Indian language/market.
- The current normalized status is a UI hint only; it must not drive booking alerts.

## 7. Provider adapter boundary

Any future booking provider must be isolated behind a server-side adapter and a typed provider contract. Do not import provider clients into React components.

Before enabling an adapter, record:
- Official API documentation or written authorization.
- Allowed purpose, polling frequency, data storage and redistribution rights.
- Free-tier quota and whether the intended use is commercial.
- Authentication and secret-storage requirements.
- Rate limits, cache policy, attribution and data-retention rules.
- Provider outage, stale-data and retry behavior.

Do not build production automation around undocumented private endpoints, reverse-engineered app APIs, copied tokens, proxy rotation or personal-account automation. The legacy BookMyShow script is an exception only as a local, one-shot compatibility diagnostic; it must never be used by application runtime, scheduled polling or alert delivery. See [Provider research](PROVIDER_RESEARCH.md).

## 8. Persistence and notifications

- Current alert preferences are localStorage data and are available only in the browser profile/device that created them. The Alerts UI validates stored records and supports local search, status filtering, pause/resume/delete and duplicate prevention.
- Do not store secrets, identity documents or sensitive personal data in localStorage.
- The Alerts page can request browser notification permission and show a one-time local test notification. This does not imply background delivery or a durable push subscription.
- Reliable web push would require a service worker, VAPID keys, durable subscription storage and an authorized server-side sender.
- Cloud preferences use server-managed guest sessions and a server-side data store; the service-role key remains server-only.

### Cloud-alert migration history

A cloud-alert subscription migration was applied experimentally and then rolled back before the feature was completed. The database migration ledger retained the original applied entry, so the repository now preserves that exact migration as `0006_cloud_alert_subscriptions.sql` and follows it with `0007_rollback_cloud_alert_experiment.sql`. On a fresh database, the pair reproduces the current intended state: alert preferences remain local-only and internal alert tables remain unavailable to public client roles. Do not enable cloud persistence by re-applying only migration 0006. A future implementation must replace this experiment with isolated MovieTickHunt guest sessions, RLS policies, city/cinema ID-based UI, cancellation/update behavior, duplicate handling and integration tests.

## 9. Performance, accessibility and SEO

- Keep the interactive client boundary as small as practical; prefer Server Components for static page composition.
- Use `next/image` for remote posters and keep the remote host allowlist narrow.
- Provide loading, empty, error and retry states.
- Keep keyboard focus visible; use semantic buttons, labels and accessible status/error announcements.
- Ensure tabs and filters expose correct accessible names and states.
- Provide page metadata, canonical URL strategy, sitemap and robots policy before SEO launch.
- Measure production behavior with Lighthouse and browser DevTools before introducing analytics or monitoring dependencies.

## 10. Operational safeguards

- Validate all URL query parameters at the route boundary.
- Keep TMDB tokens server-only and use `import "server-only"` in the provider module.
- Use request timeouts and map upstream errors to stable HTTP statuses.
- Add application-level abuse/rate limiting before opening public endpoints to significant traffic; upstream TMDB rate limiting alone does not protect the app from abusive clients.
- Add structured, redacted logs before operating scheduled jobs. Never log authorization headers or secret values.
- Run lint, typecheck and production build before merging.
- Keep provider licensing approval as a release gate.

## 11. Booking Tracker

Booking Tracker has two intentionally separate surfaces:

- **Demo UI:** fictional in-component fixtures support city, cinema, date, title/language filters, showtime selection, session details and alert-prefill navigation. The page labels the records as demo and explicitly says they are not real inventory.
- **Live provider contracts:** validated server routes for regions, cinemas, open bookings, showtimes and optional seat information. The provider registry is empty by default; data routes return 503 until an approved adapter is registered. The status route only reports configuration.

Never use demo fixtures as a fallback for a failed live request or as input to database records, state transitions, metrics or notifications. Provider region, venue, event and session codes are external mapping keys, never canonical IDs. A movie appearing in QUICKBOOK is only DETECTED; fresh showtime data is required for VERIFIED_OPEN. UNKNOWN and STALE never emit events. The first observation is a baseline; later transitions use deterministic unique event keys. City-wide alerts target monitored cinemas in a city; cinema-specific alerts use alert_theatres. No scheduler, polling worker or push sender is enabled. See [Booking Tracker](BOOKING_TRACKER.md).


## 12. Cloud watchlist persistence (Phase 3)

The cloud watchlist uses MovieTickHunt-owned guest sessions, with no Supabase Auth user, email or personal profile. A random token is stored only in a Secure/HttpOnly/SameSite cookie; the database stores its SHA-256 hash. Server routes validate the session and use the service-role key from server-only environment configuration.

- Guest-session and guest-alert tables have RLS enabled with no client-role grants or policies; only trusted server routes use service-role access.
- `mth_create_user_alert` validates city/cinema membership and creates the parent alert plus cinema mappings atomically.
- A unique per-guest-session dedupe key prevents duplicate subscriptions; guest-session creation is rate-limited by a keyed IP hash.
- City-wide alerts store no cinema IDs; cinema-specific alerts require one or more selected directory IDs.
- Guest sessions are device/browser scoped. Clearing cookies or switching devices loses access to that guest session. Keep local JSON export/restore available; account linking/recovery is a later feature.
- This preference store does not start a booking monitor. Provider polling and notifications remain disabled until a provider is authorized and the worker/delivery phases are implemented.
