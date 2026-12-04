import { NextRequest, NextResponse } from "next/server";

export const revalidate = 3600;

type SearchItem = { id: string; label: string; description?: string; concepturi: string };
type Statement = { mainsnak?: { datavalue?: { value?: unknown } } };
type Entity = { id: string; claims?: Record<string, Statement[]> };
type SearchResponse = { search?: SearchItem[] };
type EntityResponse = { entities?: Record<string, Entity> };

const API = "https://www.wikidata.org/w/api.php";
const FILM_CLASS = "Q11424";
const INDIA = "Q668";
const posterClasses = ["poster-olive", "poster-violet", "poster-blue", "poster-orange"];

function entityId(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const id = (value as { id?: unknown }).id;
  return typeof id === "string" ? id : undefined;
}

function releaseDate(entity: Entity): string | undefined {
  for (const statement of entity.claims?.P577 ?? []) {
    const value = statement.mainsnak?.datavalue?.value as { time?: unknown } | undefined;
    if (typeof value?.time !== "string") continue;
    const match = value.time.match(/^\+?(\d{4,})-(\d{2})-(\d{2})T/);
    if (match) return match[1].padStart(4, "0") + "-" + match[2] + "-" + match[3];
  }
  return undefined;
}

function hasClaim(entity: Entity, property: string, id: string): boolean {
  return (entity.claims?.[property] ?? []).some((statement) =>
    entityId(statement.mainsnak?.datavalue?.value) === id
  );
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 80) {
    return NextResponse.json({ movies: [], error: "Search must be between 2 and 80 characters." }, { status: 400 });
  }

  const searchUrl = new URL(API);
  searchUrl.search = new URLSearchParams({
    action: "wbsearchentities", search: query, language: "en", uselang: "en",
    type: "item", limit: "12", format: "json", origin: "*",
  }).toString();

  try {
    const headers = {
      Accept: "application/json",
      "User-Agent": "MovieTickHunt/0.1 (https://github.com/Wenodh/movietickethunt)",
    };
    const searchResponse = await fetch(searchUrl, {
      headers, next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000),
    });
    if (!searchResponse.ok) throw new Error("Wikidata search failed");
    const searchData = await searchResponse.json() as SearchResponse;
    const items = (searchData.search ?? []).slice(0, 12);
    if (!items.length) return NextResponse.json({ movies: [], source: "Wikidata" });

    const entityUrl = new URL(API);
    entityUrl.search = new URLSearchParams({
      action: "wbgetentities", ids: items.map((item) => item.id).join("|"),
      props: "claims", format: "json", origin: "*",
    }).toString();
    const entityResponse = await fetch(entityUrl, {
      headers, next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000),
    });
    if (!entityResponse.ok) throw new Error("Wikidata entity lookup failed");
    const entityData = await entityResponse.json() as EntityResponse;
    const today = new Date().toISOString().slice(0, 10);

    const movies = items.filter((item) => {
      const entity = entityData.entities?.[item.id];
      return entity ? hasClaim(entity, "P31", FILM_CLASS) : false;
    }).map((item, index) => {
      const entity = entityData.entities?.[item.id];
      const date = entity ? releaseDate(entity) : undefined;
      const indian = entity ? hasClaim(entity, "P495", INDIA) : false;
      return {
        id: item.id,
        title: item.label,
        language: "Not listed",
        industry: indian ? "Indian cinema" : "Film",
        releaseLabel: date ? "Release date: " + date : "Release date not listed",
        releaseDate: date ?? "",
        certification: "Not listed",
        genres: [],
        posterClass: posterClasses[index % posterClasses.length],
        status: !date ? "unknown" as const : date >= today ? "upcoming" as const : "released" as const,
        description: item.description ?? "No description available from Wikidata.",
        sourceName: "Wikidata",
        sourceUrl: item.concepturi,
        countryVerified: indian,
      };
    });

    return NextResponse.json(
      { movies, source: "Wikidata", fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch {
    return NextResponse.json(
      { movies: [], source: "Wikidata", error: "Movie metadata is temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}
