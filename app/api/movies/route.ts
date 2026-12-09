import { NextRequest, NextResponse } from "next/server";
import { getMovieSection } from "@/lib/movies/tmdb";
import type { MovieSection } from "@/types";

export const runtime = "nodejs";

const sections: MovieSection[] = ["upcoming", "now_playing", "popular"];

export async function GET(request: NextRequest) {
  const sectionParam = request.nextUrl.searchParams.get("section") ?? "upcoming";
  if (!sections.includes(sectionParam as MovieSection)) {
    return NextResponse.json({ error: "Invalid movie section." }, { status: 400 });
  }

  const pageParam = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const page = Number.isInteger(pageParam) ? Math.min(Math.max(pageParam, 1), 500) : 1;

  try {
    const result = await getMovieSection(sectionParam as MovieSection, page);
    const maxAge = sectionParam === "popular" ? 21600 : 10800;
    return NextResponse.json(
      { ...result, section: sectionParam, source: "TMDB", fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=86400` } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Movie catalogue is temporarily unavailable.";
    const status = message.includes("not configured") ? 503 : message.includes("rate limit") ? 429 : 502;
    return NextResponse.json({ movies: [], error: message, source: "TMDB" }, { status });
  }
}
