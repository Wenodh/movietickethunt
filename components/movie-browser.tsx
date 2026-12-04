"use client";

import { useState } from "react";
import Link from "next/link";
import { BellPlus, Search } from "lucide-react";
import type { Movie } from "@/types";
import { MovieCard } from "@/components/movie-card";

export function MovieBrowser({ movies }: { movies: Movie[] }) {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("All languages");
  const languages = ["All languages", ...Array.from(new Set(movies.map((movie) => movie.language)))];
  const filteredMovies = movies.filter((movie) =>
    movie.title.toLowerCase().includes(query.trim().toLowerCase()) &&
    (language === "All languages" || movie.language === language)
  );

  return (
    <>
      <div className="panel mt-7 flex flex-wrap items-center gap-3 p-3">
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
          <Search size={16} className="muted"/>
          <input aria-label="Search movies" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a movie title" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"/>
        </label>
        {languages.length > 1 && (
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
            <select aria-label="Filter by language" value={language} onChange={(event) => setLanguage(event.target.value)} className="bg-transparent text-xs outline-none">
              {languages.map((item) => <option key={item} className="bg-slate-900">{item}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="mb-4 mt-7 flex items-center justify-between">
        <h2 className="font-semibold">Movie catalogue</h2>
        <span className="muted text-xs">{filteredMovies.length} titles</span>
      </div>
      {filteredMovies.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filteredMovies.map((movie) => <MovieCard key={movie.id} movie={movie}/>)}
        </div>
      ) : (
        <div className="panel px-5 py-12 text-center">
          <p className="font-medium">{query ? "No matching catalogue entry" : "Live movie catalogue is not connected"}</p>
          <p className="muted mx-auto mt-2 max-w-md text-xs leading-5">We are not showing invented movie titles as real releases. You can still save a watch alert for any movie title.</p>
          <Link href={query ? `/alerts?movie=${encodeURIComponent(query)}` : "/alerts"} className="primary-button mt-4"><BellPlus size={14}/> Create a watch alert</Link>
        </div>
      )}
      <p className="muted mt-4 text-[11px]">Live release dates, posters and booking status will appear only after an authorized data source is connected.</p>
    </>
  );
}