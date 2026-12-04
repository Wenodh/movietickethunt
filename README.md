# MovieTickHunt

India-focused movie booking availability alerts.

## Project status

Initial Next.js + TypeScript foundation. The current movie catalogue and alert interactions are demo-only until authorized data providers and backend credentials are configured.

## Permanent free-only policy

This project must use only free and open-source tools, services, APIs, libraries, and infrastructure.

- Paid or billable services are prohibited, even if explicitly approved later.
- Never configure automatic upgrades, paid fallbacks, paid API plans, or billing methods.
- Never use paid scraping, proxy, email, SMS, WhatsApp, hosting, analytics, monitoring, or database services.
- Verify current free-tier eligibility, usage limits, commercial-use permissions, and terms before integrating any external service.
- If a required capability is not available through a legitimate free option, keep it optional, self-host it, or omit it.
- Never silently introduce a dependency that can incur usage charges.
- Keep secrets server-side; never expose provider tokens in client bundles.
- Review dependency licenses and infrastructure changes before deployment.

This policy is permanent and applies to all future features and contributors.

## Planned stack

- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase PostgreSQL and Auth (free tier only, optional until configured)
- Node.js monitoring worker (self-hosted / existing hardware)
- Telegram Bot API for notifications
- Authorized provider adapters for cinema availability

## Local development

Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment variables

Copy `.env.example` to `.env.local` when backend integration is implemented. Never commit real credentials.

## Data and provider limitations

The initial UI uses clearly identified sample data. Live booking availability must only be sourced through authorized, free access or official permission. No unauthorized scraping, personal-account automation, or paid data services are permitted.

## Deployment

Deploy only to a hosting option whose current terms permit the intended use and whose required usage remains free. Vercel Hobby is for personal, non-commercial use; do not assume it is suitable for a commercial public launch. Do not upgrade to a paid plan.
