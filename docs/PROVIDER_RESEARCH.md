# Movie and ticket-provider research

Last reviewed: 2026-12-04

## Current findings

| Source | What is publicly documented | Product integration decision |
| --- | --- | --- |
| District MCP | District describes its MCP endpoint as a personal-use connection for supported AI apps. | Do not embed it in MovieTickHunt or automate it as a general web-app backend. Ask District for partner/API access. |
| BookMyShow | No supported public developer API for movie availability was verified during this review. | Do not call undocumented endpoints or copy credentials found in public repositories. Request written partner access. |
| Wikidata | Public structured knowledge graph with SPARQL access and no project API key. | Potential supplementary metadata source only; not authoritative for current Indian releases or ticket booking. |
| TMDB | Developer API requires a project-owned API key and is subject to its own terms/attribution rules. | Optional after owner obtains a key and reviews permitted usage. Do not use keys from other repositories. |
| Community GitHub monitors | Some repositories document reverse-engineered booking endpoints and user-specific URL parameters. | Research only. Public code does not grant API permission or transfer its author's access rights. |

## Provider acceptance checklist

A provider may be enabled only when all are true:

1. The provider publishes API documentation or gives written permission.
2. The intended use (public consumer alerts, automated polling, storage and redistribution) is permitted.
3. Access is genuinely free for the expected use and has no usage-based billing or paid fallback.
4. Authentication uses credentials created for MovieTickHunt, never copied from another user.
5. Rate limits, caching, attribution and retention rules are implemented.
6. Provider failures are surfaced as unavailable/stale, never as confirmed booking status.

## Recommended integration sequence

1. Contact District and BookMyShow for partner/developer access.
2. If authorized access is not available, keep provider booking links as user-opened destinations and do not claim automated availability.
3. Add supplementary movie metadata only from sources whose licenses and terms permit the intended use.
4. Add an adapter and contract tests for each approved provider.
