import { mongoDateTrunc, percentageChange, previousPeriod } from "@bynder/analytics-domain";
import type { DashboardFilters, Granularity, MetricValue, OverviewResponse } from "@bynder/shared-types";
import { AnalyticsEvent, EndpointCapability, SyncRun } from "./models.js";

const METRICS: Record<string, { eventType: string; endpoint: string; distinct?: string }> = {
  assetViews: { eventType: "AssetViewed", endpoint: "assetViews" },
  assetDownloads: { eventType: "AssetDownloaded", endpoint: "assetDownloads" },
  uniqueViewedAssets: { eventType: "AssetViewed", endpoint: "assetViews", distinct: "assetId" },
  uniqueDownloadedAssets: { eventType: "AssetDownloaded", endpoint: "assetDownloads", distinct: "assetId" },
  assetCreations: { eventType: "AssetCreated", endpoint: "assetCreations" },
  assetArchives: { eventType: "AssetArchived", endpoint: "assetArchives" },
  assetRemovals: { eventType: "AssetRemoved", endpoint: "assetRemoves" },
  assetDeletions: { eventType: "AssetDeleted", endpoint: "assetDeletions" },
  activeUsers: { eventType: "UserLogin", endpoint: "userLogins", distinct: "userId" },
  userLogins: { eventType: "UserLogin", endpoint: "userLogins" },
  userCreations: { eventType: "UserCreated", endpoint: "userCreations" },
  searchExecutions: { eventType: "SearchExecuted", endpoint: "searchExecutions" },
  collectionViews: { eventType: "CollectionViewed", endpoint: "collectionViews" }
};

function eventMatch(filters: DashboardFilters) {
  return {
    dateTime: { $gte: new Date(filters.from), $lt: new Date(filters.to) },
    ...(filters.eventType ? { eventType: filters.eventType } : {}),
    ...(filters.assetId ? { assetId: filters.assetId } : {}),
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.collectionId ? { collectionId: filters.collectionId } : {}),
    ...(filters.searchTerm ? { "normalized.terms": filters.searchTerm } : {})
  };
}

async function metricCount(eventType: string, from: Date, to: Date, distinct?: string): Promise<number> {
  const match = { eventType, dateTime: { $gte: from, $lt: to } };
  if (distinct) return (await AnalyticsEvent.distinct(distinct, match)).filter(Boolean).length;
  return AnalyticsEvent.countDocuments(match);
}

export function timeSeriesPipeline(filters: DashboardFilters) {
  const granularity = filters.granularity ?? "day";
  const timezone = filters.timezone ?? "UTC";
  return [
    { $match: eventMatch(filters) },
    { $group: { _id: { bucket: mongoDateTrunc(granularity, timezone), eventType: "$eventType" }, count: { $sum: 1 } } },
    { $project: { _id: 0, bucket: "$_id.bucket", eventType: "$_id.eventType", count: 1 } },
    { $sort: { bucket: 1 as const, eventType: 1 as const } }
  ];
}

