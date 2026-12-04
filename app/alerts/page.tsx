"use client";

import { useState, type FormEvent } from "react";
import { Bell, CalendarDays, MapPin, Plus, Radio, Search, Send } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { demoAlerts, demoCities } from "@/lib/demo-data";
import type { UserAlert } from "@/types";

export default function AlertsPage() {
  const [movie, setMovie] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [theatre, setTheatre] = useState("");
  const [date, setDate] = useState("Opening day");
  const [time, setTime] = useState("Evening");
  const [created, setCreated] = useState<UserAlert[]>([]);

  function createDemoAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = movie.trim();
    if (!title) return;

    setCreated((items) => [{
      id: `demo-${Date.now()}`,
      movieTitle: title,
      city,
      theatre: theatre.trim() || "Any theatre",
      dateLabel: date,
      timeLabel: time,
      status: "monitoring",
    }, ...items]);
    setMovie("");
  }

  return (
    <AppShell>
      <main className="content-wrap">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="eyebrow mb-2">Stay ahead of the rush</p><h1 className="text-3xl font-bold">My alerts</h1><p className="muted mt-2 text-sm">Choose what to watch and where you want to watch it.</p></div>
          <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1.5 text-[10px] text-amber-200">Demo mode · No live checks</span>
        </div>

        <div className="mt-7 grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
          <form onSubmit={createDemoAlert} className="panel h-fit p-5">
            <div className="mb-5 flex items-center gap-2"><span className="brand-mark h-8 w-8"><Plus size={17}/></span><div><h2 className="font-semibold">Create a booking alert</h2><p className="muted text-[11px]">Set your movie preferences</p></div></div>
            <label className="mb-4 block"><span className="mb-2 block text-xs font-medium text-slate-300">Movie name</span><div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3"><Search size={15} className="muted"/><input required value={movie} onChange={(e) => setMovie(e.target.value)} placeholder="Enter movie title" className="w-full bg-transparent py-3 text-sm outline-none"/></div></label>
            <label className="mb-4 block"><span className="mb-2 block text-xs font-medium text-slate-300">City</span><select value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-3 py-3 text-sm outline-none">{demoCities.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="mb-4 block"><span className="mb-2 block text-xs font-medium text-slate-300">Theatre (optional)</span><div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3"><MapPin size={15} className="muted"/><input value={theatre} onChange={(e) => setTheatre(e.target.value)} placeholder="Any theatre" className="w-full bg-transparent py-3 text-sm outline-none"/></div></label>
            <div className="mb-5 grid grid-cols-2 gap-3">
              <label><span className="mb-2 block text-xs font-medium text-slate-300">Date</span><select value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-2 py-3 text-xs outline-none"><option>Opening day</option><option>Premiere</option><option>Weekend</option><option>Any date</option></select></label>
              <label><span className="mb-2 block text-xs font-medium text-slate-300">Showtime</span><select value={time} onChange={(e) => setTime(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-2 py-3 text-xs outline-none"><option>Any time</option><option>Morning</option><option>Afternoon</option><option>Evening</option><option>Night</option></select></label>
            </div>
            <button type="submit" className="primary-button w-full"><Bell size={15}/> Save demo alert</button>
            <p className="muted mt-3 text-center text-[10px]">Demo only. Alerts are not saved to a server or monitored.</p>
          </form>

          <section className="panel p-5">
            <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">Your alert list</h2><p className="muted mt-1 text-[11px]">Sample data for layout preview</p></div><Bell size={17} className="text-lime-300"/></div>
            <div className="space-y-3">
              {[...created, ...demoAlerts].map((alert) => (
                <article key={alert.id} className="rounded-xl border border-white/[.08] bg-white/[.025] p-4">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{alert.movieTitle}</h3><p className="muted mt-1 text-[11px]">{alert.city} · {alert.theatre}</p></div><span className={`rounded-full px-2 py-1 text-[9px] ${alert.status === "monitoring" ? "bg-lime-300/10 text-lime-200" : "bg-white/10 text-slate-300"}`}>{alert.status === "monitoring" ? "Demo" : "Paused"}</span></div>
                  <div className="muted mt-3 flex flex-wrap gap-3 text-[10px]"><span className="flex items-center gap-1"><CalendarDays size={12}/>{alert.dateLabel}</span><span className="flex items-center gap-1"><Radio size={12}/>{alert.timeLabel}</span></div>
                </article>
              ))}
            </div>
            <div className="mt-5 rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-3"><p className="flex items-center gap-2 text-xs font-semibold text-sky-200"><Send size={14}/> Telegram notifications</p><p className="muted mt-1 text-[11px] leading-5">Telegram connection will be added after the bot token and secure backend configuration are available.</p></div>
          </section>
        </div>
      </main>
    </AppShell>
  );
}
