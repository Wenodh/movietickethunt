"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
type Status = { liveDataEnabled: boolean; message: string };
const operations = [
  ["GETREGIONS", "Discover city and region codes", "/api/booking-tracker/regions"],
  ["GETPREFERREDCINEMAS", "List cinemas for a region", "/api/booking-tracker/cinemas?regionCode=…"],
  ["QUICKBOOK&type=MT", "Discover currently booking movies", "/api/booking-tracker/open-bookings?regionCode=…&type=MT"],
  ["GETSHOWTIMESBYEVENTANDVENUE", "Verify cinema showtimes", "/api/booking-tracker/showtimes?…"],
  ["GETSHOWINFO", "Optional session / seat information", "/api/booking-tracker/seat-info?…"],
];
export function BookingTracker() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function refresh() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/booking-tracker/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Status request failed");
      setStatus(await response.json() as Status);
    } catch { setError("Provider status is temporarily unavailable."); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    let active = true;
    fetch("/api/booking-tracker/status", { cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("Status request failed"); return await response.json() as Status; })
      .then((value) => { if (active) setStatus(value); })
      .catch(() => { if (active) setError("Provider status is temporarily unavailable."); });
    return () => { active = false; };
  }, []);
  return <AppShell><main className="content-wrap">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow mb-2">Booking intelligence</p><h1 className="text-3xl font-bold">Booking Tracker</h1><p className="muted mt-2 max-w-2xl text-sm">Discover cities, cinemas, open-booking movies and verified showtimes.</p></div><button onClick={refresh} disabled={loading} className="secondary-button" type="button">{loading ? "Checking…" : "Refresh status"}</button></div>
    <section className="panel mb-6 p-5 sm:p-7"><span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1.5 text-[10px] font-semibold text-amber-100">PROVIDER ACCESS PENDING</span><h2 className="mt-4 max-w-2xl text-2xl font-bold">Know when tickets become available, not just when a movie releases.</h2><p className="muted mt-3 max-w-2xl text-sm leading-6">All five provider operations have typed server contracts. Live calls and scheduled alerts remain disabled until supported access and written permission are confirmed.</p><div className="mt-5 flex flex-wrap gap-2"><Link href="/movies" className="primary-button">Explore movies</Link><Link href="/alerts" className="secondary-button">Manage watch alerts</Link></div></section>
    <section className="mb-6 grid gap-4 md:grid-cols-3"><article className="panel p-4"><p className="muted text-xs">Live provider</p><p className="mt-2 text-xl font-bold">{status?.liveDataEnabled ? "Connected" : "Not configured"}</p><p className="muted mt-1 text-xs">{status?.message ?? "Checking…"}</p></article><article className="panel p-4"><p className="muted text-xs">Scheduled monitoring</p><p className="mt-2 text-xl font-bold">Disabled</p><p className="muted mt-1 text-xs">No polling worker or automatic alerts run.</p></article><article className="panel p-4"><p className="muted text-xs">Access policy</p><p className="mt-2 text-xl font-bold">Authorization first</p><p className="muted mt-1 text-xs">No undocumented endpoint is called by the app.</p></article></section>
    <section className="panel overflow-hidden"><div className="border-b border-white/10 p-5"><h2 className="font-semibold">Five provider operations</h2><p className="muted mt-1 text-xs">Routes return 503 until an approved provider is registered.</p></div><div className="divide-y divide-white/[.07]">{operations.map(([name,purpose,route]) => <div key={name} className="grid gap-1 px-5 py-3 sm:grid-cols-[1fr_1.2fr_1.3fr] sm:items-center"><code className="text-xs font-semibold text-lime-200">{name}</code><span className="text-xs text-slate-300">{purpose}</span><code className="muted break-all text-[10px]">{route}</code></div>)}</div></section>
    <section className="panel mt-6 p-5"><h2 className="font-semibold">Booking status rules</h2><div className="mt-3 grid gap-3 text-xs sm:grid-cols-2"><p><b>DETECTED:</b> movie appears in the booking feed.</p><p><b>VERIFIED_OPEN:</b> fresh showtime data confirms sessions.</p><p><b>UNKNOWN / STALE:</b> failed or old checks; never trigger an alert.</p><p><b>NOT_DETECTED:</b> only a successful, fresh feed may set this state.</p></div><p className="muted mt-4 border-t border-white/10 pt-3 text-xs">First observation establishes a baseline. Later verified transitions create idempotent booking-open or new-showtime events. {error}</p></section>
  </main></AppShell>;
}
