"use client";

import Image from "next/image";
import type { Movie } from "@/types";
import { ArrowUpRight, Bell, Film, Star } from "lucide-react";
import Link from "next/link";

const POSTER_BASE = "https://image.tmdb.org/t/p/w500";

export function MovieCard({ movie }: { movie: Movie }) {
  return (
    <article className="panel overflow-hidden p-2.5">
      <div className="movie-poster" role={movie.posterPath ? undefined : "img"} aria-label={movie.posterPath ? undefined : `Poster unavailable for ${movie.title}`}>
        {movie.posterPath ? (
          <Image
            src={POSTER_BASE + movie.posterPath}
            alt={`${movie.title} poster`}
            fill
            unoptimized
            sizes="(max-width: 600px) 45vw, (max-width: 900px) 28vw, 220px"
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-700 via-slate-900 to-slate-950">
            <Film size={34} className="text-white/35" />
          </div>
        )}
        <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2 py-1 text-[9px] font-medium text-white/85 backdrop-blur">
          <Film size={10} /> {movie.language}
        </div>
        <div className="relative z-10 mt-auto">
          <h3 className="line-clamp-2 text-xl font-bold leading-tight text-white drop-shadow-lg">{movie.title}</h3>
          {movie.releaseDate && <p className="mt-1 text-[10px] text-white/75">{movie.releaseDate}</p>}
        </div>
      </div>
      <div className="px-1 pb-1 pt-3">
        <p className="mb-2 line-clamp-2 min-h-8 text-[11px] text-slate-300">{movie.overview || "No synopsis available."}</p>
        <div className="mb-2 flex min-h-4 flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] text-slate-300">{movie.genres.slice(0, 2).join(" · ") || "Genre not listed"}</span>
          {movie.voteAverage > 0 && <span className="flex items-center gap-1 text-[10px] text-amber-200"><Star size={11} fill="currentColor"/> {movie.voteAverage.toFixed(1)}</span>}
        </div>
        <p className="muted mb-3 text-[11px]">{movie.releaseLabel}</p>
        <div className="flex gap-2">
          <Link href={"/alerts?movie=" + encodeURIComponent(movie.title)} className="secondary-button min-w-0 flex-1 !py-2 text-[11px]">
            <Bell size={13} /> Alert <ArrowUpRight size={12} />
          </Link>
          <a href={movie.sourceUrl} target="_blank" rel="noreferrer" aria-label="Open movie on TMDB" className="secondary-button !px-3 !py-2 text-[11px]">TMDB</a>
        </div>
      </div>
    </article>
  );
}
