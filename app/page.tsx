import Link from "next/link";
import { ArrowRight, BellRing, CalendarClock, CircleHelp, MapPin, Plus, RadioTower, TicketCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export default function HomePage() {
  return (
    <AppShell>
      <main className="content-wrap">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow mb-2">Your movie booking companion</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-[38px]">Never miss the <span className="text-lime-300">first show.</span></h1>
            <p className="muted mt-2 max-w-xl text-sm leading-6">Save the movies, cities and cinemas you want to watch. We are building verified booking-opening alerts for India.</p>
          </div>
          <Link href="/alerts" className="primary-button"><Plus size={16}/> Create an alert</Link>
        </div>

        <section className="panel relative mb-7 overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-lime-400/10 blur-3xl"/>
          <div className="relative grid gap-6 md:grid-cols-[1.3fr_.7fr] md:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-lime-300/20 bg-lime-300/10 px-3 py-1.5 text-[10px] font-semibold text-lime-200"><span className="h-1.5 w-1.5 rounded-full bg-lime-300"/> INDIA-FIRST MOVIE ALERTS</div>
              <h2 className="max-w-lg text-2xl font-bold leading-tight sm:text-3xl">Your next movie night starts with a notification.</h2>
              <p className="muted mt-3 max-w-lg text-sm leading-6">Create a watch alert now. Once a provider grants authorized access, the monitoring engine can detect booking openings and notify you.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/movies" className="primary-button">Explore movies <ArrowRight size={15}/></Link>
                <Link href="/alerts" className="secondary-button">View my alerts</Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="stat-card"><MapPin className="mb-3 text-lime-300" size={19}/><p className="text-2xl font-bold">India</p><p className="muted mt-1 text-[11px]">Initial market</p></div>
              <div className="stat-card"><RadioTower className="mb-3 text-sky-300" size={19}/><p className="text-2xl font-bold">Pending</p><p className="muted mt-1 text-[11px]">Provider approval</p></div>
              <div className="stat-card"><BellRing className="mb-3 text-amber-300" size={19}/><p className="text-2xl font-bold">Watchlist</p><p className="muted mt-1 text-[11px]">Local alerts</p></div>
              <div className="stat-card"><TicketCheck className="mb-3 text-violet-300" size={19}/><p className="text-2xl font-bold">Free</p><p className="muted mt-1 text-[11px]">Free-only stack</p></div>
            </div>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
          <div className="panel p-5">
            <div className="mb-4 flex items-center justify-between"><div><p className="eyebrow mb-1">Your watchlist</p><h2 className="text-lg font-bold">Getting started</h2></div><Link href="/alerts" className="muted text-xs hover:text-white">Manage alerts</Link></div>
            <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
              <BellRing className="mx-auto mb-3 text-slate-500" size={24}/>
              <p className="text-sm font-medium">Your watchlist starts here</p>
              <p className="muted mt-2 text-xs">Saved alerts are stored locally on the device where you create them.</p>
              <Link href="/alerts" className="primary-button mt-4">Create your first alert</Link>
            </div>
          </div>
          <div className="panel p-5">
            <div className="mb-3 flex items-center gap-2"><CircleHelp size={17} className="text-lime-300"/><h2 className="text-sm font-bold">How it works</h2></div>
            <ol className="space-y-4">
              {[
                ["Choose a movie", "Enter the title you want to track."],
                ["Pick your city", "Choose a city, theatre and preferred date."],
                ["Get notified", "Provider monitoring and notifications will activate after authorized integrations are configured."],
              ].map(([title, description], index) => <li key={title} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lime-300/10 text-[11px] font-bold text-lime-200">{index + 1}</span><div><p className="text-xs font-semibold">{title}</p><p className="muted mt-1 text-[11px] leading-5">{description}</p></div></li>)}
            </ol>
            <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-[10px] text-slate-400"><CalendarClock size={14}/> Live booking checks are not enabled.</div>
          </div>
        </section>
      </main>
    </AppShell>
  );
}