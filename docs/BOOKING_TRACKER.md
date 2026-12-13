# 🔔 Local watchlist and alerts

Last reviewed: 2026-12-10

## What is genuinely functional now?

The Alerts page is a device-local watchlist manager. It supports:

- Create a movie preference with city-wide or named-cinema coverage.
- Choose date and preferred showtime windows.
- Reject duplicate preferences and past custom dates.
- Search saved preferences by movie, city or cinema.
- Filter all, saved or paused entries.
- Pause, resume and delete preferences.
- Request browser notification permission and send a clearly labelled local test notification.

Preferences are stored under `movietickethunt.alerts.v1` in browser localStorage. They are limited to that browser profile/device. Clearing site data, using another browser or switching devices will not carry the list over. There is no account or cloud sync. Users can manually transfer a JSON backup between devices; the file should be treated as personal data and stored safely.

## Notification test versus booking alert

The **Test notification** button checks whether the current browser can display a notification. It may request permission, registers the minimal `/sw.js` service worker, and displays a one-time test message through the service worker where supported (with a foreground Notification API fallback). It does not use a scheduled task, remote sender or booking provider.

A saved preference is **not** an active monitor. The app currently has no approved live booking provider, scheduled polling worker or background push delivery. Do not describe a saved item as monitored and do not imply that a booking alert will arrive.

## Data handling

- Existing versioned localStorage key is retained for compatibility.
- Stored values are validated before rendering; malformed records are ignored.
- Duplicate checks are based on normalized movie title, city, coverage, date mode and custom date.
- The app does not store credentials or sensitive user data in alert records.
- The test notification is local and uses a stable notification tag to avoid stacking duplicate test messages.\n- Backup files use the `movietickethunt-watchlist` format, version `1`; imports are capped at 1 MB and 500 records. Duplicate preferences are skipped during merge. Import never replaces or deletes existing entries.

## Provider-independent detection foundation

The repository includes a provider-neutral booking status transition helper and deterministic event-key generation. These are domain primitives only; no provider is currently registered and no polling or notification job runs.

- The first observation is a baseline and never emits an alert.
- Only a fresh, chronologically newer observation with `VERIFIED_OPEN` can produce a booking-open transition.
- `UNKNOWN`, `STALE`, invalid timestamps, future timestamps and out-of-order observations never emit events.
- New-showtime events contain only newly observed session IDs.
- Booking-open idempotency keys are stable across changes in the session payload; new-showtime keys include normalized, sorted session IDs.
- Event keys use structured tuple encoding before hashing to avoid identifier delimiter collisions.

These rules are tested as pure domain logic. They do not establish that any real cinema has opened bookings.

## Next production gates

1. Obtain written provider approval for automated access, polling, storage, display and consumer alerts.
2. Implement a provider adapter and a durable monitor/event pipeline.
3. Add a service worker, VAPID key management and durable push-subscription storage.
4. Decide whether accounts and cross-device sync are needed.
5. Validate free-tier quotas, commercial-use rights and operating limits before enabling infrastructure.\n6. Consider optional encrypted backup only if a genuinely free, secure and supportable solution becomes available; do not upload watchlists to an unapproved third party.

Until those gates are complete, keep the feature labelled as a local watchlist and notification test.
