import type { Granularity } from "@bynder/shared-types";

export const EVENT_CATEGORIES = {
  AssetViewed: "asset",
  AssetDownloaded: "asset",
  AssetCreated: "asset",
  AssetRemoved: "asset",
  AssetArchived: "asset",
  AssetDeleted: "asset",
  SearchExecuted: "search",
  UserLogin: "user",
  UserCreated: "user",
  CollectionViewed: "collection"
} as const;

export type KnownEventType = keyof typeof EVENT_CATEGORIES;

export function percentageChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function previousPeriod(from: Date, to: Date): { from: Date; to: Date } {
  const duration = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - duration), to: new Date(from.getTime()) };
}

export function mongoDateTrunc(granularity: Granularity, timezone: string) {
  return { $dateTrunc: { date: "$dateTime", unit: granularity, timezone } };
}

export function stableFallbackKey(endpoint: string, event: Record<string, unknown>): string {
  const values = [
    endpoint,
    event.eventType,
    event.dateTime,
    event.assetId,
    event.userId,
    event.collectionId,
    JSON.stringify(event.terms ?? null)
  ];
  return values.map((value) => String(value ?? "")).join("|");
}
