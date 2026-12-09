"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { Bell, CalendarDays, MapPin, Pause, Play, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { demoCities } from "@/lib/demo-data";
import type { AlertDateMode, AlertTimePreference, UserAlert } from "@/types";

const STORAGE_KEY = "movietickhunt.alerts.v1";
const CHANGE_EVENT = "movietickhunt:alerts";
const dateLabels: Record<AlertDateMode, string> = {
  premiere: "Premiere", opening_day: "Opening day", weekend: "Opening weekend",
  any: "Any date", custom: "Specific date",
};
const timeLabels: Record<AlertTimePreference, string> = {
  any: "Any time", morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night",
};

function getSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function getServerSnapshot() {
  return "[]";
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}
function parseAlerts(value: string): UserAlert[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed as UserAlert[] : [];
  } catch {
    return [];
  }
}

export function AlertsManager({ initialMovie }: { initialMovie: string }) {
  const alertsJson = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const alerts = useMemo(() => parseAlerts(alertsJson), [alertsJson]);
  const [movie, setMovie] = useState(initialMovie);
  const [city, setCity] = useState("Hyderabad");
  const [theatre, setTheatre] = useState("");
  const [scope, setScope] = useState<"city_wide" | "cinema_specific">("city_wide");
  const [dateMode, setDateMode] = useState<AlertDateMode>("opening_day");
  const [customDate, setCustomDate] = useState("");
  const [timePreference, setTimePreference] = useState<AlertTimePreference>("any");
  const [error, setError] = useState("");
  const activeCount = alerts.filter((item) => item.status === "saved").length;

  function persistAlerts(next: UserAlert[]) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
      setError("");
    } catch {
      setError("Browser storage is unavailable. Your changes could not be saved.");
    }
  }

  function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = movie.trim();
    if (!title) return;
    if (scope === "cinema_specific" && !theatre.trim()) {
      setError("Enter a cinema for a cinema-specific alert.");
      return;
    }
    if (dateMode === "custom" && !customDate) {
      setError("Choose a date for a specific-date alert.");
      return;
    }
    const alert: UserAlert = {
      id: crypto.randomUUID(), movieTitle: title, city,
      theatre: scope === "city_wide" ? "All cinemas" : theatre.trim(), scope, dateMode,
      ...(dateMode === "custom" ? { customDate } : {}),
      timePreference, status: "saved", createdAt: new Date().toISOString(),
    };
    persistAlerts([alert, ...alerts]);
    setMovie("");
    setTheatre("");
    setCustomDate("");
  }

  function toggleAlert(id: string) {
    persistAlerts(alerts.map((item) => item.id === id
      ? { ...item, status: item.status === "saved" ? "paused" : "saved" }
      : item));
  }
  function deleteAlert(id: string) {
    persistAlerts(alerts.filter((item) => item.id !== id));
  }

  return (
    <AppShell>
      <main className="content-wrap">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-2">Stay ahead of the rush</p>
            <h1 className="text-3xl font-bold">My alerts</h1>
            <p className="muted mt-2 text-sm">Save the movies, cities and theatres you want to track.</p>
          </div>
          <span className="rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1.5 text-[10px] text-sky-200">
            {activeCount} saved · {alerts.length - activeCount} paused
          </span>
        </div>
        <div className="mt-7 grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
          <form onSubmit={createAlert} className="panel h-fit p-5">
            <div className="mb-5 flex items-center gap-2">
              <span className="brand-mark h-8 w-8"><Plus size={17}/></span>
              <div><h2 className="font-semibold">Create a watch alert</h2><p className="muted text-[11px]">Your preferences stay in this browser</p></div>
            </div>
            <label className="mb-4 block">
              <span className="mb-2 block text-xs font-medium text-slate-300">Movie name</span>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3">
                <Search size={15} className="muted"/>
                <input required maxLength={120} value={movie} onChange={(event) => setMovie(event.target.value)} placeholder="Enter the exact movie title" className="w-full bg-transparent py-3 text-sm outline-none"/>
              </div>
            </label>
            <label className="mb-4 block">
              <span className="mb-2 block text-xs font-medium text-slate-300">City</span>
              <select value={city} onChange={(event) => setCity(event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-3 py-3 text-sm outline-none">
                {demoCities.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="mb-4 block">
              <span className="mb-2 block text-xs font-medium text-slate-300">Alert coverage</span>
              <select value={scope} onChange={(event) => setScope(event.target.value as "city_wide" | "cinema_specific")} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-3 py-3 text-sm outline-none">
                <option value="city_wide">City-wide · all cinemas</option>
                <option value="cinema_specific">Selected cinema only</option>
              </select>
            </label>
            <label className="mb-4 block">
              <span className="mb-2 block text-xs font-medium text-slate-300">{scope === "city_wide" ? "Cinema (optional)" : "Cinema name"}</span>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3">
                <MapPin size={15} className="muted"/>
                <input maxLength={120} value={theatre} onChange={(event) => setTheatre(event.target.value)} placeholder="Any theatre" className="w-full bg-transparent py-3 text-sm outline-none"/>
              </div>
            </label>
            <div className="mb-4 grid grid-cols-2 gap-3">
              <label>
                <span className="mb-2 block text-xs font-medium text-slate-300">Date preference</span>
                <select value={dateMode} onChange={(event) => setDateMode(event.target.value as AlertDateMode)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-2 py-3 text-xs outline-none">
                  {Object.entries(dateLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-2 block text-xs font-medium text-slate-300">Showtime</span>
                <select value={timePreference} onChange={(event) => setTimePreference(event.target.value as AlertTimePreference)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-2 py-3 text-xs outline-none">
                  {Object.entries(timeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            {dateMode === "custom" && (
              <label className="mb-4 block">
                <span className="mb-2 block text-xs font-medium text-slate-300">Target date</span>
                <input required type="date" min={new Date().toISOString().slice(0, 10)} value={customDate} onChange={(event) => setCustomDate(event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-3 py-3 text-sm outline-none"/>
              </label>
            )}
            <button type="submit" className="primary-button w-full"><Bell size={15}/> Save alert</button>
            {error && <p role="alert" className="mt-3 text-xs text-amber-200">{error}</p>}
            <p className="muted mt-3 text-center text-[10px]">Saved locally only. Live ticket monitoring and notifications are not connected yet.</p>
          </form>
          <section className="panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <div><h2 className="font-semibold">Your watchlist</h2><p className="muted mt-1 text-[11px]">Stored on this device</p></div>
              <Bell size={17} className="text-lime-300"/>
            </div>
            {alerts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 px-4 py-12 text-center">
                <CalendarDays className="mx-auto mb-3 text-slate-500" size={24}/>
                <p className="text-sm font-medium">No saved alerts yet</p>
                <p className="muted mt-2 text-xs">Create your first watch alert using the form.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.map((alert) => (
                  <article key={alert.id} className="rounded-xl border border-white/[.08] bg-white/[.025] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words text-sm font-semibold">{alert.movieTitle}</h3>
                        <p className="muted mt-1 text-[11px]">{alert.city} · {alert.scope === "cinema_specific" ? alert.theatre : alert.scope === "city_wide" ? "All cinemas" : alert.theatre}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] ${alert.status === "saved" ? "bg-lime-300/10 text-lime-200" : "bg-white/10 text-slate-300"}`}>{alert.status === "saved" ? "Saved" : "Paused"}</span>
                    </div>
                    <div className="muted mt-3 flex flex-wrap gap-3 text-[10px]">
                      <span className="flex items-center gap-1"><CalendarDays size={12}/>{dateLabels[alert.dateMode]}{alert.customDate ? ` · ${alert.customDate}` : ""}</span>
                      <span>{timeLabels[alert.timePreference]}</span>
                    </div>
                    <div className="mt-3 flex justify-end gap-2 border-t border-white/[.07] pt-3">
                      <button type="button" onClick={() => toggleAlert(alert.id)} className="secondary-button !px-3 !py-2 text-[10px]" aria-label={alert.status === "saved" ? "Pause alert" : "Resume alert"}>
                        {alert.status === "saved" ? <Pause size={12}/> : <Play size={12}/>} {alert.status === "saved" ? "Pause" : "Resume"}
                      </button>
                      <button type="button" onClick={() => deleteAlert(alert.id)} className="secondary-button !px-3 !py-2 text-[10px] text-rose-200" aria-label="Delete alert"><Trash2 size={12}/> Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="mt-5 rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-3">
              <p className="text-xs font-semibold text-sky-200">Monitoring status</p>
              <p className="muted mt-1 text-[11px] leading-5">These are saved preferences, not active monitors. Booking-provider access must be approved before automated checks can run.</p>
            </div>
          </section>
        </div>
      </main>
    </AppShell>
  );
}