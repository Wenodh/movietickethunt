import { AppShell } from "@/components/app-shell";
import { MovieBrowser } from "@/components/movie-browser";

export const metadata = { title: "Discover movies" };

export default function MoviesPage() {
  return (
    <AppShell>
      <main className="content-wrap">
        <p className="eyebrow mb-2">Find your next watch</p>
        <h1 className="text-3xl font-bold tracking-tight">Discover movies</h1>
        <p className="muted mt-2 text-sm">Explore upcoming, now-playing and popular movies listed for India.</p>
        <MovieBrowser/>
      </main>
    </AppShell>
  );
}
