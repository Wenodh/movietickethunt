# MovieTickHunt

India-focused movie discovery and booking-opening alert preferences.

## Current status

- Next.js + TypeScript application foundation.
- Movie title search uses the public Wikidata API (no API key).
- Results show source links, descriptions and available publication-date metadata.
- Movie metadata is not authoritative for India release dates or ticket booking status.
- Alert preferences can be created, paused, resumed and deleted.
- Alert preferences persist in the current browser using localStorage.
- Browser notification permission and a local test notification are available in Settings.
- Live booking availability, background push, Telegram delivery, cross-device sync and provider polling are not active until authorized provider access and project-owned backend credentials are configured.

## Permanent free-only policy

This project must use only free and open-source tools, services, APIs, libraries, and infrastructure.

- Paid or billable services are prohibited, even if explicitly approved later.
- Never configure automatic upgrades, paid fallbacks, paid API plans, or billing methods.
- Never use paid scraping, proxy, email, SMS, WhatsApp, hosting, analytics, monitoring, or database services.
- Verify current free-tier eligibility, usage limits, commercial-use permissions, and terms before integrating any external service.
- Never copy API keys, tokens, cookies, passwords or other credentials from third-party GitHub repositories.
- Keep secrets server-side; never expose provider tokens in client bundles.
- Review dependency licenses and infrastructure changes before deployment.
- If a required capability is not available through a legitimate free option, keep it optional, self-host it, or omit it.

This policy is permanent and applies to all future features and contributors.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS
- Wikidata public API for supplementary movie metadata
- Browser localStorage for the no-account starter watchlist
- Browser Notification API for local permission/test only
- Optional Supabase only after the owner configures a free-tier project and verifies current quotas and pause behavior
- Booking-provider adapters only after written or documented authorization

## Local development

Requirements: Node.js 22 and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Provider and data limitations

The app must not claim that a booking is open unless a trusted, authorized source confirms it. Public GitHub code does not grant API permission or transfer its author's access rights. No unauthorized scraping, proxy rotation, personal-account automation, or paid data services are permitted.

See [provider research](docs/PROVIDER_RESEARCH.md) and [architecture](docs/ARCHITECTURE.md).