export async function overview(filters: DashboardFilters): Promise<OverviewResponse> {
  const from = new Date(filters.from);
  const to = new Date(filters.to);
  const previous = previousPeriod(from, to);
  const accessible = new Set((await EndpointCapability.find({ status: "accessible" }).distinct("key")) as string[]);
  const metrics: Record<string, MetricValue> = {};
  for (const [key, definition] of Object.entries(METRICS)) {
    if (!accessible.has(definition.endpoint)) {
      metrics[key] = { value: null, previousValue: null, changePercent: null, available: false, reason: `Endpoint ${definition.endpoint} is inaccessible` };
      continue;
    }
    const [value, previousValue] = await Promise.all([
      metricCount(definition.eventType, from, to, definition.distinct),
      metricCount(definition.eventType, previous.from, previous.to, definition.distinct)
    ]);
    metrics[key] = { value, previousValue, changePercent: percentageChange(value, previousValue), available: true };
  }
  if (accessible.has("searchExecutions")) {
    const searchTotal = metrics.searchExecutions?.value ?? 0;
    const zeroResults = await AnalyticsEvent.countDocuments({
      eventType: "SearchExecuted",
      dateTime: { $gte: from, $lt: to },
      "normalized.results.assets": 0
    });
    metrics.zeroResultRate = {
      value: searchTotal > 0 ? (zeroResults / searchTotal) * 100 : 0,
      previousValue: null,
      changePercent: null,
      available: true
    };
  } else {
    metrics.zeroResultRate = { value: null, previousValue: null, changePercent: null, available: false, reason: "Search analytics is inaccessible" };
  }
  const [timeSeries, range, lastRun] = await Promise.all([
    AnalyticsEvent.aggregate(timeSeriesPipeline(filters)),
    AnalyticsEvent.aggregate([{ $group: { _id: null, earliest: { $min: "$dateTime" }, latest: { $max: "$dateTime" } } }]),
    SyncRun.findOne({ status: { $in: ["completed", "partial"] } }).sort({ completedAt: -1 }).lean()
  ]);
  const unavailable = Object.values(metrics).filter((metric) => !metric.available).length;
  return {
    metrics,
    timeSeries: timeSeries.map((item) => ({ ...item, bucket: new Date(item.bucket as Date).toISOString() })),
    availableRange: {
      earliest: range[0]?.earliest ? new Date(range[0].earliest as Date).toISOString() : null,
      latest: range[0]?.latest ? new Date(range[0].latest as Date).toISOString() : null
    },
    lastSuccessfulSync: lastRun?.completedAt?.toISOString() ?? null,
    partialDataWarnings: unavailable ? [`${unavailable} metrics are unavailable because related endpoints could not be accessed.`] : []
  };
}

export async function categoryAnalytics(category: string, filters: DashboardFilters) {
  const match = { ...eventMatch(filters), eventCategory: category };
  const entityField = category === "asset" ? "assetId" : category === "user" ? "userId" : category === "collection" ? "collectionId" : undefined;
  const filtersWithoutEventType = { ...filters };
  delete filtersWithoutEventType.eventType;
  const [timeSeries, topEntities, eventTypes] = await Promise.all([
    AnalyticsEvent.aggregate(timeSeriesPipeline(filtersWithoutEventType).map((stage, index) =>
      index === 0 ? { $match: match } : stage
    )),
    entityField
      ? AnalyticsEvent.aggregate([
          { $match: { ...match, [entityField]: { $exists: true } } },
          { $group: { _id: `$${entityField}`, count: { $sum: 1 } } },
          { $sort: { count: -1 as const } },
          { $limit: 20 }
        ])
      : [],
    AnalyticsEvent.aggregate([{ $match: match }, { $group: { _id: "$eventType", count: { $sum: 1 } } }, { $sort: { count: -1 as const } }])
  ]);
  return { timeSeries, topEntities, eventTypes };
}

export async function searchAnalytics(filters: DashboardFilters) {
  const match = { ...eventMatch(filters), eventType: "SearchExecuted" };
  const [terms, filtersUsed, operators, sortOrders, resultDistribution, zeroResults] = await Promise.all([
    AnalyticsEvent.aggregate([{ $match: match }, { $unwind: "$normalized.terms" }, { $group: { _id: "$normalized.terms", count: { $sum: 1 } } }, { $sort: { count: -1 as const } }, { $limit: 50 }]),
    AnalyticsEvent.aggregate([{ $match: match }, { $unwind: "$normalized.filters" }, { $group: { _id: "$normalized.filters.field", count: { $sum: 1 } } }, { $sort: { count: -1 as const } }]),
    AnalyticsEvent.aggregate([{ $match: match }, { $group: { _id: "$normalized.operator", count: { $sum: 1 } } }]),
    AnalyticsEvent.aggregate([{ $match: match }, { $group: { _id: "$normalized.sortOrder", count: { $sum: 1 } } }]),
    AnalyticsEvent.aggregate([{ $match: match }, { $bucket: { groupBy: "$normalized.results.assets", boundaries: [0, 1, 10, 50, 100, 500, 1000000], default: "unknown", output: { count: { $sum: 1 } } } }]),
    AnalyticsEvent.countDocuments({ ...match, "normalized.results.assets": 0 })
  ]);
  return { terms, filtersUsed, operators, sortOrders, resultDistribution, zeroResults };
}

export function validateTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
    return timezone;
  } catch {
    throw new Error("Invalid IANA timezone");
  }
}

export const GRANULARITIES: Granularity[] = ["hour", "day", "week", "month"];
