"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BellPlus, Film, Search, SlidersHorizontal, X } from "lucide-react";
import type { Movie, MovieSection } from "@/types";
import { MovieCard } from "@/components/movie-card";

type MovieResponse = {
  movies: Movie[];
  page?: number;
  totalPages?: number;
  totalResults?: number;
  source?: string;
  error?: string;
};

const sections: Array<{ id: MovieSection; label: string; description: string }> = [
  { id: "upcoming", label: "Upcoming", description: "Upcoming releases listed for India" },
  { id: "now_playing", label: "Now playing", description: "Movies currently listed in Indian theatres" },
  { id: "popular", label: "Popular", description: "Popular titles across TMDB" },
];

const languages = [
  ["all", "All languages"], ["te", "Telugu"], ["hi", "Hindi"], ["ta", "Tamil"],
  ["ml", "Malayalam"], ["kn", "Kannada"], ["en", "English"], ["bn", "Bengali"],
  ["mr", "Marathi"], ["pa", "Punjabi"], ["gu", "Gujarati"], ["or", "Odia"],
] as const;

export function MovieBrowser() {
  const [section, setSection] = useState<MovieSection>("upcoming");
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/movies?section=${section}&page=1`, { signal: controller.signal });
        const data = await response.json() as MovieResponse;
        if (!response.ok) throw new Error(data.error ?? "Unable to load the movie catalogue.");
        setMovies(data.movies);
        setPage(data.page ?? 1);
        setTotalPages(data.totalPages ?? 1);
        setTotalResults(data.totalResults ?? data.movies.length);
        setSearched(false);
      } catch (cause) {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Unable to load the movie catalogue.");
        setMovies([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [section]);

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/movies/search?q=" + encodeURIComponent(normalized), { signal: controller.signal });
        const data = await response.json() as MovieResponse;
        if (!response.ok) throw new Error(data.error ?? "Movie search failed.");
        setMovies(data.movies);
        setPage(data.page ?? 1);
        setTotalPages(data.totalPages ?? 1);
        setTotalResults(data.totalResults ?? data.movies.length);
        setSearched(true);
      } catch (cause) {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Movie search failed.");
        setMovies([]);
        setSearched(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const visibleMovies = useMemo(
    () => language === "all" ? movies : movies.filter((movie) => movie.languageCode === language),
    [language, movies],
  );

  async function updateQuery(value: string) {
    const wasSearching = query.trim().length >= 2;
    setQuery(value);
    if (value.trim().length < 2 && wasSearching) {
      setSearched(false);
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/movies?section=${section}&page=1`);
        const data = await response.json() as MovieResponse;
        if (!response.ok) throw new Error(data.error ?? "Unable to load the movie catalogue.");
        setMovies(data.movies);
        setPage(data.page ?? 1);
        setTotalPages(data.totalPages ?? 1);
        setTotalResults(data.totalResults ?? data.movies.length);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to load the movie catalogue.");
        setMovies([]);
      } finally {
        setLoading(false);
      }
    }
  }

  async function loadMore() {
    if (page >= totalPages || loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const url = searched
        ? "/api/movies/search?q=" + encodeURIComponent(query.trim()) + "&page=" + nextPage
        : `/api/movies?section=${section}&page=${nextPage}`;
      const response = await fetch(url);
      const data = await response.json() as MovieResponse;
      if (!response.ok) throw new Error(data.error ?? "Unable to load more movies.");
      setMovies((current) => [...current, ...data.movies]);
      setPage(data.page ?? nextPage);
      setTotalPages(data.totalPages ?? totalPages);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load more movies.");
    } finally {
      setLoadingMore(false);
    }
  }

  function changeSection(nextSection: MovieSection) {
    setQuery("");
    setLanguage("all");
    setSearched(false);
    setSection(nextSection);
    setMovies([]);
  }

  const activeSection = sections.find((item) => item.id === section);

  return (
    <>
      <div className="panel mt-7 space-y-4 p-3 sm:p-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Movie catalogue sections">
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={section === item.id && !searched}
              onClick={() => changeSection(item.id)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${section === item.id && !searched ? "bg-lime-300 text-slate-950" : "border border-white/10 text-slate-300 hover:bg-white/5"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
            <Search size={16} className="muted"/>
            <input aria-label="Search movies" value={query} onChange={(event) => void updateQuery(event.target.value)} placeholder="Search movie titles…" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"/>
            {query && <button type="button" onClick={() => void updateQuery("")} aria-label="Clear search"><X size={15} className="muted"/></button>}
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-slate-300">
            <SlidersHorizontal size={14} className="muted"/>
            <span className="sr-only">Filter by original language</span>
            <select aria-label="Filter by original language" value={language} onChange={(event) => setLanguage(event.target.value)} className="bg-transparent outline-none">
              {languages.map(([value, label]) => <option key={value} value={value} className="bg-slate-900">{label}</option>)}
            </select>
          </label>
          {loading && <span className="muted px-2 text-xs">Loading…</span>}
        </div>
      </div>

      <div className="mb-4 mt-7 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">{searched ? "Search results" : activeSection?.label}</h2>
          <p className="muted mt-1 text-[10px]">{searched ? `Matching titles for “${query.trim()}”` : activeSection?.description} · TMDB metadata, not ticket availability</p>
        </div>
        <span className="muted text-xs">{visibleMovies.length}{language === "all" ? ` of ${totalResults.toLocaleString()} titles` : " matching titles"}</span>
      </div>

      {error ? (
        <div role="alert" className="panel px-5 py-8 text-center">
          <p className="text-sm font-medium">Movie catalogue unavailable</p>
          <p className="muted mt-2 text-xs">{error}</p>
        </div>
      ) : visibleMovies.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visibleMovies.map((movie) => <MovieCard key={movie.id} movie={movie}/>)}
        </div>
      ) : (
        <div className="panel px-5 py-12 text-center">
          <Film className="mx-auto mb-3 text-slate-500" size={25}/>
          <p className="font-medium">{loading ? "Loading movies…" : searched ? "No matching movies found" : language !== "all" ? "No titles in this language on this page" : "No movies found"}</p>
          <p className="muted mx-auto mt-2 max-w-md text-xs leading-5">Movie metadata and release dates are supplied by TMDB. Regional release information can be incomplete and does not confirm ticket availability.</p>
          <Link href={query ? "/alerts?movie=" + encodeURIComponent(query) : "/alerts"} className="primary-button mt-4"><BellPlus size={14}/> Create a watch alert</Link>
        </div>
      )}

      {!error && page < totalPages && movies.length > 0 && (
        <div className="mt-7 text-center">
          <button type="button" onClick={loadMore} disabled={loadingMore} className="secondary-button disabled:opacity-50">
            {loadingMore ? "Loading…" : "Load more movies"}
          </button>
        </div>
      )}
      <div className="muted mt-6 space-y-1 text-[10px] leading-5">
        <p>Release dates are based on TMDB regional metadata. “Now playing” reflects TMDB&apos;s India listing, not verified showtimes at a specific cinema.</p>
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Movie data and images are provided by TMDB. <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="underline">The Movie Database</a>.</p>
      </div>
    </>
  );
}
