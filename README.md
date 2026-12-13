# 🎬 MovieTickHunt

**Discover movies. Save titles. Be ready when booking opens.**

MovieTickHunt is an India-focused movie discovery app with local watch-alert preferences. Its current catalogue is powered by TMDB metadata. It does **not** currently monitor cinema showtimes or confirm when ticket booking opens.

## ✨ Current capabilities

- 🇮🇳 India-region upcoming, now-playing and popular catalogue sections.
- 🔎 Movie-title search with a 400 ms debounce and a two-character minimum.
- 🗣️ Original-language filtering and paginated results.
- 🖼️ TMDB posters, ratings, genres and release metadata.
- ⚡ Bounded browser response cache, concurrent-request deduplication, server Data Cache and CDN-friendly response caching.
- 🔔 Device-local watchlist with city-wide or cinema-specific preferences.
- 🔎 Search and filter saved preferences; pause, resume and delete them.
- 🧪 Request browser notification permission and send a clearly labelled local test notification.
- 🛡️ Duplicate preference checks, custom-date validation and defensive localStorage parsing.
- 💾 Export and restore watchlist backups with schema validation and duplicate-safe merging.
- 🏛️ Searchable cinema directory with city selection, name/chain/address search, verification filters and map links (requires the isolated MovieTickHunt tables in the existing Wenodh-Academy Supabase project and imported cinema records).
- 🎟️ Interactive Booking Tracker demo journey: city, cinema, date, movie, sample showtimes and session details.

### Booking Tracker demo mode

The Booking Tracker currently provides an interactive **demo-only** experience using fictional fixtures. These are clearly labelled and are not real cinemas, movie schedules, provider results or ticket availability. Selecting a sample session can prefill the existing local alert form, but does not create a remote monitor or send a notification.

The live booking-provider registry remains empty. The app does not silently replace failed live requests with demo data. Live monitoring, scheduled polling and background notifications are not active. See [Booking Tracker documentation](docs/BOOKING_TRACKER.md).

### Current limitations

- TMDB regional listings are metadata, **not verified cinema-level showtimes or booking status**.
- Alert preferences are browser-local; they do not sync across devices. JSON backup/restore supports manual transfer. The notification button is a one-time local test, not a booking alert.
- Browser notifications are local/test functionality, not reliable background push delivery.
- No booking-provider polling, Telegram delivery, account system or remote alert worker is active.
- A reviewable OpenStreetMap theatre import script and a one-shot legacy BookMyShow compatibility probe are developer tools only; neither populates or powers production.

## 🧭 Documentation

| Document | What it covers |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Components, request flow, cache layers and data semantics |
| [Development guide](docs/DEVELOPMENT.md) | Setup, scripts, code conventions and validation |
| [Security](docs/SECURITY.md) | Secrets, API boundaries, threat model and release checks |
| [Provider research](docs/PROVIDER_RESEARCH.md) | TMDB licensing and authorized booking-provider criteria |
| [Theatre data](docs/THEATRE_DATA.md) | Free OSM cinema imports, verification and provider access |
| [Booking Tracker](docs/BOOKING_TRACKER.md) | Demo-mode behavior, provider contracts, state machine and release gates |

## 🧰 Technology

- Next.js App Router, React and TypeScript
- Tailwind CSS
- TMDB API (catalogue metadata only; subject to TMDB terms)
- Browser localStorage and Notification API
- npm

## 🚀 Local development

**Requirements:** Node.js 22+ and npm.

```bash
git clone https://github.com/Wenodh/movietickethunt.git
cd movietickethunt
npm ci
cp .env.example .env.local
```

Add your credentials to `.env.local` (see [TMDB credentials and licensing](#-tmdb-credentials-and-licensing)), then run:

```bash
npm run dev
```

Open http://localhost:3000.

Useful validation commands:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

### Manual BookMyShow compatibility probe

The old community document describes historical internal endpoint names. A local one-shot diagnostic is included for compatibility research only:

```bash
npm run bookmyshow:check -- regions
npm run bookmyshow:check -- cinemas --region-code=REGION_CODE --region-name=REGION_NAME
npm run bookmyshow:check -- open-movies --region-code=REGION_CODE --region-name=REGION_NAME
```

It makes one request, prints a small JSON shape sample, and does not poll, persist data, create alerts or expose a public route. A response does **not** mean the endpoint is supported or that automated use is authorized. Read [Provider research](docs/PROVIDER_RESEARCH.md) before using it. Do not enable production integration without written provider approval.

## 🔐 TMDB credentials and licensing

The server-side integration reads the TMDB API Read Access Token:

```env
TMDB_ACCESS_TOKEN=your_api_read_access_token
```

`TMDB_API_KEY` is retained for future endpoints that specifically require a v3 API key; the current catalogue integration uses `TMDB_ACCESS_TOKEN` as a Bearer token.

Add real values only to local `.env.local` and the hosting provider's server-side environment settings. Never use a `NEXT_PUBLIC_` prefix for credentials, commit real values, or expose them in browser code. Redeploy after changing production environment variables.

**Important licensing gate:** TMDB's free developer API is intended for non-commercial use with attribution. Commercial use requires separate permission/licensing from TMDB. A valid API key does not grant commercial rights. Confirm eligibility for the actual business model before public/commercial launch. Follow the current [TMDB attribution requirements](https://www.themoviedb.org/about/logos-attribution).

## 🆓 Permanent free-only project policy

This project must use only legitimately free and open-source tools, services, APIs, libraries and infrastructure.

- Paid or billable services are prohibited, including paid fallbacks and automatic upgrades.
- Do not add metered billing, paid plans, paid scraping/proxy services, or usage-based infrastructure.
- Check current free-tier limits, terms, commercial-use permissions and service pause behavior before integrating anything.
- Never copy credentials, cookies, tokens or personal access from third-party repositories or accounts.
- Prefer platform capabilities and small dependencies over adding packages without a clear need.
- If a capability has no authorized, sustainable free option, leave it disabled or omit it.

This policy is a project constraint for all future features and contributors. It does not override third-party licensing: a free API tier may still prohibit commercial use.

## 🎟️ Booking-data integrity

A booking alert may be described as confirmed only when an authorized provider returns a successful, sufficiently fresh booking-status result. Catalogue metadata, release dates, cached stale responses and user-saved preferences must never be presented as proof that booking is open.

See [Provider research](docs/PROVIDER_RESEARCH.md) before adding any movie or ticket provider. For the free theatre-directory import, follow [Theatre data](docs/THEATRE_DATA.md).

The Booking Tracker's sample fixtures are intentionally fictional, isolated in its client component and visibly labelled as demo. They must never become a fallback for failed provider requests or enter production availability events.

## 🎟️ Booking Tracker foundation

The Booking Tracker page is available at /booking-tracker. It includes typed server route contracts for regions, cinemas, open bookings, showtimes and optional seat information, plus an interactive demo experience for city/cinema/movie/showtime exploration. The provider registry is intentionally empty, so live data routes return 503 until documented provider authorization is secured. Booking-state detection and database persistence foundations are implemented; scheduled polling and background notification delivery are not enabled. See [Booking Tracker documentation](docs/BOOKING_TRACKER.md).
