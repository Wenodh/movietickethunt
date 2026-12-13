# 🏛️ Theatre directory and free data sources

Last reviewed: 2026-12-13

## Decision

MovieTickHunt can build its initial theatre directory using OpenStreetMap (OSM) data without a paid API. The first supported import workflow is a **manual, bounded Overpass import that produces reviewable SQL**. It does not query Overpass on every visitor request and does not write directly to production.

The directory is independent from booking availability. OSM can help identify cinema locations; it cannot tell MovieTickHunt whether tickets are on sale.

## Free sources and their roles

| Source | What it can provide | Product decision |
| --- | --- | --- |
| OpenStreetMap | Cinema POIs, names, coordinates and sometimes address/operator tags | Primary import source; ODbL obligations apply |
| Central Bureau of Communication (CBC) Digital Cinema | Theatre/screen names, theatre codes and seating records shown in its public directory | Secondary manual cross-check; do not assume a bulk reuse licence or automated feed |
| Official cinema-chain websites | Current brand names and location confirmation | Manual verification source; follow each site's terms |
| BookMyShow / District | Potential cinema and showtime inventory | No automated use until official access and permission are granted |
| TMDB | Movie metadata | Not a cinema directory or booking-status source |

## OpenStreetMap import

The importer uses Node.js built-in `fetch`; no extra npm package, API key or paid service is needed.

Example for Hyderabad:

```bash
npm run cinemas:import -- --city Hyderabad --state Telangana --bbox 17.20,78.20,17.60,78.70
```

The bounding box format is `south,west,north,east`. Use a city-sized boundary (maximum 1.5 degrees per side). The command:

1. Queries the public Overpass read-only API for `amenity=cinema` and `building=cinema`.
2. Normalizes names, operator/brand, address, coordinates and OSM element IDs.
3. Writes a reviewable SQL seed under `supabase/seeds/`.
4. Marks every new theatre `needs_review`; it does not claim the venue is active or verified.\n5. On re-import, refreshes OSM-sourced names/addresses/coordinates but **preserves existing human verification status and `last_verified_at`**. A source refresh must not silently downgrade a reviewed record.

Review the generated SQL and records before applying them to the Supabase database. Re-imports are idempotent by OSM source ID and preserve human verification fields. Re-run imports periodically and review changes; do not run one request per end user.

### OSM licence and service limits

- OSM data is licensed under the Open Database License (ODbL). Provide visible attribution: **© OpenStreetMap contributors**.
- If you publicly use an adapted/combined OSM database, review the ODbL share-alike obligations for the database.
- Public Overpass instances are community infrastructure with instance-specific fair-use limits. This importer makes a bounded, occasional request; do not schedule frequent bulk imports or use it as a live end-user API.\n- The importer only accepts HTTPS endpoints on a small allowlist of public Overpass hosts, limits response size to 8 MB and caps named results at 5,000. These safeguards reduce accidental misuse and oversized imports; they are not a substitute for respecting each instance's policy.
- For larger or regular imports, use an appropriate regional extract or operate an OSM data service rather than burdening a public Overpass instance.
- OSM coverage and correctness vary. Human verification is mandatory.

References:
- https://www.openstreetmap.org/copyright
- https://wiki.openstreetmap.org/wiki/Overpass_API
- https://operations.osmfoundation.org/policies/api/

## CBC directory

The CBC Digital Cinema page exposes theatre codes, names, city/district and seating details. It is useful as a cross-check, but the page is not a documented live showtime API. Confirm reuse/redistribution rights before bulk importing its records.

Reference: https://cbcindia.gov.in/digital_cinema/

## BookMyShow documentation and access

No official public developer documentation for a third-party movie-showtime/booking-status API has been verified for MovieTickHunt.

- Official contact route: https://in.bookmyshow.com/contactus
- Official support article for partnership enquiries (event listing context): https://support.bookmyshow.com/support/solutions/articles/4000160451-want-to-list-an-event-on-bookmyshow-
- Ask specifically for written approval and documentation covering read-only cinema/showtime/booking-status access, polling, storage, attribution, commercial use and whether the access is free.
- The BookMyShow Partner app is restricted to registered cinema partners; it is not a public developer API.

An unofficial community repository documents observed internal BookMyShow endpoints:
https://github.com/wrap-away/BMS-API-Documentation

**This is not official documentation, not a supported API, and not evidence of permission. Do not integrate its private/internal endpoints.** It is shared only as background material for evaluating what has been reverse-engineered; ask BookMyShow for an approved integration instead.

## Verification workflow

1. Imported records start as `needs_review`.
2. An admin checks the official cinema-chain site or another reliable source.
3. Mark a valid location `verified` and set `last_verified_at`.
4. Mark false/duplicate records `rejected`; mark permanently closed locations `closed`.
5. Keep the original OSM source ID and source URL for traceability.

