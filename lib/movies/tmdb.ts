import "server-only";
import type { Movie, MovieSection } from "@/types";

const TMDB_API = "https://api.themoviedb.org/3";
const TMDB_WEB = "https://www.themoviedb.org/movie";

// Deduplicates simultaneous cache misses within a warm server instance.
// The Next.js Data Cache below is the persistent cache shared across requests.
const inFlightTmdbRequests = new Map<string, Promise<unknown>>();

type TmdbMovie = {
  id: number;
  title?: string;
  original_title?: string;
  original_language?: string;
  release_date?: string;
  genre_ids?: number[];
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  overview?: string;
};

type TmdbListResponse = {
  page: number;
  total_pages: number;
  total_results: number;
  results: TmdbMovie[];
};

type TmdbGenreResponse = { genres?: Array<{ id: number; name: string }> };

function authHeaders(): HeadersInit {
  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) throw new Error("TMDB_ACCESS_TOKEN is not configured.");
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
}

async function tmdbFetch<T>(
  path: string,
  params: Record<string, string>,
  revalidate: number,
): Promise<T> {
  const url = new URL(TMDB_API + path);
  url.search = new URLSearchParams(params).toString();
  const key = url.toString();

  const existingRequest = inFlightTmdbRequests.get(key);
  if (existingRequest) return existingRequest as Promise<T>;

  const request = (async () => {
    const response = await fetch(url, {
      headers: authHeaders(),
      cache: "force-cache",
      next: { revalidate },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error("TMDB rejected the credentials. Check the API Read Access Token.");
      if (response.status === 429) throw new Error("TMDB rate limit reached. Please try again shortly.");
      throw new Error(`TMDB request failed with status ${response.status}.`);
    }

    return response.json() as Promise<T>;
  })();

  inFlightTmdbRequests.set(key, request);
  try {
    return await request as T;
  } finally {
    if (inFlightTmdbRequests.get(key) === request) {
      inFlightTmdbRequests.delete(key);
    }
  }
}

let genreMapPromise: Promise<Map<number, string>> | undefined;

export async function getGenreMap(): Promise<Map<number, string>> {
  if (!genreMapPromise) {
    genreMapPromise = tmdbFetch<TmdbGenreResponse>(
      "/genre/movie/list",
      { language: "en-US" },
      86400,
    )
      .then((response) => new Map((response.genres ?? []).map((genre) => [genre.id, genre.name])))
      .catch(() => {
        // Do not cache a transient failure forever; the next request can retry.
        genreMapPromise = undefined;
        return new Map<number, string>();
      });
  }
  return genreMapPromise;
}

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export function normalizeTmdbMovie(item: TmdbMovie, genres: Map<number, string>, section: MovieSection): Movie {
  const releaseDate = item.release_date ?? "";
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: item.id,
    title: item.title ?? item.original_title ?? "Untitled movie",
    originalTitle: item.original_title ?? item.title ?? "Untitled movie",
    language: item.original_language ? languageName(item.original_language) : "Not listed",
    languageCode: item.original_language ?? "",
    releaseDate,
    releaseLabel: releaseDate ? `India release: ${releaseDate}` : "India release date not listed",
    genres: (item.genre_ids ?? []).map((id) => genres.get(id)).filter((name): name is string => Boolean(name)),
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
    voteAverage: typeof item.vote_average === "number" ? item.vote_average : 0,
    overview: item.overview ?? "",
    status: section === "upcoming" || (releaseDate && releaseDate >= today) ? "upcoming" : releaseDate ? "released" : "unknown",
    sourceName: "TMDB",
    sourceUrl: `${TMDB_WEB}/${item.id}`,
  };
}

export async function getMovieSection(section: MovieSection, page: number) {
  const endpoint = section === "upcoming"
    ? "/movie/upcoming"
    : section === "now_playing"
      ? "/movie/now_playing"
      : "/movie/popular";

  const response = await tmdbFetch<TmdbListResponse>(
    endpoint,
    { language: "en-US", region: "IN", page: String(page) },
    section === "popular" ? 21600 : 10800,
  );
  const genres = await getGenreMap();

  return {
    movies: (response.results ?? []).map((movie) => normalizeTmdbMovie(movie, genres, section)),
    page: response.page,
    totalPages: Math.min(response.total_pages ?? 1, 500),
    totalResults: response.total_results ?? 0,
  };
}

export async function searchTmdbMovies(query: string, page: number) {
  const normalizedQuery = query.trim().replace(/\s+/g, " ");
  const response = await tmdbFetch<TmdbListResponse>(
    "/search/movie",
    {
      query: normalizedQuery,
      language: "en-US",
      region: "IN",
      page: String(page),
      include_adult: "false",
    },
    3600,
  );
  const genres = await getGenreMap();
  return {
    movies: (response.results ?? []).map((movie) => normalizeTmdbMovie(movie, genres, "popular")),
    page: response.page,
    totalPages: Math.min(response.total_pages ?? 1, 500),
    totalResults: response.total_results ?? 0,
  };
}
