import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { BynderClient, redactSecrets } from "@bynder/bynder-client";
import type { AppConfig } from "./config.js";
import { databaseReady } from "./db.js";
import { detectCapabilities } from "./capabilities.js";
import { categoryAnalytics, overview, searchAnalytics } from "./analytics.js";
import { analyticsQuerySchema, eventsQuerySchema, syncRequestSchema } from "./schemas.js";
import { AnalyticsEvent, Asset, Collection, EndpointCapability, SyncRun, User } from "./models.js";
import { SynchronizationService } from "./synchronization.js";

function csvEscape(value: unknown): string {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

export async function buildApp(config: AppConfig) {
  const app = Fastify({
    logger: {
      level: config.logLevel,
      redact: {
        paths: ["req.headers.authorization", "headers.authorization", "bynderApiToken", "BYNDER_API_TOKEN"],
        censor: "[REDACTED]"
      }
    },
    bodyLimit: 1024 * 1024,
    requestTimeout: 30000
  });
  await app.register(cors, { origin: config.frontendOrigin, methods: ["GET", "POST"] });
  await app.register(helmet, { contentSecurityPolicy: false });

  const client = new BynderClient({ domain: config.bynderDomain, token: config.bynderApiToken });
  const synchronization = new SynchronizationService(client);

  app.setErrorHandler((error, _request, reply) => {
    const normalizedError = error instanceof Error ? error : new Error("Unknown request error");
    const statusCode = "statusCode" in normalizedError && typeof normalizedError.statusCode === "number" ? normalizedError.statusCode : undefined;
    const message = redactSecrets(normalizedError.message, config.bynderApiToken);
    app.log.error({ err: { message, stack: config.nodeEnv === "development" ? normalizedError.stack : undefined } }, "request failed");
    const status = normalizedError.name === "ZodError" ? 400 : statusCode && statusCode < 500 ? statusCode : 500;
    reply.status(status).send({ error: status === 500 ? "Internal server error" : message });
  });

  app.get("/health", async () => ({ status: "ok" }));
  app.get("/ready", async (_request, reply) => {
    if (!databaseReady()) return reply.status(503).send({ status: "not-ready" });
    return { status: "ready" };
  });

  app.get("/api/connection", async () => {
    const [capabilities, lastTest] = await Promise.all([
      EndpointCapability.find().sort({ key: 1 }).lean(),
      EndpointCapability.findOne().sort({ checkedAt: -1 }).lean()
    ]);
    const verifiedScopes = [...new Set(capabilities.filter((item) => item.status === "accessible" && typeof item.requiredScope === "string").map((item) => item.requiredScope as string))];
    return {
      domain: config.bynderDomain,
      connected: capabilities.some((item) => item.status === "accessible"),
      tokenValid: capabilities.some((item) => item.httpStatus === 200),
      verifiedReadScopes: verifiedScopes.filter((scope) => !scope.includes("write")),
      scopesDetectionMethod: "Scopes are verified by harmless GET endpoint probes; Bynder does not document token introspection for permanent-token scope claims.",
      lastConnectionTest: lastTest?.checkedAt ?? null
    };
  });
  app.post("/api/capabilities/test", async () => detectCapabilities(client));
  app.get("/api/capabilities", async () => EndpointCapability.find().sort({ key: 1 }).lean());

  app.post("/api/sync", async (request, reply) => {
    const payload = syncRequestSchema.parse(request.body);
    const run = await synchronization.start(payload);
    return reply.status(202).send({ runId: run._id, status: run.status });
  });
  app.post<{ Params: { id: string } }>("/api/sync/:id/cancel", async (request) => {
    await synchronization.cancel(request.params.id);
    return { status: "cancelled" };
  });
  app.get<{ Params: { id: string } }>("/api/sync/:id", async (request, reply) => {
    const run = await SyncRun.findById(request.params.id).lean();
    return run ?? reply.status(404).send({ error: "Synchronization run not found" });
  });
  app.get("/api/sync", async () => SyncRun.find().sort({ startedAt: -1 }).limit(100).lean());

  app.get("/api/analytics/overview", async (request) => overview(analyticsQuerySchema.parse(request.query)));
  app.get("/api/analytics/assets", async (request) => categoryAnalytics("asset", analyticsQuerySchema.parse(request.query)));
  app.get("/api/analytics/users", async (request) => categoryAnalytics("user", analyticsQuerySchema.parse(request.query)));
  app.get("/api/analytics/collections", async (request) => categoryAnalytics("collection", analyticsQuerySchema.parse(request.query)));
  app.get("/api/analytics/search", async (request) => searchAnalytics(analyticsQuerySchema.parse(request.query)));
  app.get("/api/analytics/timeseries", async (request) => {
    const result = await overview(analyticsQuerySchema.parse(request.query));
    return result.timeSeries;
  });
  app.get("/api/analytics/range", async () => {
    const rows = await AnalyticsEvent.aggregate([{ $group: { _id: null, earliest: { $min: "$dateTime" }, latest: { $max: "$dateTime" } } }]);
    return rows[0] ?? { earliest: null, latest: null };
  });

  app.get("/api/events", async (request) => {
    const query = eventsQuerySchema.parse(request.query);
    const filter = {
      dateTime: { $gte: new Date(query.from), $lt: new Date(query.to) },
      ...(query.eventType ? { eventType: query.eventType } : {}),
      ...(query.assetId ? { assetId: query.assetId } : {}),
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.collectionId ? { collectionId: query.collectionId } : {}),
      ...(query.searchTerm ? { "normalized.terms": query.searchTerm } : {})
    };
    const [items, total] = await Promise.all([
      AnalyticsEvent.find(filter).sort({ dateTime: query.sort === "asc" ? 1 : -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
      AnalyticsEvent.countDocuments(filter)
    ]);
    const assetIds = items.flatMap((item) => item.assetId ? [item.assetId] : []);
    const userIds = items.flatMap((item) => item.userId ? [item.userId] : []);
    const collectionIds = items.flatMap((item) => item.collectionId ? [item.collectionId] : []);
    const [assets, users, collections] = await Promise.all([
      Asset.find({ _id: { $in: assetIds } }).lean(),
      User.find({ _id: { $in: userIds } }).lean(),
      Collection.find({ _id: { $in: collectionIds } }).lean()
    ]);
    const names = {
      assets: Object.fromEntries(assets.map((item) => [item._id, item.name])),
      users: Object.fromEntries(users.map((item) => [item._id, item.name])),
      collections: Object.fromEntries(collections.map((item) => [item._id, item.name]))
    };
    return { items, total, page: query.page, limit: query.limit, names };
  });

  app.get("/api/export.csv", async (request, reply) => {
    const query = eventsQuerySchema.parse({ ...request.query as object, limit: 500 });
    const filter = { dateTime: { $gte: new Date(query.from), $lt: new Date(query.to) } };
    const events = await AnalyticsEvent.find(filter).sort({ dateTime: query.sort === "asc" ? 1 : -1 }).limit(10000).lean();
    const header = ["eventId", "eventType", "dateTime", "assetId", "userId", "collectionId", "endpointSource", "original"];
    const rows = events.map((event) => [
      event.eventId, event.eventType, event.dateTime.toISOString(), event.assetId, event.userId, event.collectionId, event.endpointSource, event.original
    ].map(csvEscape).join(","));
    reply.header("content-type", "text/csv; charset=utf-8");
    reply.header("content-disposition", 'attachment; filename="bynder-analytics.csv"');
    return [header.join(","), ...rows].join("\n");
  });

  return app;
}
