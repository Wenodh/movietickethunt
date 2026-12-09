import { NextRequest, NextResponse } from "next/server";
import { searchTmdbMovies } from "@/lib/movies/tmdb";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const rawQuery = request.nextUrl.searchParams.get("q") ?? "";
  const query = rawQuery.trim().replace(/\s+/g, " ");
  if (query.length < 2 || query.length > 80) {
    return NextResponse.json({ movies: [], error: "Search must be between 2 and 80 characters." }, { status: 400 });
  }

  const pageParam = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const page = Number.isInteger(pageParam) ? Math.min(Math.max(pageParam, 1), 500) : 1;

  try {
    const result = await searchTmdbMovies(query, page);
    return NextResponse.json(
      { ...result, query, source: "TMDB", fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Movie search is temporarily unavailable.";
    const status = message.includes("not configured") ? 503 : message.includes("rate limit") ? 429 : 502;
    return NextResponse.json({ movies: [], error: message, source: "TMDB" }, { status });
  }
}
