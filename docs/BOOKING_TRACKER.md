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

Preferences are stored under `movietickethunt.alerts.v1` in browser localStorage. They are limited to that browser profile/device. Clearing site data, using another browser or switching devices will not carry the list over. There is no account or cloud sync.

## Notification test versus booking alert

The **Test notification** button checks whether the current browser can display a notification. It may request permission, registers the minimal `/sw.js` service worker, and displays a one-time test message through the service worker where supported (with a foreground Notification API fallback). It does not use a scheduled task, remote sender or booking provider.

A saved preference is **not** an active monitor. The app currently has no approved live booking provider, scheduled polling worker or background push delivery. Do not describe a saved item as monitored and do not imply that a booking alert will arrive.

## Data handling

- Existing versioned localStorage key is retained for compatibility.
- Stored values are validated before rendering; malformed records are ignored.
- Duplicate checks are based on normalized movie title, city, coverage, date mode and custom date.
- The app does not store credentials or sensitive user data in alert records.
- The test notification is local and uses a stable notification tag to avoid stacking duplicate test messages.

## Next production gates

1. Obtain written provider approval for automated access, polling, storage, display and consumer alerts.
2. Implement a provider adapter and a durable monitor/event pipeline.
3. Add a service worker, VAPID key management and durable push-subscription storage.
4. Decide whether accounts and cross-device sync are needed.
5. Validate free-tier quotas, commercial-use rights and operating limits before enabling infrastructure.

Until those gates are complete, keep the feature labelled as a local watchlist and notification test.
