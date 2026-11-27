import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Play, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { api, type EventRecord } from "./api";
import { useFilters } from "./context";
import { CapabilityWarnings, Empty, ErrorState, ExportButton, Loading, PageHeader } from "./components";

function ChartPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel p-5"><h3 className="mb-4 font-semibold">{title}</h3><div className="h-72">{children}</div></section>;
}

function formatMetric(value: number | null, percent = false) {
  if (value === null) return "Unavailable";
  return percent ? `${value.toFixed(1)}%` : new Intl.NumberFormat().format(value);
}

export function OverviewPage() {
  const { filters } = useFilters();
  const query = useQuery({ queryKey: ["overview", filters], queryFn: () => api.overview(filters) });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const data = query.data;
  if (!data) return <Empty />;
  const cards: Array<[string, string]> = [
    ["Asset views", "assetViews"], ["Asset downloads", "assetDownloads"], ["Unique viewed assets", "uniqueViewedAssets"],
    ["Unique downloaded assets", "uniqueDownloadedAssets"], ["Asset creations", "assetCreations"], ["Asset archives", "assetArchives"],
    ["Asset removals", "assetRemovals"], ["Asset deletions", "assetDeletions"], ["Active users", "activeUsers"],
    ["User logins", "userLogins"], ["Searches", "searchExecutions"], ["Zero-result rate", "zeroResultRate"], ["Collection views", "collectionViews"]
  ];
  const chartData = Object.values(data.timeSeries.reduce<Record<string, Record<string, string | number>>>((acc, item) => {
    const bucket = item.bucket.slice(0, 10);
    acc[bucket] ??= { bucket };
    acc[bucket][item.eventType] = item.count;
    return acc;
  }, {}));
  const series = [...new Set(data.timeSeries.map((item) => item.eventType))];
  return <>
    <PageHeader title="Overview" description="Tenant activity from locally synchronized Bynder analytics." actions={<ExportButton />} />
    <CapabilityWarnings />
    {data.partialDataWarnings.map((warning) => <div key={warning} className="mb-4 rounded-xl bg-amber-100 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{warning}</div>)}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, key]) => {
        const metric = data.metrics[key];
        return <div className="panel p-5" key={key}><p className="text-sm muted">{label}</p><p className={`mt-2 text-2xl font-bold ${!metric?.available ? "text-amber-600" : ""}`}>{formatMetric(metric?.value ?? null, key === "zeroResultRate")}</p>
          {metric?.available && <p className="mt-1 text-xs muted">{metric.changePercent === null ? "No comparable baseline" : `${metric.changePercent >= 0 ? "+" : ""}${metric.changePercent.toFixed(1)}% vs previous period`}</p>}
          {!metric?.available && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{metric?.reason}</p>}</div>;
      })}
    </div>
    <div className="mt-6"><ChartPanel title="Activity over time"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="bucket" /><YAxis /><Tooltip /><Legend />{series.map((name, index) => <Area key={name} type="monotone" dataKey={name} stackId="1" stroke={`hsl(${index * 37 + 180} 70% 45%)`} fill={`hsl(${index * 37 + 180} 70% 55% / .3)`} />)}</AreaChart></ResponsiveContainer></ChartPanel></div>
    <p className="mt-4 text-xs muted">Available range: {data.availableRange.earliest ?? "none"} to {data.availableRange.latest ?? "none"} · Last successful synchronization: {data.lastSuccessfulSync ?? "never"}</p>
  </>;
}

const categoryConfig = {
  assets: ["Asset analytics", "Views, downloads, lifecycle activity, and high-activity assets."],
  users: ["User analytics", "Logins, newly created users, and user-linked activity."],
  collections: ["Collection analytics", "Collection views, ownership context, origins, and viewers."],
  search: ["Search analytics", "Search terms, zero-result behavior, filters, operators, and sort usage."]
} as const;

