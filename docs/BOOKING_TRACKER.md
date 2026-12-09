# 🎟️ Booking Tracker

Last reviewed: 2026-12-10

## Current product modes

| Mode | Purpose | Data source | May claim ticket availability? |
| --- | --- | --- | --- |
| Demo browsing | Exercise city, cinema, movie, date, session and alert journeys | Fictional, in-code fixtures | **No** |
| Live browsing | Show provider-backed regions, cinemas, open bookings and sessions | An approved provider adapter | Only after fresh provider verification |

The Booking Tracker page currently defaults to a clearly labelled **Demo mode** because the provider registry is empty. Demo fixtures are illustrative UI data, not real cinema locations, film releases, schedules, ticket inventory or booking URLs. Do not reuse them in provider routes, database seeds, notifications, analytics or production availability claims.

Demo records are deliberately kept inside `components/booking-tracker.tsx`; they are not injected into `lib/providers`, API responses, Supabase or TMDB. If the live API fails, show an error/unknown state. Never silently fall back to demo fixtures and make them look live.

## Interactive demo journey

1. Choose a city.
2. Narrow the list to a demo cinema or keep **All cinemas** selected.
3. Select one of the sample dates.
4. Search by sample movie title or language.
5. Expand a sample session to inspect its demo-only session details.
6. Use **Create an alert for this movie** to prefill the existing browser-local alert form.

All cinema, movie and showtime records have fictional names/IDs and are labelled Demo. The selected-session panel explicitly states that no real booking or provider verification occurred. The alert action creates a saved preference only; it does not start monitoring or promise a notification.

## Five provider operations

| Historical operation | Application route | Purpose |
| --- | --- | --- |
| GETREGIONS | GET /api/booking-tracker/regions | Region discovery |
| GETPREFERREDCINEMAS | GET /api/booking-tracker/cinemas?regionCode=… | Cinema directory |
| QUICKBOOK&type=MT | GET /api/booking-tracker/open-bookings?regionCode=…&type=MT | Currently listed open-booking movies |
| GETSHOWTIMESBYEVENTANDVENUE | GET /api/booking-tracker/showtimes?regionCode=…&venueCode=…&eventCode=…&date=YYYYMMDD | Screening sessions |
| GETSHOWINFO | GET /api/booking-tracker/seat-info?venueCode=…&sessionId=… | Optional seat information |

These are application contracts, not evidence that historical endpoints are currently supported. All data routes return 503 until an approved provider is registered. `/api/booking-tracker/status` is the source for current provider configuration; the UI refreshes it without caching.

## Data flow after provider approval

1. Discover provider regions and map them to canonical cities.
2. Fetch cinema inventory and map venue codes to canonical theatres.
3. Fetch open-booking events and map event codes to canonical movies.
4. Manually resolve ambiguous movie matches; title similarity alone is insufficient.
5. Fetch showtimes for relevant movie/cinema/date combinations.
6. Store normalized observations and compare fresh snapshots.
7. Create idempotent booking-open or new-showtime events.
8. Notify eligible users only after an authorized delivery channel exists.

Provider codes remain external mapping keys; internal UUIDs remain canonical.

## Booking state machine

- UNKNOWN: provider could not be checked or the response was invalid.
- NOT_DETECTED: successful, fresh feed did not contain the event.
- DETECTED: event appears in the open-booking feed.
- VERIFIED_OPEN: fresh showtime response confirms sessions.
- STALE: observation is older than the freshness window.

The first observation establishes a baseline. A later DETECTED/NOT_DETECTED to VERIFIED_OPEN transition can emit booking_opened. New session IDs after verified-open can emit new_showtime. UNKNOWN and STALE never emit availability events.

## Alert coverage

- city_wide: all monitored cinemas mapped to the selected city.
- cinema_specific: only selected cinema(s), represented by alert_theatres.

Preferences remain browser-local. They do not create a remote monitor or background push subscription. Demo selection can prefill an alert title, but all preferences are still user-entered local preferences.

## Implementation boundaries

Implemented: typed contracts for all five operations, validated no-store route handlers, empty-by-default provider registry, provider status endpoint, interactive demo browsing UI, city/cinema/date/title-language filters, session detail selection, alert-prefill navigation, state-transition helper, date/title normalization, idempotency-key helper, database migration and unit tests.

Not enabled: live BookMyShow/District calls, polling, scheduled workers, automatic TMDB matching, seat-map UI, background push, Telegram/SMS/email or cross-device sync.

## Provider approval gate

The old community BookMyShow endpoint notes are reverse-engineered research, not official documentation or permission. Written authorization must cover automated access, polling, storage, display, attribution, retention, commercial use and consumer notifications. Confirm free usage limits before enabling anything. A manual one-shot compatibility probe is not production authorization.

## Free-only and data-integrity rules

- No paid APIs, metered services, paid fallbacks, scraping/proxy services or automatic upgrades.
- No undocumented/private endpoint in application runtime.
- No sample fixture can be represented as a real listing or available ticket.
- No failed/stale provider response can be interpreted as NOT_DETECTED or VERIFIED_OPEN.
- Demo mode is for product development and UX review only; do not use its fixtures to measure real cinema coverage or send notifications.
