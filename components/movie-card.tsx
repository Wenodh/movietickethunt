import type { Movie } from "@/types";
import { ArrowUpRight, Bell, ExternalLink, Film } from "lucide-react";
import Link from "next/link";

const gradients: Record<string, string> = {
  "poster-olive": "linear-gradient(145deg,#536b34,#172319 62%,#101522)",
  "poster-violet": "linear-gradient(145deg,#67458b,#271d45 62%,#101522)",
  "poster-blue": "linear-gradient(145deg,#286b83,#142b49 62%,#101522)",
  "poster-orange": "linear-gradient(145deg,#a85c31,#472b29 62%,#101522)",
};

export function MovieCard({ movie }: { movie: Movie }) {
  return (
    <article className="panel overflow-hidden p-2.5">
      <div className="movie-poster" style={{ "--poster-gradient": gradients[movie.posterClass] } as React.CSSProperties}>
        <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2 py-1 text-[9px] font-medium text-white/80 backdrop-blur">
          <Film size={10} /> {movie.industry}
        </div>
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-white/60">{movie.status === "upcoming" ? "Upcoming (metadata)" : movie.status === "released" ? "Released (metadata)" : "Release date unknown"}</div>
        <h3 className="max-w-[190px] text-xl font-bold leading-tight text-white">{movie.title}</h3>
      </div>
      <div className="px-1 pb-1 pt-3">
        <p className="mb-2 line-clamp-2 min-h-8 text-[11px] text-slate-300">{movie.description || "No synopsis available."}</p>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-200">{movie.language}</span>
          <span className="muted text-[10px]">{movie.certification}</span>
        </div>
        <p className="muted mb-3 text-[11px]">{movie.releaseLabel}</p>
        <div className="flex gap-2">
          <Link href={"/alerts?movie=" + encodeURIComponent(movie.title)} className="secondary-button min-w-0 flex-1 !py-2 text-[11px]">
            <Bell size={13} /> Alert <ArrowUpRight size={12} />
          </Link>
          {movie.sourceUrl && <a href={movie.sourceUrl} target="_blank" rel="noreferrer" aria-label="Open movie data source" className="secondary-button !px-3 !py-2"><ExternalLink size={13}/></a>}
        </div>
      </div>
    </article>
  );
}
