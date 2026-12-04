# MovieTickHunt architecture

## Application

- Next.js App Router + TypeScript provides the web application and server-side route handlers.
- Supabase PostgreSQL is the planned persistence layer; Supabase Auth is optional until configured.
- A separate Node.js worker will poll only authorized provider integrations and process due monitoring targets.
- Telegram Bot API is the first notification channel.
- The UI currently uses sample data. Demo alerts are held in component memory and are not persisted.

## Provider adapter contract

Each booking provider must implement the same normalized interface. Provider code must not be coupled to UI components or database table details.

A provider is not enabled until its access method is documented as authorized, free to use for the intended purpose, and within its terms. No scraping, proxy rotation, account automation, paid data feeds, or paid fallbacks.

## Shared monitoring

Monitoring targets are deduplicated by provider, movie, theatre, and date. Multiple user alerts can subscribe to one target. Availability changes create idempotent events; notification delivery records prevent duplicate sends.

## Free-only controls

- No paid service dependencies.
- No paid fallback providers.
- No automatic plan upgrades.
- No secrets in client-side code.
- No service-role key in browser bundles.
- Review provider terms and free-tier limits before enabling integrations.
- If no suitable free always-on worker host exists, run the worker on existing hardware and clearly document its uptime limitation.
