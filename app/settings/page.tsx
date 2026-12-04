"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellRing, CheckCircle2, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { AppShell } from "@/components/app-shell";

const PERMISSION_EVENT = "movietickethunt:notification-permission";

function getPermissionSnapshot(): NotificationPermission | "unsupported" {
  return "Notification" in window ? Notification.permission : "unsupported";
}
function getServerPermissionSnapshot(): NotificationPermission | "unsupported" {
  return "default";
}
function subscribePermission(callback: () => void) {
  window.addEventListener("focus", callback);
  window.addEventListener(PERMISSION_EVENT, callback);
  return () => {
    window.removeEventListener("focus", callback);
    window.removeEventListener(PERMISSION_EVENT, callback);
  };
}

export default function SettingsPage() {
  const permission = useSyncExternalStore(
    subscribePermission,
    getPermissionSnapshot,
    getServerPermissionSnapshot
  );
  const [message, setMessage] = useState("");

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("This browser does not support notifications.");
      return;
    }
    const result = await Notification.requestPermission();
    window.dispatchEvent(new Event(PERMISSION_EVENT));
    if (result === "granted") {
      new Notification("MovieTickHunt notifications enabled", {
        body: "Browser notifications are permitted. Remote booking alerts need an approved monitor and push backend.",
      });
      setMessage("Browser notifications are enabled on this device.");
    } else {
      setMessage(result === "denied" ? "Notifications are blocked in browser settings." : "Notification permission was not granted.");
    }
  }

  function sendTestNotification() {
    if (!("Notification" in window) || Notification.permission !== "granted") {
      setMessage("Enable browser notifications first.");
      return;
    }
    new Notification("MovieTickHunt test notification", {
      body: "Your browser can display notifications. This is a local test, not a live ticket alert.",
    });
    setMessage("Test notification sent to this browser.");
  }

  return (
    <AppShell>
      <main className="content-wrap">
        <p className="eyebrow mb-2">Personalize your experience</p>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="muted mt-2 text-sm">Manage notification permissions and app preferences.</p>
        <div className="mt-7 grid max-w-3xl gap-4">
          <section className="panel p-5">
            <div className="flex items-start gap-4">
              <span className="brand-mark h-10 w-10"><Bell size={18}/></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold">Browser notifications</h2>
                <p className="muted mt-1 text-xs leading-5">Allow this browser to display notifications. This is a local device capability; it does not yet receive background booking updates.</p>
                <p className="mt-3 text-xs">Permission: <span className="font-semibold text-slate-200">{permission}</span></p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={enableNotifications} disabled={permission === "granted" || permission === "unsupported"} className="primary-button disabled:opacity-50"><BellRing size={14}/> Enable notifications</button>
                  <button type="button" onClick={sendTestNotification} disabled={permission !== "granted"} className="secondary-button disabled:opacity-50"><CheckCircle2 size={14}/> Send test</button>
                </div>
                {message && <p role="status" className="mt-3 text-xs text-sky-200">{message}</p>}
              </div>
            </div>
          </section>
          <section className="panel flex items-start gap-4 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-300/10 text-sky-200"><Smartphone size={18}/></span><div><h2 className="text-sm font-semibold">Install MovieTickHunt</h2><p className="muted mt-1 text-xs leading-5">PWA installation and background push will be enabled after a secure subscription backend is available.</p></div></section>
          <section className="panel flex items-start gap-4 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><KeyRound size={18}/></span><div><h2 className="text-sm font-semibold">Account and sync</h2><p className="muted mt-1 text-xs leading-5">Alerts remain on this device. Cross-device sync needs a project-owned database and authentication configuration.</p></div></section>
          <section className="panel flex items-start gap-4 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300/10 text-lime-200"><ShieldCheck size={18}/></span><div><h2 className="text-sm font-semibold">Privacy and free-only promise</h2><p className="muted mt-1 text-xs leading-5">No paid APIs, automatic upgrades, or billable fallbacks will be introduced. Movie metadata search uses the public Wikidata API.</p></div></section>
        </div>
      </main>
    </AppShell>
  );
}
