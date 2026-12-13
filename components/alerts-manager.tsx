"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from "react";
import { Bell, BellRing, CalendarDays, Check, Download, MapPin, Pause, Play, Plus, Search, Trash2, Upload } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { demoCities } from "@/lib/demo-data";
import type { AlertDateMode, AlertTimePreference, UserAlert } from "@/types";
type AlertCity = { id: string; name: string; slug: string };
type AlertTheatre = { id: string; name: string; verification_status: "verified" | "needs_review" };

const STORAGE_KEY = "movietickethunt.alerts.v1";
const CHANGE_EVENT = "movietickethunt:alerts";
const dateLabels: Record<AlertDateMode, string> = {
  premiere: "Premiere", opening_day: "Opening day", weekend: "Opening weekend",
  any: "Any date", custom: "Specific date",
};
const timeLabels: Record<AlertTimePreference, string> = {
  any: "Any time", morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night",
};

function getSnapshot() {
  try { return window.localStorage.getItem(STORAGE_KEY) ?? "[]"; }
  catch { return "[]"; }
}
function getServerSnapshot() { return "[]"; }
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
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is UserAlert =>
      item && typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.movieTitle === "string" &&
      typeof item.city === "string" &&
      typeof item.theatre === "string" &&
      ["premiere", "opening_day", "weekend", "any", "custom"].includes(item.dateMode) &&
      ["any", "morning", "afternoon", "evening", "night"].includes(item.timePreference) &&
      ["saved", "paused"].includes(item.status)
    );
  } catch { return []; }
}
function localDateString() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}


const BACKUP_FORMAT = "movietickethunt-watchlist";
const BACKUP_VERSION = 1;
function alertIdentity(item: UserAlert) {
  return [item.movieTitle.trim().toLowerCase(), item.city.trim().toLowerCase(), item.theatre.trim().toLowerCase(), item.dateMode, item.customDate ?? "", item.timePreference].join("|");
}
function isValidAlert(item: unknown): item is UserAlert {
  if (!item || typeof item !== "object") return false;
  const value = item as Partial<UserAlert>;
  return typeof value.id === "string" && value.id.length > 0 &&
    typeof value.movieTitle === "string" && value.movieTitle.trim().length >= 2 && value.movieTitle.length <= 120 &&
    typeof value.city === "string" && value.city.trim().length > 0 &&
    typeof value.theatre === "string" && value.theatre.trim().length > 0 &&
    (value.scope === undefined || value.scope === "city_wide" || value.scope === "cinema_specific") &&
    ["premiere", "opening_day", "weekend", "any", "custom"].includes(value.dateMode ?? "") &&
    (value.dateMode !== "custom" || (typeof value.customDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.customDate))) &&
    ["any", "morning", "afternoon", "evening", "night"].includes(value.timePreference ?? "") &&
    ["saved", "paused"].includes(value.status ?? "") &&
    typeof value.createdAt === "string" && !Number.isNaN(Date.parse(value.createdAt));
}

