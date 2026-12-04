# MovieTickHunt architecture

## Current application

- Next.js App Router + TypeScript.
- Wikidata API search provides supplementary film metadata.
- Browser localStorage stores watch-alert preferences on the device that created them.
- Browser Notification API currently supports permission and local test notifications only.
- No authentication, cross-device sync, booking checks or remote notification delivery is active yet.
- The UI distinguishes saved preferences from monitored alerts and confirmed booking availability.

## Metadata source

The server route `/api/movies/search` calls Wikidata's public Action API. Search results are enriched with film type, publication-date and country-of-origin claims. Results are cached for one hour. Wikidata metadata may be incomplete or stale and publication dates do not necessarily indicate the Indian theatrical release date. Source entity links are displayed to users.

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
