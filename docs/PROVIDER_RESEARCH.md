# Movie and ticket-provider research

Last reviewed: 2026-12-10

## Movie catalogue sources

| Source | Purpose | Limits / decision |
| --- | --- | --- |
| TMDB API | Primary catalogue for upcoming, now-playing, popular and title-search results; poster artwork and genre metadata. | Credentials belong to the project owner. The free developer API is for non-commercial use with attribution; commercial use requires a separate license. Confirm eligibility before production use. |
| Wikidata | Potential supplementary open metadata source. | Coverage is incomplete; dates may not represent India theatrical releases. Not used as the primary catalogue. |

The application calls TMDB from Next.js server routes only. It uses the API Read Access Token as a Bearer token; the API key is retained as a separately configured credential for endpoints that specifically require it. Never expose either credential to client-side code.

TMDB regional requests use `region=IN`. The upcoming and now-playing lists reflect TMDB's regional release metadata and must not be represented as verified cinema showtimes or ticket-booking status.

Official references:
- [TMDB authentication](https://developer.themoviedb.org/docs/authentication-application)
- [TMDB region support](https://developer.themoviedb.org/docs/region-support)
- [TMDB API FAQ and commercial licensing](https://developer.themoviedb.org/docs/faq)
- [TMDB logos and attribution](https://www.themoviedb.org/about/logos-attribution)

## Booking provider status

| Provider | Public information | Decision |
| --- | --- | --- |
| District | District's MCP page describes personal-use access and invites product developers to contact them about partnerships. | No automated MovieTickHunt integration until written product access is granted. Contact developers@district.in. |
| BookMyShow | No supported public developer API for booking-opening monitoring has been verified. | Request partner access; do not call undocumented endpoints. |

## Provider acceptance checklist

A booking provider may be enabled only when all are true:

1. The provider publishes API documentation or gives written permission.
2. The intended use (public consumer alerts, automated polling, storage and redistribution) is permitted.
3. Access is genuinely free for the expected use and has no usage-based billing or paid fallback.
4. Authentication uses credentials created for MovieTickHunt, never copied from another user.
5. Rate limits, caching, attribution and retention rules are implemented.
6. Provider failures are surfaced as unavailable/stale, never as confirmed booking status.

## Recommended integration sequence

1. Use TMDB for discovery metadata only, subject to its license terms.
2. Request District and BookMyShow partner access for a read-only movie showtime and booking-status API.
3. If authorized access is unavailable, provide official booking-site links for users to check manually; do not claim automated availability.
4. Add an adapter and contract tests for each approved booking provider.
