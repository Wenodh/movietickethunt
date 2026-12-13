"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell, Clapperboard, Compass, LayoutDashboard, MapPinned, RadioTower, Settings2, Ticket,
} from "lucide-react";

const navigation = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/movies", label: "Discover movies", icon: Compass },
  { href: "/alerts", label: "My alerts", icon: Bell },
  { href: "/cinemas", label: "Cinema directory", icon: MapPinned },
  { href: "/booking-tracker", label: "Booking Tracker", icon: RadioTower },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="mb-10 flex items-center gap-3">
          <span className="brand-mark"><Ticket size={20} strokeWidth={2.6} /></span>
          <span className="brand-copy">
            <span className="block text-[15px] font-bold tracking-tight">MovieTick<span className="text-lime-300">Hunt</span></span>
            <span className="muted mt-0.5 block text-[10px]">INDIA MOVIE ALERTS</span>
          </span>
        </Link>

        <p className="muted mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.16em]">Workspace</p>
        <nav className="flex flex-col gap-1">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link key={href} href={href} className={`nav-link ${active ? "active" : ""}`} title={label}>
                <Icon size={17} />
                <span className="nav-label">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer mt-auto rounded-2xl border border-white/10 bg-white/[.03] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Clapperboard size={15} className="text-lime-300" /> Made for movie fans
          </div>
          <p className="muted text-[11px] leading-5">Track a movie. Pick your cinema. Get notified when booking opens.</p>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-header items-center justify-between border-b border-white/10 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="brand-mark h-8 w-8"><Ticket size={17} /></span>
            <span className="text-sm font-bold">MovieTick<span className="text-lime-300">Hunt</span></span>
          </Link>
          <Link href="/alerts" className="secondary-button !p-2" aria-label="My alerts"><Bell size={17} /></Link>
        </header>
        {children}
      </div>
    </div>
  );
}
