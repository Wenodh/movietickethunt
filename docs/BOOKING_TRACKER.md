# 🎟️ Booking Tracker

Last reviewed: 2026-12-10

## Five operations

| Historical operation | Application route | Purpose |
| --- | --- | --- |
| GETREGIONS | GET /api/booking-tracker/regions | Region discovery |
| GETPREFERREDCINEMAS | GET /api/booking-tracker/cinemas?regionCode=… | Cinema directory |
| QUICKBOOK&type=MT | GET /api/booking-tracker/open-bookings?regionCode=…&type=MT | Currently listed open-booking movies |
| GETSHOWTIMESBYEVENTANDVENUE | GET /api/booking-tracker/showtimes?regionCode=…&venueCode=…&eventCode=…&date=YYYYMMDD | Screening sessions |
| GETSHOWINFO | GET /api/booking-tracker/seat-info?venueCode=…&sessionId=… | Optional seat information |

These are application contracts, not evidence that the historical endpoints are currently supported. All data routes return 503 until an approved provider is registered.

## Data flow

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

Preferences remain browser-local. They do not create a remote monitor or background push subscription.

## Implementation boundaries

Implemented: typed contracts for all five operations, validated no-store route handlers, empty-by-default provider registry, status UI, state-transition helper, date/title normalization, idempotency-key helper, database migration, and unit tests.

Not enabled: live BookMyShow/District calls, polling, scheduled workers, automatic TMDB matching, seat-map UI, background push, Telegram/SMS/email, or cross-device sync.

The old community BookMyShow endpoint notes are reverse-engineered research, not official documentation or permission. Written authorization must cover automated access, polling, storage, display, attribution, retention, commercial use and consumer notifications. Confirm free usage limits before enabling anything.
