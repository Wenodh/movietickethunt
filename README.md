# MovieTickHunt

India-focused movie discovery and booking-opening alert preferences.

## Current status

- Next.js + TypeScript application foundation.
- TMDB-powered catalogue: upcoming, now-playing and popular movies, plus title search.
- India-region catalogue requests, original-language filtering, pagination and movie posters.
- Search is debounced (400 ms), requires 2+ characters, and ignores stale responses.
- Successful client responses are reused briefly and concurrent duplicate requests are coalesced; server-side TMDB responses use Next.js Data Cache revalidation.
- TMDB credentials are read only by server-side API routes; never add real credentials to Git.
- Movie metadata is not proof of theatre showtimes or ticket-booking availability.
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

## TMDB credentials and licensing

Add the following variables to local `.env.local` and to Vercel Project Settings → Environment Variables. Use the same names in both places:

```env
TMDB_API_KEY=your_api_key
TMDB_ACCESS_TOKEN=your_api_read_access_token
```

The application authenticates server-side with `TMDB_ACCESS_TOKEN` as a Bearer token. `TMDB_API_KEY` is retained for future API methods that specifically require a v3 key. Do not prefix either variable with `NEXT_PUBLIC_`. Never commit real values to GitHub. Redeploy after changing Vercel environment variables.

**Licensing:** TMDB's free developer API is for non-commercial use with attribution. If MovieTickHunt's primary purpose is to generate revenue, contact TMDB for a commercial license before production use. An API key does not itself grant commercial permission. Follow current logo and attribution requirements.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS
- TMDB API for movie discovery metadata (subject to applicable license terms)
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

The app must not claim that a booking is open unless a trusted, authorized source confirms it. TMDB's India-region upcoming/now-playing lists are catalogue metadata, not cinema-level showtimes or booking status. Public GitHub code does not grant API permission or transfer its author's access rights. No unauthorized scraping, proxy rotation, personal-account automation, or paid data services are permitted.

See [provider research](docs/PROVIDER_RESEARCH.md) and [architecture](docs/ARCHITECTURE.md).