A verified theatre record means the cinema location has been checked. It does **not** mean its showtimes or booking status are monitored.

## Application directory (implementation in progress)

The application exposes a read-only directory at `/cinemas` and `GET /api/cinemas`.

- The route reads only the public `mth_cities` and `mth_theatres` tables through the Supabase Data API using a publishable/anon key.
- It never uses the service-role key and never exposes provider mappings, showtimes, alert subscriptions or monitoring tables.
- The directory excludes disabled and rejected records. By default it can show both `verified` and `needs_review` records, with a verified-only filter.
- Search is bounded and paginated; public directory responses are cached for five minutes.
- OSM attribution is displayed in the directory UI.
- The database must have MovieTickHunt migrations `0001`–`0005` applied (all tables use the `mth_` prefix). Migration `0004_public_cinema_directory.sql` grants read-only access to enabled cities and reviewable theatres. Migration `0005_mth_data_api_lockdown.sql` explicitly revokes the shared project's default `anon` and `authenticated` table grants from every internal MovieTickHunt table. RLS is enabled on all MovieTickHunt tables; only `mth_cities` and `mth_theatres` are reachable through the public Data API. Only these two prefixed directory tables receive anonymous SELECT grants; all other MovieTickHunt tables remain unavailable to public client roles.
- Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is accepted as a fallback) in local/Vercel environments. These are public client credentials, not secrets. Never put the service-role key in a `NEXT_PUBLIC_` variable.
- If the database or environment variables are absent, the route returns a clear 503 response; it does not fall back to demo or fabricated cinema data.

MovieTickHunt uses the existing Wenodh-Academy Supabase project with isolated `mth_`-prefixed tables. No Academy tables are modified. The cinema directory reads only `mth_cities` and `mth_theatres`. The UI and API are therefore implemented but will remain in setup-required state until the project, migrations and reviewed seed data are in place.

## Booking availability remains a separate integration

Do not infer booking-open from:
- OSM or CBC theatre records;
- TMDB release dates or catalogue status;
- a movie announcement;
- a stale cache;
- a manually saved user preference.

A real booking-open alert requires a fresh result from an authorized booking provider or a documented human verification event, with the source and official booking URL recorded.

## Free-only guardrails

- No Google Places, paid geocoding, paid scraping, proxy rotation or paid data feeds.
- No undocumented BookMyShow or District endpoints.
- No automated scraping of CBC or cinema websites.
- Do not query public Overpass on every page load.
- If a public data source's limits or reuse terms are unclear, pause and verify before using it.


## Initial Hyderabad candidate seed (13 December 2026)

The first bounded Overpass request returned HTTP 502, so it did not produce a complete city extract. To make the directory useful without substituting a paid dataset or scraping a ticketing provider, an initial **17-record candidate seed** was assembled from Mapcarta pages that identify the underlying features as OpenStreetMap `amenity=cinema` nodes.

- Seed file: `supabase/seeds/hyderabad-osm-candidates.sql`.
- All records are inserted as `needs_review`; none is automatically treated as open, currently operating or verified.
- Each record retains its OSM node ID and direct OpenStreetMap object URL.
- This is a **partial candidate set**, not a complete Hyderabad cinema inventory. Some records may be outdated, duplicated or outside the practical Hyderabad service area.
- Before marking a record `verified`, check the OSM object, confirm the venue is still operating, and review its name/address/location. Keep any duplicate or uncertain record in `needs_review` until resolved.
- The full bounded Overpass importer remains the preferred repeatable source when a public instance is available.

Mapcarta references used for the initial candidates: [Prasads Multiplex](https://mapcarta.com/N10789496134), [AAA Cinemas](https://mapcarta.com/N10789422583), [Prashanth Theatre](https://mapcarta.com/N582824405), [Manju Cinema](https://mapcarta.com/N582824598), [Shaam Theatre](https://mapcarta.com/N3249112574), [Galaxy Theatre](https://mapcarta.com/N7243983823), [AMB Cinemas](https://mapcarta.com/N6771713703), [Gokul Theatre](https://mapcarta.com/N10789443671), [Ranga Theatre](https://mapcarta.com/N2742570656), and [PVR Nexus Mall](https://mapcarta.com/N11358156626), [Regal Theatre](https://mapcarta.com/W116015021), [Deepak Theatre](https://mapcarta.com/N677300639), [PVR Next Premia](https://mapcarta.com/N10789488362), and [Suresh Theatre](https://mapcarta.com/W357093875), [INOX Cinema](https://mapcarta.com/N890312487), [Sudarshan 35mm](https://mapcarta.com/W357101987), and [Devi 70mm](https://mapcarta.com/W357102420).

All OSM-derived data remains subject to ODbL attribution and share-alike requirements. Visible attribution is provided in the directory.
