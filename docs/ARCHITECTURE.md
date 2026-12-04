# MovieTickHunt architecture

## Current application

- Next.js App Router + TypeScript.
- Browser localStorage stores watch-alert preferences on the device that created them.
- No authentication, cross-device sync, movie catalogue feed, booking checks or notification delivery is active yet.
- The UI must clearly distinguish saved preferences from monitored alerts and confirmed booking availability.

## Provider adapter contract

Each approved booking provider implements `BookingProvider` in `lib/providers/types.ts`. Provider code must not be coupled to UI components or database table details.

A provider is not enabled until all of the following are documented:
- Published API documentation or written permission from the provider.
- Permission for automated polling, consumer alerts, and any required data storage/redistribution.
- Free access for the intended usage, without metered billing or paid fallbacks.
- Project-owned credentials stored only on the server, if authentication is required.
- Rate limits, caching, attribution and retention requirements.

Do not use reverse-engineered private endpoints, copy credentials from public repositories, rotate proxies, or automate personal accounts. District MCP is documented as personal-use and is not a general-purpose MovieTickHunt API integration.

## Data and status semantics

- `saved`: user preference exists locally; it is not being checked.
- `paused`: user preference is retained but inactive.
- `available`: may be returned only by an approved provider after a successful live check.
- `unknown` or stale provider results must never be presented as booking-open.

## Future persistence and monitoring

Supabase PostgreSQL/Auth remain optional. Add them only after the owner configures a free-tier project and verifies current quotas and pause behavior. Never expose a service-role key to the browser.

A separate worker may poll due monitoring targets only after an authorized provider adapter exists. If no free always-on worker host is available, use existing hardware or a public-repository GitHub Actions runner only where the current terms permit it. Do not rely on a paid cron/queue/worker product.

## Notifications

Telegram can be added only with a bot token created by the project owner. Web Push requires project-owned VAPID keys and server-side subscription storage. Browser Notifications while a tab is open are not equivalent to reliable background booking alerts.

## Free-only controls

- No paid service dependencies or paid fallback providers.
- No automatic plan upgrades or billing configuration.
- No secrets in client-side code.
- No service-role key in browser bundles.
- Verify free-tier limits and terms before enabling any integration.
- If a capability has no authorized free option, leave it disabled.
