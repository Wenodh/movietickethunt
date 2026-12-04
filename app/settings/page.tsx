import { Bell, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AppShell>
      <main className="content-wrap">
        <p className="eyebrow mb-2">Personalize your experience</p>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="muted mt-2 text-sm">Manage your account and notification preferences.</p>
        <div className="mt-7 grid max-w-3xl gap-4">
          <section className="panel flex items-start gap-4 p-5"><span className="brand-mark h-10 w-10"><Bell size={18}/></span><div><h2 className="text-sm font-semibold">Notifications</h2><p className="muted mt-1 text-xs leading-5">Telegram and browser notification preferences will be configured here.</p><span className="mt-3 inline-block rounded-full bg-amber-300/10 px-2.5 py-1 text-[10px] text-amber-200">Not connected</span></div></section>
          <section className="panel flex items-start gap-4 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-300/10 text-sky-200"><Smartphone size={18}/></span><div><h2 className="text-sm font-semibold">Install MovieTickHunt</h2><p className="muted mt-1 text-xs leading-5">Progressive Web App installation will be enabled after the core experience is complete.</p></div></section>
          <section className="panel flex items-start gap-4 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><KeyRound size={18}/></span><div><h2 className="text-sm font-semibold">Account and sign-in</h2><p className="muted mt-1 text-xs leading-5">Supabase authentication will be connected in the backend integration phase.</p></div></section>
          <section className="panel flex items-start gap-4 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300/10 text-lime-200"><ShieldCheck size={18}/></span><div><h2 className="text-sm font-semibold">Privacy and free-only promise</h2><p className="muted mt-1 text-xs leading-5">No paid APIs, automatic upgrades, or billable fallbacks will be introduced.</p></div></section>
        </div>
      </main>
    </AppShell>
  );
}
