"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellPlus, ExternalLink, Film, Search } from "lucide-react";
import type { Movie } from "@/types";
import { MovieCard } from "@/components/movie-card";

type SearchResponse = { movies: Movie[]; source?: string; error?: string };

export function MovieBrowser({ movies: initialMovies }: { movies: Movie[] }) {
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState(initialMovies);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/movies/search?q=" + encodeURIComponent(normalized), {
          signal: controller.signal,
        });
        const data = await response.json() as SearchResponse;
        if (!response.ok) throw new Error(data.error ?? "Movie search failed.");
        setMovies(data.movies);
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

  function updateQuery(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      setMovies(initialMovies);
      setError("");
      setSearched(false);
      setLoading(false);
    }
  }

  return (
    <>
      <div className="panel mt-7 flex flex-wrap items-center gap-3 p-3">
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
          <Search size={16} className="muted"/>
          <input aria-label="Search movies" value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Search movie titles (e.g. Indian films)" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"/>
        </label>
        {loading && <span className="muted px-2 text-xs">Searching…</span>}
      </div>

      <div className="mb-4 mt-7 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">{searched ? "Search results" : "Movie catalogue"}</h2>
          <p className="muted mt-1 text-[10px]">Metadata from Wikidata · not live ticket availability</p>
        </div>
        <span className="muted text-xs">{movies.length} titles</span>
      </div>

      {error ? (
        <div role="alert" className="panel px-5 py-8 text-center">
          <p className="text-sm font-medium">Search is temporarily unavailable</p>
          <p className="muted mt-2 text-xs">{error}</p>
        </div>
      ) : movies.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {movies.map((movie) => <MovieCard key={movie.id} movie={movie}/>)}
        </div>
      ) : (
        <div className="panel px-5 py-12 text-center">
          <Film className="mx-auto mb-3 text-slate-500" size={25}/>
          <p className="font-medium">{loading ? "Searching movie metadata…" : searched ? "No verified film matches found" : "Search for a movie to get started"}</p>
          <p className="muted mx-auto mt-2 max-w-md text-xs leading-5">Search uses Wikidata&apos;s public knowledge graph. Coverage and release dates vary; missing details are left blank rather than guessed.</p>
          <Link href={query ? "/alerts?movie=" + encodeURIComponent(query) : "/alerts"} className="primary-button mt-4"><BellPlus size={14}/> Create a watch alert</Link>
        </div>
      )}
      <p className="muted mt-4 text-[11px]">Wikidata is supplementary metadata only. A movie appearing here does not mean tickets are on sale or that its India release date is confirmed.</p>
      <p className="muted mt-1 flex items-center gap-1 text-[10px]"><ExternalLink size={11}/> Data source: Wikidata (CC0); open each movie&apos;s source link on its card.</p>
    </>
  );
}
