import { AppShell } from "@/components/app-shell";
import { MovieBrowser } from "@/components/movie-browser";
import { demoMovies } from "@/lib/demo-data";

export const metadata = { title: "Discover movies" };

export default function MoviesPage() {
  return (
    <AppShell>
      <main className="content-wrap">
        <p className="eyebrow mb-2">Find your next watch</p>
        <h1 className="text-3xl font-bold tracking-tight">Discover movies</h1>
        <p className="muted mt-2 text-sm">Browse titles and create alerts for the movies you do not want to miss.</p>
        <MovieBrowser movies={demoMovies} />
      </main>
    </AppShell>
  );
}