export function AlertsManager({ initialMovie }: { initialMovie: string }) {
  const alertsJson = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const alerts = useMemo(() => parseAlerts(alertsJson), [alertsJson]);
  const [movie, setMovie] = useState(initialMovie);
  const [city, setCity] = useState("Hyderabad");
  const [cityId, setCityId] = useState("");
  const [cities, setCities] = useState<AlertCity[]>([]);
  const [theatres, setTheatres] = useState<AlertTheatre[]>([]);
  const [theatre, setTheatre] = useState("");
  const [theatreIds, setTheatreIds] = useState<string[]>([]);
  const [cloudStatus, setCloudStatus] = useState<"connecting" | "ready" | "local" | "error">("connecting");
  const [scope, setScope] = useState<"city_wide" | "cinema_specific">("city_wide");
  const [dateMode, setDateMode] = useState<AlertDateMode>("opening_day");
  const [customDate, setCustomDate] = useState("");
  const [timePreference, setTimePreference] = useState<AlertTimePreference>("any");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "saved" | "paused">("all");
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function initializeCloudWatchlist() {
      try {
        const sessionResponse = await fetch("/api/guest/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        if (!sessionResponse.ok) {
          const payload = await sessionResponse.json() as { error?: string };
          throw new Error(payload.error ?? "Guest session setup failed.");
        }

        const [directoryResponse, cloudResponse] = await Promise.all([
          fetch("/api/cinemas", { cache: "no-store" }),
          fetch("/api/alerts", { cache: "no-store" }),
        ]);
        if (!directoryResponse.ok || !cloudResponse.ok) {
          throw new Error("Could not load your cloud watchlist or cinema directory.");
        }

        const directory = await directoryResponse.json() as { cities?: AlertCity[] };
        const cloudPayload = await cloudResponse.json() as { alerts?: UserAlert[] };
        if (cancelled) return;

        const availableCities = directory.cities ?? [];
        const cloudAlerts = cloudPayload.alerts ?? [];
        setCities(availableCities);
        const selectedCity = availableCities.find((item) => item.slug === "hyderabad") ?? availableCities[0];
        if (selectedCity) {
          setCity(selectedCity.name);
          setCityId(selectedCity.id);
        }

        const localAlerts = parseAlerts(getSnapshot());
        const known = new Set(cloudAlerts.map(alertIdentity));
        const merged = [
          ...cloudAlerts,
          ...localAlerts.filter((item) => !known.has(alertIdentity(item))),
        ];
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        window.dispatchEvent(new Event(CHANGE_EVENT));
        setCloudStatus("ready");
      } catch (cause) {
        if (!cancelled) {
          setCloudStatus("error");
          setError(cause instanceof Error
            ? `Cloud watchlist is unavailable: ${cause.message}. You can still save locally.`
            : "Cloud watchlist is unavailable. You can still save locally.");
        }
      }
    }

    void initializeCloudWatchlist();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (cloudStatus !== "ready" || !cityId) return;
    let cancelled = false;
    const selectedCity = cities.find((item) => item.id === cityId);
    if (!selectedCity) return;
    fetch(`/api/cinemas?city=${encodeURIComponent(selectedCity.slug)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load cinemas.");
        return response.json() as Promise<{ theatres?: AlertTheatre[] }>;
      })
      .then((payload) => { if (!cancelled) setTheatres(payload.theatres ?? []); })
      .catch(() => { if (!cancelled) setTheatres([]); });
    return () => { cancelled = true; };
  }, [cloudStatus, cityId, cities]);
  const activeCount = alerts.filter((item) => item.status === "saved").length;
  const visibleAlerts = alerts.filter((item) => {
    const matchesStatus = filter === "all" || item.status === filter;
    const matchesQuery = `${item.movieTitle} ${item.city} ${item.theatre}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesStatus && matchesQuery;
  });

  function persistAlerts(next: UserAlert[]) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
      setError("");
      setNotice("Your watchlist has been updated on this device.");
    } catch {
      setError("Browser storage is unavailable. Your changes could not be saved.");
      setNotice("");
    }
  }

  async function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = movie.trim().replace(/\s+/g, " ");
    if (title.length < 2) { setError("Enter a movie title with at least 2 characters."); return; }
    if (scope === "cinema_specific" && (cloudStatus === "ready" ? theatreIds.length === 0 : !theatre.trim())) {
      setError("Choose at least one cinema for a cinema-specific alert."); return;
    }
    if (scope === "cinema_specific" && theatreIds.length > 20) {
      setError("Choose no more than 20 cinemas."); return;
    }
    if (dateMode === "custom" && (!customDate || customDate < localDateString())) {
      setError("Choose today or a future date."); return;
    }
    const normalizedTheatre = scope === "city_wide"
      ? "All cinemas"
      : cloudStatus === "ready"
        ? theatres.filter((item) => theatreIds.includes(item.id)).map((item) => item.name).join(", ")
        : theatre.trim();
    const duplicate = alerts.some((item) =>
      item.movieTitle.toLowerCase() === title.toLowerCase() &&
      item.city === city && item.theatre.toLowerCase() === normalizedTheatre.toLowerCase() &&
      item.dateMode === dateMode && item.customDate === (dateMode === "custom" ? customDate : undefined) &&
      item.timePreference === timePreference
    );
    if (duplicate) { setError("This watch alert already exists. You can resume it from your watchlist."); return; }

    let cloudId: string | null = null;
    if (cloudStatus === "ready") {
      if (!cityId) {
        setError("Choose an available city before saving this cloud alert.");
        return;
      }
      try {
        const response = await fetch("/api/alerts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            movieTitle: title,
            cityId,
            scope,
            theatreIds: scope === "city_wide" ? [] : theatreIds,
            dateMode,
            ...(dateMode === "custom" ? { customDate } : {}),
            timePreference,
          }),
        });
        const payload = await response.json() as { id?: string; error?: string };
        if (!response.ok || !payload.id) throw new Error(payload.error ?? "Could not save this alert to your cloud watchlist.");
        cloudId = payload.id;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not save this alert to your cloud watchlist.");
        return;
      }
    }

    const alert: UserAlert = {
      id: cloudId ?? crypto.randomUUID(), movieTitle: title, city, theatre: normalizedTheatre, scope, dateMode,
      ...(cloudId ? { cityId, theatreIds: scope === "city_wide" ? [] : theatreIds, cloudSynced: true } : {}),
      ...(dateMode === "custom" ? { customDate } : {}),
      timePreference, status: "saved", createdAt: new Date().toISOString(),
    };
    persistAlerts([alert, ...alerts]);
    setNotice(cloudId
      ? "Watch alert saved to your cloud watchlist."
      : "Watch alert saved on this device only. Cloud sync is not connected.");
    setMovie("");
    setTheatre("");
    setTheatreIds([]);
    setCustomDate("");
  }

  async function toggleAlert(id: string) {
    const current = alerts.find((item) => item.id === id);
    if (!current) return;
    const nextStatus = current.status === "saved" ? "paused" : "saved";
    if (current.cloudSynced) {
      try {
        const response = await fetch("/api/alerts", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status: nextStatus === "saved" ? "active" : "paused" }),
        });
        const payload = await response.json() as { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not update the cloud alert.");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not update the cloud alert.");
        return;
      }
    }
    persistAlerts(alerts.map((item) => item.id === id ? { ...item, status: nextStatus } : item));
    if (current.cloudSynced) setNotice("Cloud watchlist updated.");
  }

  async function deleteAlert(id: string) {
    const current = alerts.find((item) => item.id === id);
    if (current?.cloudSynced) {
      try {
        const response = await fetch("/api/alerts", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        const payload = await response.json() as { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not delete the cloud alert.");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not delete the cloud alert.");
        return;
      }
    }
    persistAlerts(alerts.filter((item) => item.id !== id));
    if (current?.cloudSynced) setNotice("Cloud watch alert deleted.");
  }


  function exportWatchlist() {
    const backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), alerts };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `movietickethunt-watchlist-${localDateString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setError("");
    setNotice(`Backup exported with ${alerts.length} preference(s).`);
  }

  async function importWatchlist(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024) { setError("Backup file is too large (maximum 1 MB)."); return; }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object") throw new Error("Invalid backup.");
      const backup = parsed as { format?: unknown; version?: unknown; alerts?: unknown };
      if (backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION || !Array.isArray(backup.alerts)) {
        throw new Error("This is not a supported MovieTickHunt watchlist backup.");
      }
      if (backup.alerts.length > 500) throw new Error("Backup contains too many preferences (maximum 500).");
      if (!backup.alerts.every(isValidAlert)) throw new Error("Backup contains invalid or unsupported preference data. Nothing was imported.");
      const identities = new Set(alerts.map(alertIdentity));
      const ids = new Set(alerts.map((item) => item.id));
      const additions = (backup.alerts as UserAlert[]).filter((item) => {
        const identity = alertIdentity(item);
        if (identities.has(identity)) return false;
        identities.add(identity);
        return true;
      }).map((item) => {
        const id = ids.has(item.id) ? crypto.randomUUID() : item.id;
        ids.add(id);
        return { ...item, id, cloudSynced: false, cityId: undefined, theatreIds: undefined };
      });
      persistAlerts([...additions, ...alerts]);
      setNotice(`Imported ${additions.length} new preference(s); ${backup.alerts.length - additions.length} duplicate(s) skipped.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this backup file.");
      setNotice("");
    }
  }

  async function testNotification() {
    setError("");
    setNotice("");
    if (!("Notification" in window)) {
      setError("This browser does not support notifications. Your saved watchlist still works.");
      return;
    }
    let permission = Notification.permission;
    if (permission === "default") {
      try { permission = await Notification.requestPermission(); }
      catch { setError("The browser could not request notification permission."); return; }
    }
    if (permission !== "granted") {
      setError("Notifications are blocked. Allow them in your browser or device settings, then try again.");
      return;
    }
    try {
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        await registration.showNotification("MovieTickHunt test", {
          body: "Notifications are enabled on this device. This is only a test—not a booking alert.",
          tag: "movietickethunt-local-test",
        });
      } else {
        new Notification("MovieTickHunt test", {
          body: "Notifications are enabled on this device. This is only a test—not a booking alert.",
          tag: "movietickethunt-local-test",
        });
      }
      setNotice("Test notification sent to this device.");
    } catch {
      setError("The browser could not display a notification. Try again from a supported browser context.");
    }
  }

  return (
    <AppShell>
      <main className="content-wrap">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-2">Stay ahead of the rush</p>
            <h1 className="text-3xl font-bold">My alerts</h1>
            <p className="muted mt-2 max-w-xl text-sm">Build a personal watchlist for movies, cities and cinemas. {cloudStatus === "ready" ? "Your synced alerts are stored securely with this device's anonymous session." : "Your preferences are stored on this device."}</p>
          </div>
          <div className="rounded-xl border border-lime-300/20 bg-lime-300/[.06] px-4 py-2">
            <p className="text-xl font-bold text-lime-200">{activeCount}<span className="muted ml-1 text-xs font-normal">active preferences</span></p>
            <p className="muted text-[10px]">{alerts.length - activeCount} paused · {alerts.length} total</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="stat-card"><BellRing size={18} className="mb-2 text-lime-300"/><p className="text-lg font-bold">{activeCount}</p><p className="muted text-[11px]">Saved and active</p></div>
          <div className="stat-card"><Pause size={18} className="mb-2 text-amber-300"/><p className="text-lg font-bold">{alerts.length - activeCount}</p><p className="muted text-[11px]">Paused preferences</p></div>
          <div className="stat-card col-span-2 sm:col-span-1"><Bell size={18} className="mb-2 text-sky-300"/><p className="text-lg font-bold">{cloudStatus === "ready" ? "Cloud sync" : cloudStatus === "connecting" ? "Connecting…" : "On-device"}</p><p className="muted text-[11px]">{cloudStatus === "ready" ? "Anonymous session" : cloudStatus === "error" ? "Cloud unavailable" : "Local preferences"}</p></div>
        </div>

        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[.9fr_1.1fr]">
          <form onSubmit={createAlert} className="panel h-fit p-5">
            <div className="mb-5 flex items-center gap-3">
              <span className="brand-mark h-9 w-9"><Plus size={18}/></span>
              <div><h2 className="font-semibold">Create a watch alert</h2><p className="muted text-[11px]">Save what you want to keep an eye on</p></div>
            </div>
            <label className="mb-4 block">
              <span className="mb-2 block text-xs font-medium text-slate-300">Movie name</span>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 focus-within:border-lime-300/50">
                <Search size={15} className="muted"/>
                <input required minLength={2} maxLength={120} value={movie} onChange={(event) => setMovie(event.target.value)} placeholder="e.g. Pushpa 3" className="w-full bg-transparent py-3 text-sm outline-none"/>
              </div>
            </label>
            <label className="mb-4 block">
              <span className="mb-2 block text-xs font-medium text-slate-300">City</span>
              <select value={city} onChange={(event) => {
                const value = event.target.value;
                const selected = cities.find((item) => item.name === value);
                setCity(value);
                setCityId(selected?.id ?? "");
                setTheatres([]);
                setTheatre("");
                setTheatreIds([]);
              }} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-3 py-3 text-sm outline-none focus:border-lime-300/50">
                {(cloudStatus === "ready" ? cities.map((item) => item.name) : demoCities).map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <fieldset className="mb-4">
              <legend className="mb-2 text-xs font-medium text-slate-300">Where should we look?</legend>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setScope("city_wide")} className={`rounded-xl border p-3 text-left text-xs transition ${scope === "city_wide" ? "border-lime-300/50 bg-lime-300/10 text-lime-100" : "border-white/10 bg-black/10 text-slate-300"}`}>
                  <MapPin size={15} className="mb-2"/> <span className="block font-semibold">Entire city</span><span className="muted mt-1 block text-[10px]">Any cinema in {city}</span>
                </button>
                <button type="button" onClick={() => setScope("cinema_specific")} className={`rounded-xl border p-3 text-left text-xs transition ${scope === "cinema_specific" ? "border-lime-300/50 bg-lime-300/10 text-lime-100" : "border-white/10 bg-black/10 text-slate-300"}`}>
                  <TicketIcon/> <span className="block font-semibold">Specific cinemas</span><span className="muted mt-1 block text-[10px]">Choose up to 20 venues</span>
                </button>
              </div>
            </fieldset>
            {scope === "cinema_specific" && (
              <label className="mb-4 block">
                <span className="mb-2 block text-xs font-medium text-slate-300">Cinema(s)</span>
                {cloudStatus === "ready" ? (
                  <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#0b101b] p-2">
                    {theatres.map((item) => {
                      const checked = theatreIds.includes(item.id);
                      const limitReached = !checked && theatreIds.length >= 20;
                      return (
                        <label key={item.id} className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-white/[.04] ${limitReached ? "opacity-50" : ""}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={limitReached}
                            onChange={(event) => setTheatreIds((current) => event.target.checked
                              ? [...current, item.id]
                              : current.filter((id) => id !== item.id))}
                            className="accent-lime-300"
                          />
                          <span className="min-w-0 flex-1">{item.name}</span>
                          {item.verification_status === "needs_review" && <span className="text-[9px] text-amber-200">Needs review</span>}
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3">
                    <MapPin size={15} className="muted"/>
                    <input required maxLength={120} value={theatre} onChange={(event) => setTheatre(event.target.value)} placeholder="Enter cinema name" className="w-full bg-transparent py-3 text-sm outline-none"/>
                  </div>
                )}
                {cloudStatus === "ready" && theatres.length === 0 && <p className="muted mt-2 text-[10px]">No cinema records are available for this city yet.</p>}
                {cloudStatus === "ready" && theatres.length > 0 && <p className="muted mt-2 text-[10px]">{theatreIds.length} of 20 cinemas selected. Directory candidates marked “Needs review” are not yet verified.</p>}
              </label>
            )}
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
                <input required type="date" min={localDateString()} value={customDate} onChange={(event) => setCustomDate(event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0b101b] px-3 py-3 text-sm outline-none"/>
              </label>
            )}
            <button type="submit" disabled={cloudStatus === "connecting"} className="primary-button w-full disabled:cursor-wait disabled:opacity-60"><Bell size={15}/> Save watchlist preference</button>
            {error && <p role="alert" className="mt-3 rounded-lg border border-rose-300/20 bg-rose-300/[.06] p-3 text-xs text-rose-200">{error}</p>}
            {notice && <p role="status" className="mt-3 flex items-start gap-2 text-xs text-lime-200"><Check size={14} className="mt-0.5 shrink-0"/>{notice}</p>}
            <p className="muted mt-3 text-center text-[10px] leading-5">This saves a preference only. It does not start ticket monitoring or guarantee an alert.</p>
          </form>

          <section className="panel p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold">Your watchlist</h2><p className="muted mt-1 text-[11px]">{cloudStatus === "ready" ? "Cloud-synced preferences plus any local-only items" : "Manage preferences saved on this device"}</p></div>
              <div className="flex flex-wrap gap-2">
                <input ref={importInputRef} type="file" accept="application/json,.json" onChange={importWatchlist} className="hidden" aria-label="Import watchlist backup"/>
                <button type="button" onClick={exportWatchlist} className="secondary-button !px-3 !py-2 text-[11px]" disabled={alerts.length === 0}><Download size={13}/> Export</button>
                <button type="button" onClick={() => importInputRef.current?.click()} className="secondary-button !px-3 !py-2 text-[11px]"><Upload size={13}/> Import</button>
                <button type="button" onClick={testNotification} className="secondary-button !px-3 !py-2 text-[11px]"><BellRing size={13}/> Test notification</button>
              </div>
            </div>
            <div className="mb-4 flex flex-col gap-2 sm:flex-row">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3">
                <Search size={14} className="muted"/>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search movie, city or cinema" aria-label="Search saved alerts" className="w-full bg-transparent py-2.5 text-xs outline-none"/>
              </div>
              <div className="flex rounded-xl border border-white/10 p-1" aria-label="Filter alerts">
                {(["all", "saved", "paused"] as const).map((value) => <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`rounded-lg px-3 py-1.5 text-[10px] capitalize ${filter === value ? "bg-lime-300/15 text-lime-200" : "text-slate-400"}`}>{value}</button>)}
              </div>
            </div>

            {visibleAlerts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 px-4 py-12 text-center">
                <CalendarDays className="mx-auto mb-3 text-slate-500" size={25}/>
                <p className="text-sm font-medium">{alerts.length === 0 ? "Your watchlist is empty" : "No matching preferences"}</p>
                <p className="muted mx-auto mt-2 max-w-xs text-xs">{alerts.length === 0 ? "Create a watchlist preference to keep your movie plans together." : "Try another search or switch the status filter."}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleAlerts.map((alert) => (
                  <article key={alert.id} className="rounded-xl border border-white/[.08] bg-white/[.025] p-4 transition hover:border-white/20">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words text-sm font-semibold">{alert.movieTitle}</h3>
                        <p className="muted mt-1 flex items-center gap-1 text-[11px]"><MapPin size={11}/>{alert.city} · {alert.scope === "cinema_specific" ? alert.theatre : "All cinemas"}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] ${alert.status === "saved" ? "bg-lime-300/10 text-lime-200" : "bg-white/10 text-slate-300"}`}>{alert.status === "saved" ? "Saved" : "Paused"}</span>
                    </div>
                    <div className="muted mt-3 flex flex-wrap gap-3 text-[10px]">
                      <span className="flex items-center gap-1"><CalendarDays size={12}/>{dateLabels[alert.dateMode]}{alert.customDate ? ` · ${alert.customDate}` : ""}</span>
                      <span>{timeLabels[alert.timePreference]}</span>
                    </div>
                    <div className="mt-3 flex justify-end gap-2 border-t border-white/[.07] pt-3">
                      <button type="button" onClick={() => toggleAlert(alert.id)} className="secondary-button !px-3 !py-2 text-[10px]" aria-label={alert.status === "saved" ? "Pause preference" : "Resume preference"}>
                        {alert.status === "saved" ? <Pause size={12}/> : <Play size={12}/>} {alert.status === "saved" ? "Pause" : "Resume"}
                      </button>
                      <button type="button" onClick={() => deleteAlert(alert.id)} className="secondary-button !px-3 !py-2 text-[10px] text-rose-200" aria-label={`Delete ${alert.movieTitle} preference`}><Trash2 size={12}/> Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="mt-5 rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-3">
              <p className="text-xs font-semibold text-sky-200">What works today?</p>
              <ul className="muted mt-2 space-y-1 text-[11px] leading-5">
                <li>✓ Save, search, pause, resume and delete your preferences.</li>
                <li>✓ Test whether this browser can show a notification.</li>
                <li>○ Automatic booking checks and real booking alerts are not connected yet.</li>
              </ul>
            </div>
          </section>
        </div>
      </main>
    </AppShell>
  );
}

function TicketIcon() {
  return <span className="mb-2 block text-lime-300"><MapPin size={15}/></span>;
}
