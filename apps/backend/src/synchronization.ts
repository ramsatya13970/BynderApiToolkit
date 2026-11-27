import { BynderClient, BynderClientError, ANALYTICS_ENDPOINTS } from "@bynder/bynder-client";
import type { SyncRequest } from "@bynder/shared-types";
import { ingestEvents } from "./ingestion.js";
import { AnalyticsEvent, Asset, Collection, EndpointCapability, SyncCheckpoint, SyncError, SyncRun, User } from "./models.js";

const OVERLAP_MS = 60 * 60 * 1000;
const controllers = new Map<string, AbortController>();

export class SynchronizationService {
  constructor(private readonly client: BynderClient) {}

  async start(request: SyncRequest) {
    const now = new Date();
    const defaultFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const run = await SyncRun.create({
      mode: request.mode,
      requestedFrom: request.from ? new Date(request.from) : defaultFrom,
      requestedTo: request.to ? new Date(request.to) : now,
      status: "queued",
      endpoints: []
    });
    const controller = new AbortController();
    controllers.set(String(run._id), controller);
    void this.execute(String(run._id), request, controller.signal);
    return run;
  }

  async cancel(runId: string) {
    controllers.get(runId)?.abort();
    await SyncRun.updateOne({ _id: runId }, { $set: { status: "cancelled", completedAt: new Date() } });
  }

  private async execute(runId: string, request: SyncRequest, signal: AbortSignal) {
    await SyncRun.updateOne({ _id: runId }, { $set: { status: "running", startedAt: new Date() } });
    const capabilities = await EndpointCapability.find({ status: "accessible" }).lean();
    const allowed = new Set(capabilities.map((item) => item.key));
    const selected = ANALYTICS_ENDPOINTS.filter((endpoint) =>
      allowed.has(endpoint.key) && (!request.endpoints || request.endpoints.includes(endpoint.key))
    );
    let failed = 0;
    for (const endpoint of selected) {
      if (signal.aborted) break;
      try {
        await this.syncEndpoint(runId, endpoint.key, endpoint.path, request, signal);
      } catch (error) {
        failed += 1;
        const status = error instanceof BynderClientError ? error.status : 500;
        const message = error instanceof Error ? error.message : "Synchronization failed";
        await SyncError.create({ runId, endpoint: endpoint.key, status, code: error instanceof BynderClientError ? error.code : "internal", message });
        await SyncRun.updateOne(
          { _id: runId, "endpoints.endpoint": endpoint.key },
          { $set: { "endpoints.$.status": "failed", "endpoints.$.errorSummary": message } }
        );
      }
    }
    if (!signal.aborted) await this.enrichEntities();
    const status = signal.aborted ? "cancelled" : failed > 0 ? "partial" : "completed";
    await SyncRun.updateOne({ _id: runId }, { $set: { status, completedAt: new Date() } });
    controllers.delete(runId);
  }

  private async syncEndpoint(
    runId: string,
    key: string,
    path: string,
    request: SyncRequest,
    signal: AbortSignal
  ) {
    const checkpoint = await SyncCheckpoint.findOne({ endpoint: key }).lean();
    const requestedFrom = request.from ? new Date(request.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const from = request.mode === "incremental" && checkpoint?.lastSuccessfulTimestamp
      ? new Date(checkpoint.lastSuccessfulTimestamp.getTime() - OVERLAP_MS)
      : requestedFrom;
    const to = request.to ? new Date(request.to) : new Date();
    await SyncRun.updateOne(
      { _id: runId },
      { $push: { endpoints: { endpoint: key, status: "running" } } }
    );
    let lastCursor: string | undefined;
    for await (const page of this.client.paginate<Record<string, unknown>>(path, {
      limit: 10000,
      fromDateTime: from.toISOString(),
      toDateTime: to.toISOString()
    })) {
      if (signal.aborted) break;
      const result = await ingestEvents(key, page.items, runId);
      lastCursor = page.cursor;
      await SyncRun.updateOne(
        { _id: runId, "endpoints.endpoint": key },
        {
          $inc: {
            "endpoints.$.pagesProcessed": 1,
            "endpoints.$.eventsReceived": result.received,
            "endpoints.$.eventsInserted": result.inserted,
            "endpoints.$.eventsUpdated": result.updated,
            "endpoints.$.duplicatesSkipped": result.duplicates
          },
          $set: { "endpoints.$.lastCursor": lastCursor }
        }
      );
    }
    if (!signal.aborted) {
      await SyncCheckpoint.updateOne(
        { endpoint: key },
        { $set: { cursor: lastCursor, lastSuccessfulTimestamp: to, lastRunId: runId, updatedAt: new Date() } },
        { upsert: true }
      );
      await SyncRun.updateOne(
        { _id: runId, "endpoints.endpoint": key },
        { $set: { "endpoints.$.status": "completed", "endpoints.$.lastSuccessfulTimestamp": to } }
      );
    }
  }

  private async enrichEntities() {
    const capabilities = new Set((await EndpointCapability.find({ status: "accessible" }).distinct("key")) as string[]);
    if (capabilities.has("assets")) await this.enrichAssets();
    if (capabilities.has("users")) await this.enrichUsers();
    if (capabilities.has("collections")) await this.enrichCollections();
  }

  private async enrichAssets() {
    const ids = (await AnalyticsEvent.distinct("assetId", { assetId: { $exists: true } })) as string[];
    for (let index = 0; index < ids.length; index += 100) {
      const batch = ids.slice(index, index + 100);
      const response = await this.client.get<Record<string, unknown>[]>("/api/v4/media/", { ids: batch.join(","), limit: 1000 });
      await Asset.bulkWrite(response.data.map((asset) => ({
        updateOne: {
          filter: { _id: String(asset.id) },
          update: { $set: { name: typeof asset.name === "string" ? asset.name : String(asset.id), resolved: true, deleted: false, source: asset, synchronizedAt: new Date() } },
          upsert: true
        }
      })));
    }
  }

  private async enrichUsers() {
    let page = 1;
    while (true) {
      const response = await this.client.get<Record<string, unknown>[]>("/api/v4/users/", { includeInActive: true, limit: 100, page });
      if (response.data.length === 0) break;
      await User.bulkWrite(response.data.map((user) => ({
        updateOne: {
          filter: { _id: String(user.id) },
          update: { $set: { name: typeof user.name === "string" ? user.name : typeof user.username === "string" ? user.username : String(user.id), resolved: true, deleted: false, source: user, synchronizedAt: new Date() } },
          upsert: true
        }
      })));
      const totalPages = Number(response.headers.get("x-pagination-totalpages") ?? page);
      if (page >= totalPages) break;
      page += 1;
    }
  }

  private async enrichCollections() {
    const ids = (await AnalyticsEvent.distinct("collectionId", { collectionId: { $exists: true } })) as string[];
    for (let index = 0; index < ids.length; index += 100) {
      const batch = ids.slice(index, index + 100);
      const response = await this.client.get<Record<string, unknown>[]>("/api/v4/collections", { ids: batch.join(","), limit: 1000 });
      await Collection.bulkWrite(response.data.map((collection) => ({
        updateOne: {
          filter: { _id: String(collection.id) },
          update: { $set: { name: typeof collection.name === "string" ? collection.name : String(collection.id), resolved: true, deleted: false, source: collection, synchronizedAt: new Date() } },
          upsert: true
        }
      })));
    }
  }
}
