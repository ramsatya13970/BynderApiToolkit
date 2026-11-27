export type EndpointStatus = "accessible" | "inaccessible" | "unknown";
export type SyncStatus = "queued" | "running" | "paused" | "cancelled" | "completed" | "partial" | "failed";
export type Granularity = "hour" | "day" | "week" | "month";

export interface Capability {
  key: string;
  name: string;
  path: string;
  requiredScope: string;
  status: EndpointStatus;
  httpStatus?: number | undefined;
  generation: "modern" | "legacy" | "deprecated";
  historicalData: boolean;
  checkedAt: string;
  remediation?: string | undefined;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface DashboardFilters extends DateRange {
  timezone?: string | undefined;
  granularity?: Granularity | undefined;
  eventType?: string | undefined;
  assetId?: string | undefined;
  userId?: string | undefined;
  collectionId?: string | undefined;
  searchTerm?: string | undefined;
}

export interface MetricValue {
  value: number | null;
  previousValue: number | null;
  changePercent: number | null;
  available: boolean;
  reason?: string;
}

export interface OverviewResponse {
  metrics: Record<string, MetricValue>;
  timeSeries: Array<{ bucket: string; eventType: string; count: number }>;
  availableRange: { earliest: string | null; latest: string | null };
  lastSuccessfulSync: string | null;
  partialDataWarnings: string[];
}

export interface SyncRequest {
  mode: "initial" | "incremental" | "custom";
  from?: string | undefined;
  to?: string | undefined;
  endpoints?: string[] | undefined;
}

export interface SyncProgress {
  runId: string;
  status: SyncStatus;
  startedAt: string;
  completedAt?: string | undefined;
  endpoints: Array<{
    endpoint: string;
    status: SyncStatus;
    pagesProcessed: number;
    eventsReceived: number;
    eventsInserted: number;
    eventsUpdated: number;
    duplicatesSkipped: number;
    retryCount: number;
    lastCursor?: string | undefined;
    errorSummary?: string | undefined;
  }>;
}
