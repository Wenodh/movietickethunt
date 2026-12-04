"use client";

import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { MovieCard } from "@/components/movie-card";
import type { Movie } from "@/types";

export function MovieBrowser({ movies }: { movies: Movie[] }) {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("All languages");

  const languages = ["All languages", ...Array.from(new Set(movies.map((movie) => movie.language)))];
  const filteredMovies = movies.filter((movie) => {
    const matchesQuery = movie.title.toLowerCase().includes(query.trim().toLowerCase());
    const matchesLanguage = language === "All languages" || movie.language === language;
    return matchesQuery && matchesLanguage;
  });

  return (
    <>
      <div className="panel mt-7 flex flex-wrap items-center gap-3 p-3">
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
          <Search size={16} className="muted" />
          <input
            aria-label="Search movies"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by movie title"
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
          />
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
          <SlidersHorizontal size={14} className="muted" />
          <select
            aria-label="Filter by language"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="bg-transparent text-xs outline-none"
          >
            {languages.map((item) => <option key={item} className="bg-slate-900">{item}</option>)}
          </select>
        </label>
      </div>

      <div className="mb-4 mt-7 flex items-center justify-between">
        <h2 className="font-semibold">Upcoming and tracked titles</h2>
        <span className="muted text-xs">{filteredMovies.length} {filteredMovies.length === 1 ? "title" : "titles"}</span>
      </div>
      {filteredMovies.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filteredMovies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
        </div>
      ) : (
        <div className="panel px-5 py-12 text-center">
          <p className="font-medium">No matching movies</p>
          <p className="muted mt-2 text-xs">Try another title or language.</p>
        </div>
      )}
      <p className="muted mt-4 text-[11px]">Sample titles are for interface testing only and are not real release announcements. Live catalogue integration is not connected.</p>
    </>
  );
}