export function CategoryPage({ category }: { category: keyof typeof categoryConfig }) {
  const { filters } = useFilters();
  const query = useQuery({ queryKey: [category, filters], queryFn: () => api.category(category, filters) });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const data = query.data as { timeSeries?: Array<{ bucket: string; eventType: string; count: number }>; topEntities?: Array<{ _id: string; count: number }>; eventTypes?: Array<{ _id: string; count: number }>; terms?: Array<{ _id: string; count: number }>; zeroResults?: number };
  const ranking = category === "search" ? data.terms : data.topEntities;
  return <>
    <PageHeader title={categoryConfig[category][0]} description={categoryConfig[category][1]} actions={<ExportButton />} />
    <CapabilityWarnings />
    <div className="grid gap-6 xl:grid-cols-2">
      <ChartPanel title="Activity over time"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.timeSeries ?? []}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="bucket" /><YAxis /><Tooltip /><Area dataKey="count" stroke="#0891b2" fill="#0891b244" /></AreaChart></ResponsiveContainer></ChartPanel>
      <ChartPanel title={category === "search" ? "Most common search terms" : "Most active entities"}><ResponsiveContainer width="100%" height="100%"><BarChart data={ranking ?? []} layout="vertical"><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" /><YAxis dataKey="_id" type="category" width={120} /><Tooltip /><Bar dataKey="count" fill="#0891b2" /></BarChart></ResponsiveContainer></ChartPanel>
    </div>
    <section className="panel mt-6 overflow-hidden"><div className="border-b border-slate-200 p-5 font-semibold dark:border-slate-800">Breakdown</div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">{(data.eventTypes ?? ranking ?? []).slice(0, 20).map((item) => <div key={JSON.stringify(item._id)} className="flex justify-between p-4 text-sm"><span>{typeof item._id === "string" ? item._id : JSON.stringify(item._id)}</span><strong>{item.count}</strong></div>)}</div>
    </section>
  </>;
}

export function ConnectionPage() {
  const queryClient = useQueryClient();
  const connection = useQuery({ queryKey: ["connection"], queryFn: api.connection });
  const capabilities = useQuery({ queryKey: ["capabilities"], queryFn: api.capabilities });
  const test = useMutation({ mutationFn: api.testCapabilities, onSuccess: () => void queryClient.invalidateQueries() });
  return <>
    <PageHeader title="Connection and capabilities" description="Verified read-only access for the configured backend token." actions={<button className="button" onClick={() => test.mutate()} disabled={test.isPending}><RefreshCw size={16} />Test connection</button>} />
    <div className="panel mb-6 grid gap-4 p-6 md:grid-cols-3">
      <div><p className="text-sm muted">Domain</p><p className="font-semibold">{String(connection.data?.domain ?? "Not tested")}</p></div>
      <div><p className="text-sm muted">Token validity</p><p className="font-semibold">{connection.data?.tokenValid ? "Valid" : "Unknown or invalid"}</p></div>
      <div><p className="text-sm muted">Detection</p><p className="text-sm">{String(connection.data?.scopesDetectionMethod ?? "")}</p></div>
    </div>
    <div className="panel overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100 dark:bg-slate-800"><tr><th className="p-4">Endpoint</th><th className="p-4">Required scope</th><th className="p-4">Status</th><th className="p-4">Generation</th><th className="p-4">Remediation</th></tr></thead><tbody>{capabilities.data?.map((item) => <tr key={item.key} className="border-t border-slate-100 dark:border-slate-800"><td className="p-4"><strong>{item.name}</strong><div className="muted">{item.path}</div></td><td className="p-4">{item.requiredScope}</td><td className="p-4">{item.status === "accessible" ? <span className="text-emerald-600"><ShieldCheck className="inline" size={16} /> Accessible</span> : <span className="text-amber-600"><XCircle className="inline" size={16} /> {item.httpStatus ?? "Unknown"}</span>}</td><td className="p-4 capitalize">{item.generation}</td><td className="p-4">{item.remediation ?? "—"}</td></tr>)}</tbody></table></div>
  </>;
}

