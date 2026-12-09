# 🔎 Movie and ticket-provider research

Last reviewed: 2026-12-10

## 1. Decision summary

- **TMDB:** use for movie discovery metadata only, subject to its API terms and licensing.
- **District / BookMyShow:** no automated integration until supported access and the intended use are explicitly authorized.
- **Fallback:** provide a clearly labeled official provider link for manual checking. Do not infer ticket availability from catalogue metadata.

## 2. Catalogue sources

| Source | Intended use | Decision / limitation |
| --- | --- | --- |
| TMDB API | Upcoming, now-playing, popular, title search, genres and poster metadata | Current primary catalogue. Non-commercial free API terms and attribution apply; commercial use needs separate permission. |
| Wikidata | Potential supplementary open metadata | Coverage and release-date completeness vary; not the current primary catalogue. |

### TMDB implementation

- Server-side requests use the API Read Access Token as a Bearer credential.
- `TMDB_API_KEY` is retained for endpoints that specifically require a v3 key; the current catalogue uses `TMDB_ACCESS_TOKEN`.
- The current API requests use `region=IN`, `language=en-US`, and exclude adult search results.
- Provider credentials must be created and owned by the project owner.
- Neither credential may be exposed through a `NEXT_PUBLIC_` variable or browser bundle.

### Data interpretation

TMDB's regional upcoming/now-playing results are release metadata, not a verified schedule for a particular cinema. A result does not prove:
- A screening exists in the user's city.
- Tickets are available.
- Booking has opened or will open at a particular time.
- The date is final or applies to every language/market.

Do not use TMDB status, release dates or popularity as booking-status signals.

## 3. Booking-provider research

| Provider | Public information reviewed | Current decision |
| --- | --- | --- |
| District | Public developer/MCP information describes personal-use access and directs product developers to discuss partnerships. | No MovieTickHunt automation until written product access is granted. Contact the provider through its official developer channel. |
| BookMyShow | No supported public developer API for third-party booking-opening monitoring has been verified. Official contact and partnership routes are public; partner tooling is restricted to registered partners. | Request written partner access; do not call undocumented endpoints. |

This is a project research snapshot, not a claim that these providers will never offer public APIs. Re-check official documentation and terms before implementation.

### BookMyShow access links

