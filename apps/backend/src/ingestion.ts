import { createHash } from "node:crypto";
import { EVENT_CATEGORIES, stableFallbackKey, type KnownEventType } from "@bynder/analytics-domain";
import type { AnyBulkWriteOperation } from "mongoose";
import { AnalyticsEvent } from "./models.js";

export interface IngestResult {
  received: number;
  inserted: number;
  updated: number;
  duplicates: number;
}

function eventKey(endpoint: string, event: Record<string, unknown>): string {
  const raw = typeof event.eventId === "string" && event.eventId ? event.eventId : stableFallbackKey(endpoint, event);
  return createHash("sha256").update(`${endpoint}|${raw}`).digest("hex");
}

export function normalizeEvent(endpoint: string, event: Record<string, unknown>, runId: string) {
  const eventType = typeof event.eventType === "string" ? event.eventType : "Unknown";
  const dateTime = new Date(String(event.dateTime));
  if (Number.isNaN(dateTime.getTime())) throw new Error(`Invalid dateTime returned by ${endpoint}`);
  const category = EVENT_CATEGORIES[eventType as KnownEventType] ?? "unknown";
  const normalized = {
    ...(Array.isArray(event.mediaItemIds) ? { mediaItemIds: event.mediaItemIds } : {}),
    ...(Array.isArray(event.downloadReasons) ? { downloadReasons: event.downloadReasons } : {}),
    ...(Array.isArray(event.terms) ? { terms: event.terms } : {}),
    ...(Array.isArray(event.filters) ? { filters: event.filters } : {}),
    ...(typeof event.operator === "string" ? { operator: event.operator } : {}),
    ...(event.sortOrder && typeof event.sortOrder === "object" ? { sortOrder: event.sortOrder } : {}),
    ...(event.results && typeof event.results === "object" ? { results: event.results } : {}),
    ...(typeof event.isOwner === "boolean" ? { isOwner: event.isOwner } : {}),
    ...(typeof event.viewOrigin === "string" ? { viewOrigin: event.viewOrigin } : {}),
    ...(typeof event.userAgent === "string" ? { userAgent: event.userAgent } : {}),
    ...(typeof event.isBynderSupport === "boolean" ? { isBynderSupport: event.isBynderSupport } : {}),
    ...(typeof event.createdUserId === "string" ? { createdUserId: event.createdUserId } : {}),
    ...(typeof event.source === "string" ? { source: event.source } : {})
  };
  return {
    _id: eventKey(endpoint, event),
    eventId: typeof event.eventId === "string" ? event.eventId : undefined,
    eventType,
    dateTime,
    assetId: typeof event.assetId === "string" ? event.assetId : undefined,
    userId: typeof event.userId === "string" ? event.userId : undefined,
    collectionId: typeof event.collectionId === "string" ? event.collectionId : undefined,
    endpointSource: endpoint,
    eventCategory: category,
    normalized,
    original: event,
    ingestedAt: new Date(),
    synchronizationRunId: runId,
    schemaVersion: 1
  };
}

export async function ingestEvents(endpoint: string, events: Record<string, unknown>[], runId: string): Promise<IngestResult> {
  if (events.length === 0) return { received: 0, inserted: 0, updated: 0, duplicates: 0 };
  const operations: AnyBulkWriteOperation[] = events.map((event) => {
    const normalized = normalizeEvent(endpoint, event, runId);
    return { updateOne: { filter: { _id: normalized._id }, update: { $setOnInsert: normalized }, upsert: true } };
  });
  const result = await AnalyticsEvent.bulkWrite(operations, { ordered: false });
  const inserted = result.upsertedCount;
  return { received: events.length, inserted, updated: result.modifiedCount, duplicates: events.length - inserted - result.modifiedCount };
}
