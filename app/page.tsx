import Link from "next/link";
import { ArrowRight, BellRing, CalendarClock, CircleHelp, MapPin, Plus, RadioTower, TicketCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MovieCard } from "@/components/movie-card";
import { demoAlerts, demoMovies } from "@/lib/demo-data";

export default function HomePage() {
  return (
    <AppShell>
      <main className="content-wrap">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow mb-2">Your movie booking companion</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-[38px]">Never miss the <span className="text-lime-300">first show.</span></h1>
            <p className="muted mt-2 max-w-xl text-sm leading-6">Track upcoming movie bookings across India. Choose your city and cinema, then get an alert when tickets become available.</p>
          </div>
          <Link href="/alerts" className="primary-button"><Plus size={16} /> Create an alert</Link>
        </div>

        <section className="panel relative mb-7 overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-lime-400/10 blur-3xl" />
          <div className="relative grid gap-6 md:grid-cols-[1.3fr_.7fr] md:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-lime-300/20 bg-lime-300/10 px-3 py-1.5 text-[10px] font-semibold text-lime-200">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-300" /> INDIA-FIRST MOVIE ALERTS
              </div>
              <h2 className="max-w-lg text-2xl font-bold leading-tight sm:text-3xl">Your next movie night starts with a notification.</h2>
              <p className="muted mt-3 max-w-lg text-sm leading-6">Create a watch alert in seconds. We are building the monitoring network to help you catch booking openings without constantly checking apps.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/movies" className="primary-button">Explore movies <ArrowRight size={15} /></Link>
                <Link href="/alerts" className="secondary-button">View my alerts</Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="stat-card"><MapPin className="mb-3 text-lime-300" size={19}/><p className="text-2xl font-bold">India</p><p className="muted mt-1 text-[11px]">Initial market</p></div>
              <div className="stat-card"><RadioTower className="mb-3 text-sky-300" size={19}/><p className="text-2xl font-bold">In build</p><p className="muted mt-1 text-[11px]">Monitoring engine</p></div>
              <div className="stat-card"><BellRing className="mb-3 text-amber-300" size={19}/><p className="text-2xl font-bold">Alerts</p><p className="muted mt-1 text-[11px]">Personalized</p></div>
              <div className="stat-card"><TicketCheck className="mb-3 text-violet-300" size={19}/><p className="text-2xl font-bold">Free</p><p className="muted mt-1 text-[11px]">Free-only stack</p></div>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div><p className="eyebrow mb-1">Discover</p><h2 className="text-xl font-bold">Movies to keep an eye on</h2></div>
            <Link href="/movies" className="muted flex items-center gap-1 text-xs hover:text-white">View all <ArrowRight size={13}/></Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {demoMovies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
          </div>
          <p className="muted mt-3 text-[10px]">Demo catalogue only. Live movie data will be connected through an eligible, authorized free source.</p>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
          <div className="panel p-5">
            <div className="mb-4 flex items-center justify-between"><div><p className="eyebrow mb-1">Your watchlist</p><h2 className="text-lg font-bold">Recent alerts</h2></div><Link href="/alerts" className="muted text-xs hover:text-white">Manage alerts</Link></div>
            <div className="space-y-3">
              {demoAlerts.map((alert) => (
                <div key={alert.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-white/[.025] p-3">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{alert.movieTitle}</p><p className="muted mt-1 truncate text-[11px]">{alert.city} · {alert.theatre} · {alert.dateLabel}</p></div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] ${alert.status === "monitoring" ? "bg-lime-300/10 text-lime-200" : "bg-white/10 text-slate-300"}`}>{alert.status === "monitoring" ? "Demo" : "Paused"}</span>
                </div>
              ))}
            </div>
            <p className="muted mt-3 text-[10px]">These are sample alerts stored for interface preview, not active booking monitors.</p>
          </div>
          <div className="panel p-5">
            <div className="mb-3 flex items-center gap-2"><CircleHelp size={17} className="text-lime-300"/><h2 className="text-sm font-bold">How MovieTickHunt works</h2></div>
            <ol className="space-y-4">
              {[
                ["Choose a movie", "Find the movie you want to watch."],
                ["Pick your cinema", "Select your city, theatre and date."],
                ["Get notified", "Receive a Telegram alert when booking opens."],
              ].map(([title, description], index) => <li key={title} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lime-300/10 text-[11px] font-bold text-lime-200">{index + 1}</span><div><p className="text-xs font-semibold">{title}</p><p className="muted mt-1 text-[11px] leading-5">{description}</p></div></li>)}
            </ol>
            <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-[10px] text-slate-400"><CalendarClock size={14}/> Live monitoring is not connected yet.</div>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
