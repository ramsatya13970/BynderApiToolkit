import { useState, type PropsWithChildren, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity, Archive, Boxes, Database, Download, Gauge, Menu, Moon, Search, Settings, Sun, Users, X } from "lucide-react";
import { api } from "./api";
import { useFilters } from "./context";

const nav = [
  ["/", "Overview", Gauge],
  ["/assets", "Assets", Boxes],
  ["/users", "Users", Users],
  ["/search", "Search", Search],
  ["/collections", "Collections", Archive],
  ["/events", "Event explorer", Database],
  ["/sync", "Synchronization", Activity],
  ["/connection", "Connection", Settings]
] as const;

export function Layout({ children }: PropsWithChildren) {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggleTheme = () => {
    document.documentElement.classList.toggle("dark");
    setDark((value) => !value);
  };
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className={`fixed inset-y-0 left-0 z-30 w-72 transform border-r border-slate-200 bg-slate-950 text-slate-100 transition lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-20 items-center justify-between px-6">
          <div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-400">Bynder</p><h1 className="text-lg font-bold">Analytics Dashboard</h1></div>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation"><X /></button>
        </div>
        <nav className="space-y-1 px-3">
          {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === "/"} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${isActive ? "bg-cyan-500/15 text-cyan-300" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}><Icon size={18} />{label}</NavLink>)}
        </nav>
      </aside>
      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 sm:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu /></button>
          <GlobalFilters />
          <button className="button-secondary !p-2" onClick={toggleTheme} aria-label="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </header>
        <main className="p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

function toInputDate(iso: string) { return iso.slice(0, 10); }

export function GlobalFilters() {
  const { filters, setFilters } = useFilters();
  return <div className="hidden items-center gap-2 md:flex">
    <label className="text-xs font-semibold muted">From <input className="input ml-2" type="date" value={toInputDate(filters.from)} onChange={(event) => setFilters({ ...filters, from: new Date(`${event.target.value}T00:00:00.000Z`).toISOString() })} /></label>
    <label className="text-xs font-semibold muted">To <input className="input ml-2" type="date" value={toInputDate(filters.to)} onChange={(event) => setFilters({ ...filters, to: new Date(`${event.target.value}T23:59:59.999Z`).toISOString() })} /></label>
    <select className="input" value={filters.granularity} onChange={(event) => setFilters({ ...filters, granularity: event.target.value as "hour" | "day" | "week" | "month" })}>
      <option value="hour">Hour</option><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
    </select>
  </div>;
}

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h2 className="text-3xl font-bold tracking-tight">{title}</h2><p className="mt-2 muted">{description}</p></div>{actions}</div>;
}

export function Loading() { return <div className="panel p-10 text-center muted">Loading synchronized analytics…</div>; }
export function ErrorState({ error }: { error: Error }) { return <div className="panel border-red-300 p-6 text-red-700 dark:text-red-300">{error.message}</div>; }
export function Empty({ text = "No synchronized data is available for this selection." }: { text?: string }) { return <div className="panel p-10 text-center muted">{text}</div>; }

export function CapabilityWarnings() {
  const query = useQuery({ queryKey: ["capabilities"], queryFn: api.capabilities });
  const missing = query.data?.filter((item) => item.status === "inaccessible" && item.key !== "historicalCsv") ?? [];
  if (!missing.length) return null;
  return <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
    <strong>Partial data:</strong> {missing.length} endpoint{missing.length === 1 ? "" : "s"} unavailable. Dashboard values backed by those endpoints are shown as unavailable, not zero.
  </div>;
}

export function ExportButton() {
  const { filters } = useFilters();
  const href = `/api/export.csv?${new URLSearchParams({ ...filters, granularity: filters.granularity ?? "day", page: "1", limit: "500", sort: "desc" } as Record<string, string>)}`;
  return <a className="button-secondary" href={href}><Download size={16} />CSV export</a>;
}