export function EventsPage({ fixedFilter }: { fixedFilter?: { key: "assetId" | "userId" | "collectionId"; value: string } }) {
  const { filters } = useFilters();
  const [page, setPage] = useState(1);
  const queryFilters = { ...filters, ...(fixedFilter ? { [fixedFilter.key]: fixedFilter.value } : {}), page, limit: 50 };
  const query = useQuery({ queryKey: ["events", queryFilters], queryFn: () => api.events(queryFilters) });
  const [expanded, setExpanded] = useState<string>();
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  return <>
    <PageHeader title={fixedFilter ? "Entity activity timeline" : "Event explorer"} description="Raw synchronized events with preserved source fields and resolved local entity names." actions={<ExportButton />} />
    {!query.data?.items.length ? <Empty /> : <div className="panel overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100 dark:bg-slate-800"><tr><th className="p-4">Date</th><th className="p-4">Event</th><th className="p-4">Asset</th><th className="p-4">User</th><th className="p-4">Collection</th><th className="p-4">Source</th></tr></thead><tbody>{query.data?.items.map((event: EventRecord) => <EventRow key={event._id} event={event} names={query.data.names} expanded={expanded === event._id} onToggle={() => setExpanded(expanded === event._id ? undefined : event._id)} />)}</tbody></table></div>}
    <div className="mt-4 flex items-center justify-between"><button className="button-secondary" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span className="text-sm muted">Page {page} · {query.data?.total ?? 0} events</span><button className="button-secondary" disabled={page * 50 >= (query.data?.total ?? 0)} onClick={() => setPage((value) => value + 1)}>Next</button></div>
  </>;
}

function EventRow({ event, names, expanded, onToggle }: { event: EventRecord; names: Record<string, Record<string, string>>; expanded: boolean; onToggle: () => void }) {
  return <><tr className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50" onClick={onToggle}><td className="p-4">{new Date(event.dateTime).toLocaleString()}</td><td className="p-4 font-medium">{event.eventType}</td><td className="p-4">{event.assetId ? names.assets?.[event.assetId] ?? `Unresolved: ${event.assetId}` : "—"}</td><td className="p-4">{event.userId ? names.users?.[event.userId] ?? `Unresolved: ${event.userId}` : "—"}</td><td className="p-4">{event.collectionId ? names.collections?.[event.collectionId] ?? `Unresolved: ${event.collectionId}` : "—"}</td><td className="p-4">{event.endpointSource}</td></tr>{expanded && <tr><td colSpan={6} className="bg-slate-950 p-4 text-xs text-slate-200"><pre className="overflow-auto">{JSON.stringify(event.original, null, 2)}</pre></td></tr>}</>;
}

export function SyncPage() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"initial" | "incremental" | "custom">("incremental");
  const mutation = useMutation({ mutationFn: api.sync, onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["sync"] }) });
  const history = useQuery({ queryKey: ["sync"], queryFn: api.syncHistory, refetchInterval: 3000 });
  return <>
    <PageHeader title="Synchronization" description="Start and monitor local ingestion. These controls can only trigger GET requests to Bynder." />
    <section className="panel mb-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-end"><label className="text-sm font-semibold">Mode<select className="input mt-2 block" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="incremental">Incremental</option><option value="initial">Initial (last 30 days)</option></select></label><button className="button" onClick={() => mutation.mutate({ mode })} disabled={mutation.isPending}><Play size={16} />Start synchronization</button></section>
    <div className="space-y-4">{history.data?.map((run) => <section className="panel p-5" key={run.runId ?? String(run.startedAt)}><div className="flex items-center justify-between"><div><strong className="capitalize">{run.status}</strong><p className="text-xs muted">{new Date(run.startedAt).toLocaleString()}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs dark:bg-slate-800">{run.endpoints?.length ?? 0} endpoints</span></div><div className="mt-4 grid gap-2 md:grid-cols-2">{run.endpoints?.map((endpoint) => <div className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800" key={endpoint.endpoint}><div className="flex justify-between"><strong>{endpoint.endpoint}</strong><span>{endpoint.status}</span></div><p className="mt-2 muted">Pages {endpoint.pagesProcessed} · Inserted {endpoint.eventsInserted} · Duplicates {endpoint.duplicatesSkipped}</p>{endpoint.errorSummary && <p className="mt-2 text-red-600">{endpoint.errorSummary}</p>}</div>)}</div></section>)}</div>
  </>;
}

export function EntityDetailPage({ entityType, id }: { entityType: string; id: string }) {
  const key = entityType === "assets" ? "assetId" : entityType === "users" ? "userId" : "collectionId";
  return <EventsPage fixedFilter={{ key, value: id }} />;
}
