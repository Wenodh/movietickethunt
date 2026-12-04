# Movie and ticket-provider research

Last reviewed: 2026-12-04

## Sources enabled in the application

| Source | Purpose | Limits |
| --- | --- | --- |
| Wikidata public API | Search film entities and retrieve descriptions, country-of-origin claims and publication dates. | Metadata coverage is incomplete; dates may not represent India theatrical release dates. Never use it as booking availability. |

## Booking provider status

| Provider | Public information | Decision |
| --- | --- | --- |
| District | District's MCP page describes personal-use access and invites product developers to contact them about partnerships. | No automated MovieTickHunt integration until written product access is granted. Contact developers@district.in. |
| BookMyShow | No supported public developer API for booking-opening monitoring has been verified. | Request partner access; do not call undocumented endpoints. |
| TMDB | Developer API key can be free for non-commercial projects with attribution; commercial projects require a separate license. | Not enabled by default. The owner must create their own key and confirm the project's non-commercial eligibility before any integration. |

## Provider acceptance checklist

A booking provider may be enabled only when all are true:

1. The provider publishes API documentation or gives written permission.
2. The intended use (public consumer alerts, automated polling, storage and redistribution) is permitted.
3. Access is genuinely free for the expected use and has no usage-based billing or paid fallback.
4. Authentication uses credentials created for MovieTickHunt, never copied from another user.
5. Rate limits, caching, attribution and retention rules are implemented.
6. Provider failures are surfaced as unavailable/stale, never as confirmed booking status.

## Recommended integration sequence

1. Request District and BookMyShow partner access for a read-only movie showtime and booking-status API.
2. If authorized access is unavailable, provide official booking-site links for users to check manually; do not claim automated availability.
3. Use Wikidata only as supplementary metadata.
4. Add an adapter and contract tests for each approved provider.
