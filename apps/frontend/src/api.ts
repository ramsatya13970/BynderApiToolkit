import type { Capability, DashboardFilters, OverviewResponse, SyncProgress, SyncRequest } from "@bynder/shared-types";

const API = import.meta.env.VITE_API_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: response.statusText })) as { error?: string };
    throw new Error(body.error ?? "Request failed");
  }
  return response.json() as Promise<T>;
}

export function queryString(filters: object) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters as Record<string, unknown>)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export const api = {
  connection: () => request<Record<string, unknown>>("/api/connection"),
  capabilities: () => request<Capability[]>("/api/capabilities"),
  testCapabilities: () => request<Capability[]>("/api/capabilities/test", { method: "POST" }),
  overview: (filters: DashboardFilters) => request<OverviewResponse>(`/api/analytics/overview?${queryString(filters)}`),
  category: (category: string, filters: DashboardFilters) => request<Record<string, unknown>>(`/api/analytics/${category}?${queryString(filters)}`),
  events: (filters: DashboardFilters & { page: number; limit: number }) => request<{ items: EventRecord[]; total: number; names: Record<string, Record<string, string>> }>(`/api/events?${queryString(filters)}`),
  syncHistory: () => request<SyncProgress[]>("/api/sync"),
  sync: (payload: SyncRequest) => request<{ runId: string }>("/api/sync", { method: "POST", body: JSON.stringify(payload) }),
  cancelSync: (id: string) => request(`/api/sync/${id}/cancel`, { method: "POST" })
};

export interface EventRecord {
  _id: string;
  eventId?: string;
  eventType: string;
  dateTime: string;
  assetId?: string;
  userId?: string;
  collectionId?: string;
  endpointSource: string;
  original: Record<string, unknown>;
}
