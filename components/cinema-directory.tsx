"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Search, CircleHelp, ExternalLink, LoaderCircle } from "lucide-react";

type City = { id: string; name: string; state_name: string | null; slug: string };
type Theatre = {
  id: string;
  name: string;
  chain_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  verification_status: "needs_review" | "verified";
  source_name: string | null;
  last_verified_at: string | null;
};
type DirectoryResponse = {
  cities?: City[];
  city?: City;
  theatres?: Theatre[];
  page?: number;
  total?: number | null;
  hasMore?: boolean;
  configured?: boolean;
  attribution?: string;
  error?: { message?: string };
};

export function CinemaDirectory() {
  const [cities, setCities] = useState<City[]>([]);
  const [citySlug, setCitySlug] = useState("");
  const [query, setQuery] = useState("");
  const [verification, setVerification] = useState<"all" | "verified">("all");
  const [theatres, setTheatres] = useState<Theatre[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(true);
  const requestVersion = useRef(0);
  const loadMoreController = useRef<AbortController | null>(null);

  function resetDirectoryResults(shouldLoad = Boolean(citySlug)) {
    requestVersion.current += 1;
    loadMoreController.current?.abort();
    loadMoreController.current = null;
    setTheatres([]);
    setTotal(null);
    setHasMore(false);
    setPage(1);
    setLoading(shouldLoad);
    setLoadingMore(false);
    setError("");
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/cinemas", { signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as DirectoryResponse;
        setConfigured(payload.configured !== false);
        if (!response.ok) throw new Error(payload.error?.message ?? "Could not load cities.");
        setCities(payload.cities ?? []);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== "AbortError") setError(reason.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const version = ++requestVersion.current;
    if (!citySlug) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          city: citySlug,
          page: "1",
          verification,
        });
        if (query.trim().length >= 2) params.set("q", query.trim());

        const response = await fetch(`/api/cinemas?${params}`, { signal: controller.signal });
        const payload = (await response.json()) as DirectoryResponse;
        if (requestVersion.current !== version) return;
        setConfigured(payload.configured !== false);
        if (!response.ok) throw new Error(payload.error?.message ?? "Could not load cinemas.");
        setTheatres(payload.theatres ?? []);
        setTotal(payload.total ?? null);
        setHasMore(Boolean(payload.hasMore));
      } catch (reason) {
        if (requestVersion.current === version && reason instanceof Error && reason.name !== "AbortError") {
          setError(reason.message);
        }
      } finally {
        if (requestVersion.current === version && !controller.signal.aborted) setLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [citySlug, query, verification]);

  async function loadMore() {
    if (!citySlug || loadingMore || loadMoreController.current || !hasMore) return;
    const version = requestVersion.current;
    const controller = new AbortController();
    loadMoreController.current = controller;
    const nextPage = page + 1;
    setLoadingMore(true);
    setError("");
    try {
      const params = new URLSearchParams({
        city: citySlug,
        page: String(nextPage),
        verification,
      });
      if (query.trim().length >= 2) params.set("q", query.trim());
      const response = await fetch(`/api/cinemas?${params}`, { signal: controller.signal });
      const payload = (await response.json()) as DirectoryResponse;
      if (version !== requestVersion.current) return;
      if (!response.ok) throw new Error(payload.error?.message ?? "Could not load more cinemas.");
      setTheatres((current) => {
        const known = new Set(current.map((item) => item.id));
        return [...current, ...(payload.theatres ?? []).filter((item) => !known.has(item.id))];
      });
      setPage(nextPage);
      setHasMore(Boolean(payload.hasMore));
      setTotal(payload.total ?? null);
    } catch (reason) {
      if (version === requestVersion.current && !(reason instanceof Error && reason.name === "AbortError")) {
        setError(reason instanceof Error ? reason.message : "Could not load more cinemas.");
      }
    } finally {
      if (loadMoreController.current === controller) loadMoreController.current = null;
      if (version === requestVersion.current) setLoadingMore(false);
    }
  }

  return (
    <main className="content-wrap">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Explore places to watch</p>
          <h1 className="text-3xl font-bold tracking-tight">Cinema directory</h1>
          <p className="muted mt-2 max-w-2xl text-sm leading-6">
            Find cinema locations by city. Directory records are separate from live showtimes and ticket availability.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[.03] px-3 py-2 text-xs text-slate-300">
          <span className="mr-2 inline-block h-2 w-2 rounded-full bg-lime-300" />
          {configured ? "Directory connection ready" : "Database setup required"}
        </div>
      </div>

      <section className="panel mb-6 grid gap-3 p-4 md:grid-cols-[minmax(180px,.8fr)_minmax(220px,1.4fr)_auto] md:items-end">
        <label className="block">
          <span className="muted mb-2 block text-xs font-semibold">City</span>
          <select
            value={citySlug}
            onChange={(event) => {
              resetDirectoryResults(Boolean(event.target.value));
              setCitySlug(event.target.value);
            }}
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm outline-none focus:border-lime-300"
          >
            <option value="">Choose a city</option>
            {cities.map((city) => (
              <option key={city.id} value={city.slug}>{city.name}{city.state_name ? `, ${city.state_name}` : ""}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="muted mb-2 block text-xs font-semibold">Search cinemas</span>
          <span className="relative block">
            <Search size={16} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(event) => {
                resetDirectoryResults();
                setQuery(event.target.value);
              }}
              placeholder="Cinema name, chain or address"
              maxLength={60}
              className="w-full rounded-xl border border-white/10 bg-slate-950 py-3 pl-9 pr-3 text-sm outline-none focus:border-lime-300"
            />
          </span>
        </label>

        <label className="block">
          <span className="muted mb-2 block text-xs font-semibold">Record status</span>
          <select
            value={verification}
            onChange={(event) => {
              resetDirectoryResults();
              setVerification(event.target.value as "all" | "verified");
            }}
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm outline-none focus:border-lime-300"
          >
            <option value="all">All reviewable records</option>
            <option value="verified">Verified only</option>
          </select>
        </label>
      </section>

      {error && (
        <div role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {!citySlug ? (
        <div className="panel grid min-h-56 place-items-center p-8 text-center">
          <div>
            <MapPin size={28} className="mx-auto mb-3 text-lime-300" />
            <h2 className="font-semibold">Choose a city to explore cinemas</h2>
            <p className="muted mt-2 text-sm">Available cities will appear in the selector once the directory database is connected.</p>
          </div>
        </div>
      ) : loading ? (
        <div className="panel flex min-h-48 items-center justify-center gap-3 text-sm text-slate-300">
          <LoaderCircle size={18} className="animate-spin text-lime-300" /> Loading cinema directory…
        </div>
      ) : theatres.length === 0 ? (
        <div className="panel grid min-h-48 place-items-center p-8 text-center">
          <div>
            <CircleHelp size={26} className="mx-auto mb-3 text-slate-400" />
            <h2 className="font-semibold">No cinema records found</h2>
            <p className="muted mt-2 text-sm">Try another search or check back after cinema data has been imported and reviewed.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="muted text-xs">{total === null ? theatres.length : `${total} cinemas`} · {cities.find((item) => item.slug === citySlug)?.name}</p>
            <p className="muted text-[11px]">Review status is shown on every record</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {theatres.map((theatre) => {
              const mapUrl = theatre.latitude !== null && theatre.longitude !== null
                ? `https://www.openstreetmap.org/?mlat=${theatre.latitude}&mlon=${theatre.longitude}#map=17/${theatre.latitude}/${theatre.longitude}`
                : null;
              return (
                <article key={theatre.id} className="panel flex min-h-44 flex-col p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold leading-5">{theatre.name}</h2>
                      {theatre.chain_name && <p className="muted mt-1 text-xs">{theatre.chain_name}</p>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${theatre.verification_status === "verified" ? "bg-lime-300/10 text-lime-200" : "bg-amber-300/10 text-amber-200"}`}>
                      {theatre.verification_status === "verified" ? "Verified" : "Needs review"}
                    </span>
                  </div>
                  <p className="muted flex-1 text-xs leading-5">{theatre.address || "Address not listed"}</p>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <span className="muted text-[10px]">
                      {theatre.last_verified_at ? `Checked ${new Date(theatre.last_verified_at).toLocaleDateString("en-IN")}` : theatre.source_name ? `Source: ${theatre.source_name}` : "Source not listed"}
                    </span>
                    {mapUrl && (
                      <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-lime-200 hover:text-lime-100">
                        Map <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {hasMore && (
            <div className="mt-6 text-center">
              <button type="button" onClick={loadMore} disabled={loadingMore} className="secondary-button disabled:opacity-50">
                {loadingMore ? <LoaderCircle size={15} className="animate-spin" /> : null}
                Load more cinemas
              </button>
            </div>
          )}
        </>
      )}

      <p className="muted mt-8 text-[11px] leading-5">
        Cinema locations are not proof of active operations or ticket availability. Imported OpenStreetMap records remain marked “Needs review” until checked. © OpenStreetMap contributors.
      </p>
    </main>
  );
}
