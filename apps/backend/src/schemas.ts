import { z } from "zod";
import { GRANULARITIES, validateTimezone } from "./analytics.js";

const isoDate = z.string().datetime({ offset: true });

const analyticsQueryObject = z.object({
  from: isoDate,
  to: isoDate,
  timezone: z.string().default("UTC").transform(validateTimezone),
  granularity: z.enum(GRANULARITIES as ["hour", "day", "week", "month"]).default("day"),
  eventType: z.string().max(100).optional(),
  assetId: z.string().max(100).optional(),
  userId: z.string().max(100).optional(),
  collectionId: z.string().max(100).optional(),
  searchTerm: z.string().max(200).optional()
});

function validDateRange(value: { from: string; to: string }) {
  const from = new Date(value.from).getTime();
  const to = new Date(value.to).getTime();
  return to > from && to - from <= 366 * 24 * 60 * 60 * 1000;
}

export const analyticsQuerySchema = analyticsQueryObject.refine(validDateRange, "Date range must be positive and no longer than 366 days");

export const eventsQuerySchema = analyticsQueryObject.extend({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  sort: z.enum(["asc", "desc"]).default("desc")
}).refine(validDateRange, "Date range must be positive and no longer than 366 days");

export const syncRequestSchema = z.object({
  mode: z.enum(["initial", "incremental", "custom"]),
  from: isoDate.optional(),
  to: isoDate.optional(),
  endpoints: z.array(z.string().max(100)).max(20).optional()
}).refine((value) => value.mode !== "custom" || (value.from && value.to), "Custom synchronization requires from and to");
