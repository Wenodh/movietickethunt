import type { Movie } from "@/types";

export type MovieApiResponse = {
  movies: Movie[];
  page?: number;
  totalPages?: number;
  totalResults?: number;
  source?: string;
  error?: string;
};

type CacheEntry = {
  expiresAt: number;
  data: MovieApiResponse;
};

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<MovieApiResponse>>();
const MAX_CACHE_ENTRIES = 100;

function remember(key: string, data: MovieApiResponse, ttlMs: number) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

export async function fetchMovieApi(
  url: string,
  ttlMs: number,
): Promise<MovieApiResponse> {
  const key = url;
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  if (cached) responseCache.delete(key);

  const existingRequest = inFlightRequests.get(key);
  if (existingRequest) return existingRequest;

  const request = (async () => {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    const data = await response.json() as MovieApiResponse;
    if (!response.ok) {
      throw new Error(data.error ?? "The movie service is temporarily unavailable.");
    }
    remember(key, data, ttlMs);
    return data;
  })();

  inFlightRequests.set(key, request);
  try {
    return await request;
  } finally {
    if (inFlightRequests.get(key) === request) {
      inFlightRequests.delete(key);
    }
  }
}
