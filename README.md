# MovieTickHunt

India-focused movie booking availability alerts.

## Current status

- Next.js + TypeScript application foundation.
- Movie alert preferences can be created, paused, resumed and deleted.
- Alert preferences persist in the current browser using localStorage.
- The catalogue intentionally shows no fabricated titles.
- Live booking availability, cross-device sync and notifications are not active until authorized provider access and user-owned credentials are configured.

## Permanent free-only policy

This project must use only free and open-source tools, services, APIs, libraries, and infrastructure.

- Paid or billable services are prohibited, even if explicitly approved later.
- Never configure automatic upgrades, paid fallbacks, paid API plans, or billing methods.
- Never use paid scraping, proxy, email, SMS, WhatsApp, hosting, analytics, monitoring, or database services.
- Verify current free-tier eligibility, usage limits, commercial-use permissions, and terms before integrating any external service.
- If a required capability is not available through a legitimate free option, keep it optional, self-host it, or omit it.
- Never silently introduce a dependency that can incur usage charges.
- Never copy API keys, tokens, cookies, passwords or other credentials from third-party GitHub repositories. Use only credentials issued for this project or documented public test credentials with explicit permission.
- Keep secrets server-side; never expose provider tokens in client bundles.
- Review dependency licenses and infrastructure changes before deployment.

This policy is permanent and applies to all future features and contributors.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS
- Browser localStorage for the no-account starter watchlist
- Optional Supabase PostgreSQL/Auth only after the project owner configures a free-tier project
- Optional Telegram Bot API only with a bot token created by the project owner
- Provider adapters enabled only with documented authorization for the intended use

## Local development

Requirements: Node.js 22 and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment variables

Copy `.env.example` to `.env.local` only when configuring an integration. Never commit real credentials.

## Provider and data limitations

The app must not claim that a booking is open unless a trusted, authorized source confirms it. Unofficial endpoints discovered in public repositories are research leads only, not proof of permission. No unauthorized scraping, proxy rotation, personal-account automation, or paid data services are permitted.

See [provider research](docs/PROVIDER_RESEARCH.md) and [architecture](docs/ARCHITECTURE.md).

## Deployment

Deploy only to a hosting option whose current terms permit the intended use and whose required usage remains free. Vercel Hobby is intended for personal, non-commercial use; do not assume it is suitable for a commercial public launch. Do not upgrade to a paid plan.
