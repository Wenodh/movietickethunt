import "server-only";

type City = {
  id: string;
  name: string;
  state_name: string | null;
  slug: string;
};

type Theatre = {
  id: string;
  city_id: string;
  name: string;
  chain_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  verification_status: "needs_review" | "verified";
  source_name: string | null;
  source_url: string | null;
  last_verified_at: string | null;
};

const PAGE_SIZE = 24;
const CACHE_SECONDS = 300;

function getSupabaseConfig() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!rawUrl || !apiKey) return null;

  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return null;
    return { restUrl: new URL("/rest/v1/", url).toString(), apiKey };
  } catch {
    return null;
  }
}

async function readTable<T>(
  restUrl: string,
  apiKey: string,
  table: string,
  params: URLSearchParams,
  range?: { from: number; to: number },
): Promise<{ data: T[]; contentRange: string | null }> {
  const url = new URL(table, restUrl);
  url.search = params.toString();

  const headers: Record<string, string> = {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };
  if (range) headers.Range = `${range.from}-${range.to}`;
  if (range) headers.Prefer = "count=exact";

  const response = await fetch(url, {
    headers,
    next: { revalidate: CACHE_SECONDS },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    // Never send upstream response bodies or credentials to the browser.
    throw new Error(`Cinema directory query failed (${response.status}).`);
  }

  return {
    data: (await response.json()) as T[],
    contentRange: response.headers.get("content-range"),
  };
}

function parseTotal(contentRange: string | null): number | null {
  if (!contentRange) return null;
  const total = contentRange.split("/")[1];
  if (!total || total === "*") return null;
  const parsed = Number(total);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export async function GET(request: Request) {
  const config = getSupabaseConfig();
  if (!config) {
    return Response.json(
      {
        error: {
          code: "CINEMA_DIRECTORY_NOT_CONFIGURED",
          message: "The cinema directory database is not configured yet.",
        },
        configured: false,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const citySlug = (searchParams.get("city") ?? "").trim().toLowerCase();
  const rawQuery = (searchParams.get("q") ?? "").trim();
  const unsafeFilterChars = new Set([",", ".", ":", "(", ")", "[", "]", '"', "!", "*", "%", "_", String.fromCharCode(92)]);
  const query = Array.from(rawQuery)
    .filter((character) => !unsafeFilterChars.has(character))
    .join("")
    .trim()
    .slice(0, 60);
  const requestedPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 1000)
    : 1;
  const verification = searchParams.get("verification") === "verified" ? "verified" : "all";

  try {
    const cityParams = new URLSearchParams({
      select: "id,name,state_name,slug",
      is_enabled: "eq.true",
      order: "name.asc",
    });
    const { data: cities } = await readTable<City>(
      config.restUrl,
      config.apiKey,
      "mth_cities",
      cityParams,
    );

    if (!citySlug) {
      return Response.json(
        { cities, theatres: [], page: 1, pageSize: PAGE_SIZE, total: 0, hasMore: false, configured: true },
        { headers: { "Cache-Control": `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=60` } },
      );
    }

    const city = cities.find((item) => item.slug.toLowerCase() === citySlug);
    if (!city) {
      return Response.json(
        { error: { code: "CITY_NOT_FOUND", message: "That city is not available in the cinema directory." }, cities },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const theatreParams = new URLSearchParams({
      select: "id,city_id,name,chain_name,address,latitude,longitude,verification_status,source_name,source_url,last_verified_at",
      city_id: `eq.${city.id}`,
      is_enabled: "eq.true",
      verification_status: verification === "verified"
        ? "eq.verified"
        : "in.(verified,needs_review)",
      order: "name.asc",
    });

    if (query.length >= 2) {
      const safeQuery = query;
      if (safeQuery.length >= 2) {
        theatreParams.set(
          "or",
          `(name.ilike.*${safeQuery}*,chain_name.ilike.*${safeQuery}*,address.ilike.*${safeQuery}*)`,
        );
      }
    }

    const from = (page - 1) * PAGE_SIZE;
    const { data: theatres, contentRange } = await readTable<Theatre>(
      config.restUrl,
      config.apiKey,
      "mth_theatres",
      theatreParams,
      { from, to: from + PAGE_SIZE - 1 },
    );
    const total = parseTotal(contentRange);

    return Response.json(
      {
        city,
        cities,
        theatres,
        page,
        pageSize: PAGE_SIZE,
        total,
        hasMore: total === null ? theatres.length === PAGE_SIZE : from + theatres.length < total,
        configured: true,
        attribution: "© OpenStreetMap contributors",
      },
      { headers: { "Cache-Control": `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=60` } },
    );
  } catch (error) {
    console.error("Cinema directory request failed:", error);
    return Response.json(
      {
        error: {
          code: "CINEMA_DIRECTORY_UNAVAILABLE",
          message: "The cinema directory is temporarily unavailable. Please try again.",
        },
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
