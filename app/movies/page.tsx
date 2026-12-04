import { Search, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MovieCard } from "@/components/movie-card";
import { demoMovies } from "@/lib/demo-data";

export const metadata = { title: "Discover movies" };

export default function MoviesPage() {
  return (
    <AppShell>
      <main className="content-wrap">
        <p className="eyebrow mb-2">Find your next watch</p>
        <h1 className="text-3xl font-bold tracking-tight">Discover movies</h1>
        <p className="muted mt-2 text-sm">Browse titles and create alerts for the movies you don't want to miss.</p>
        <div className="panel mt-7 flex flex-wrap items-center gap-3 p-3">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
            <Search size={16} className="muted"/>
            <input aria-label="Search movies" placeholder="Search movies (demo UI)" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"/>
          </label>
          <button className="secondary-button"><SlidersHorizontal size={14}/> Filters</button>
        </div>
        <div className="mb-4 mt-7 flex items-center justify-between"><h2 className="font-semibold">Upcoming and tracked titles</h2><span className="muted text-xs">{demoMovies.length} demo titles</span></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {demoMovies.map((movie) => <MovieCard key={movie.id} movie={movie}/>)}
        </div>
        <p className="muted mt-4 text-[11px]">Search and filters are visual placeholders until the movie catalogue source is configured. Sample titles are not real release announcements.</p>
      </main>
    </AppShell>
  );
}