- [Official BookMyShow contact form](https://in.bookmyshow.com/contactus)
- [Official support: partnership / listing enquiry](https://support.bookmyshow.com/support/solutions/articles/4000160451-want-to-list-an-event-on-bookmyshow-)
- [BookMyShow Partner app](https://play.google.com/store/apps/details?id=com.bookmyshow.partner) — access is restricted to registered partners; it is not a public developer API.
- [Unofficial community notes about observed internal endpoints](https://github.com/wrap-away/BMS-API-Documentation) — **not official documentation, not a supported API and not permission to integrate**.

The community document describes a historical request flow:
1. `GETREGIONS` — region/city list.
2. `GETPREFERREDCINEMAS` — cinema list using a region cookie.
3. `QUICKBOOK&type=MT` — movies with open booking in a region.
4. `GETSHOWTIMESBYEVENTANDVENUE` — showtimes for a movie, venue and date.
5. `GETSHOWINFO` — session/seat information.

These are reverse-engineered endpoint names and parameter conventions from an old document. They are **not verified as current**, supported, stable, or authorized for third-party use. A successful HTTP response only proves that a server returned a response at that moment; it does not establish permission, commercial-use rights, data accuracy, uptime, or an SLA.

#### Manual compatibility probe (developer-only)

A one-shot diagnostic script is included to help a developer determine whether the historical endpoints still respond:

```bash
npm run bookmyshow:check -- regions
npm run bookmyshow:check -- cinemas --region-code=REGION_CODE --region-name=REGION_NAME
npm run bookmyshow:check -- open-movies --region-code=REGION_CODE --region-name=REGION_NAME
npm run bookmyshow:check -- showtimes --region-code=REGION_CODE --region-name=REGION_NAME --venue-code=VENUE_CODE --event-code=EVENT_CODE --date=YYYY-MM-DD
```

Probe safeguards:
- One request per command; no polling, retry loop, scheduler, database write or alert delivery.
- Fixed BookMyShow host; no arbitrary URL input.
- Eight-second timeout and JSON-only response handling.
- No cookies or credentials are copied from another user, browser session or repository. The region cookie format is the historical public example and is supplied only for this manual diagnostic.
- Output is a small response-shape sample for local inspection; do not commit response dumps or user/session data.
- The script is not imported by Next.js routes and must not be deployed as a public endpoint.

**Do not promote this probe into an application integration.** Before any production use, obtain written confirmation from BookMyShow that the exact API, automated polling, data storage, display, and consumer alerts are permitted. If that is not granted, remove/leave the probe unused and keep the provider disabled.

Ask BookMyShow whether it offers a genuinely free, authorized read-only API for cinema locations, movie/showtime data and booking status, including written permission for automated polling, storage, display and consumer alerts.

## 4. Provider acceptance checklist

A provider may be enabled only when every item is satisfied:

1. **Authorization:** official public API documentation or written permission covers the exact integration.
2. **Purpose:** consumer alerts, automated polling, storage, display and redistribution are permitted.
3. **Economics:** access is genuinely free for the expected volume and business model; no metered billing, paid fallback or surprise upgrade is required.
4. **Credentials:** credentials are created for MovieTickHunt and stored server-side.
5. **Limits:** request quotas, concurrency, retry rules and rate-limit responses are documented.
6. **Freshness:** provider timestamps and stale-data thresholds are understood.
7. **Attribution:** required logos, links and notices are displayed.
8. **Retention:** data retention and deletion obligations are implemented.
9. **Failure behavior:** provider errors or stale data become `unknown` / unavailable, never confirmed booking-open.
10. **Tests:** adapter contract, validation, error and rate-limit tests exist.

## 5. Theatre directory sources

- OpenStreetMap is the primary free source for cinema points of interest. See [Theatre data](THEATRE_DATA.md) for the bounded import script, ODbL attribution and human-verification workflow.
- The Central Bureau of Communication [Digital Cinema directory](https://cbcindia.gov.in/digital_cinema/) is a secondary manual cross-check. Do not assume it provides a documented API or unrestricted bulk-reuse rights.
- Theatre location data is not showtime or booking-availability data.

## 6. Recommended integration sequence

1. Keep TMDB for discovery metadata, after licensing eligibility is confirmed.
2. Ask District and BookMyShow for approved read-only showtime and booking-status access.
3. If authorized free access is unavailable, keep automated monitoring disabled and link users to official booking pages for manual checks.
4. Implement each approved provider behind a server-side adapter with contract tests.
5. Add scheduled polling only after a durable, authorized provider adapter and a genuinely free, reliable execution option are available.

## 7. Official references

- [TMDB API authentication](https://developer.themoviedb.org/docs/authentication-application)
- [TMDB region support](https://developer.themoviedb.org/docs/region-support)
- [TMDB API FAQ and commercial licensing](https://developer.themoviedb.org/docs/faq)
- [TMDB logos and attribution](https://www.themoviedb.org/about/logos-attribution)
- [District developer information](https://developers.district.in/)

Always re-check official terms, documentation and pricing at the time of integration. Do not treat old research or another developer's credentials as permission.


## Historical BookMyShow endpoint mapping (research only)

The old community notes list GETREGIONS, GETPREFERREDCINEMAS, QUICKBOOK&type=MT, GETSHOWTIMESBYEVENTANDVENUE and GETSHOWINFO. MovieTickHunt now has typed application contracts for these five operations, but no live adapter. QUICKBOOK indicates a title appeared in a successful feed; it does not reveal when booking opened or prove every cinema has tickets. A fresh showtime response is needed for cinema/date verification. Missing data after a failed or stale check is UNKNOWN/STALE, never NOT_DETECTED. The historical notes are reverse-engineered, not official documentation or permission. Written approval must cover polling, storage, display, attribution, retention, commercial use and consumer alerts.
