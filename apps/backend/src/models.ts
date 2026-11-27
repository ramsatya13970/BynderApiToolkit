import mongoose, { Schema } from "mongoose";

const looseObject = { type: Schema.Types.Mixed, default: {} };

const analyticsEventSchema = new Schema(
  {
    _id: { type: String, required: true },
    eventId: String,
    eventType: { type: String, required: true },
    dateTime: { type: Date, required: true },
    assetId: String,
    userId: String,
    collectionId: String,
    endpointSource: { type: String, required: true },
    eventCategory: { type: String, required: true },
    normalized: looseObject,
    original: looseObject,
    ingestedAt: { type: Date, default: Date.now },
    synchronizationRunId: { type: Schema.Types.ObjectId, required: true },
    schemaVersion: { type: Number, default: 1 }
  },
  { versionKey: false, collection: "analytics_events" }
);
analyticsEventSchema.index({ dateTime: -1 });
analyticsEventSchema.index({ eventType: 1, dateTime: -1 });
analyticsEventSchema.index({ assetId: 1, dateTime: -1 });
analyticsEventSchema.index({ userId: 1, dateTime: -1 });
analyticsEventSchema.index({ collectionId: 1, dateTime: -1 });
analyticsEventSchema.index({ eventCategory: 1, dateTime: -1 });

const entityFields = {
  _id: { type: String, required: true },
  name: String,
  resolved: { type: Boolean, default: true },
  deleted: { type: Boolean, default: false },
  source: looseObject,
  synchronizedAt: { type: Date, default: Date.now }
};

const capabilitySchema = new Schema(
  {
    key: { type: String, unique: true, required: true },
    name: String,
    path: String,
    requiredScope: String,
    status: { type: String, enum: ["accessible", "inaccessible", "unknown"] },
    httpStatus: Number,
    generation: String,
    historicalData: Boolean,
    checkedAt: Date,
    remediation: String
  },
  { versionKey: false }
);

const checkpointSchema = new Schema(
  {
    endpoint: { type: String, unique: true, required: true },
    cursor: String,
    lastSuccessfulTimestamp: Date,
    lastRunId: Schema.Types.ObjectId,
    updatedAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

const endpointProgressSchema = new Schema(
  {
    endpoint: String,
    status: String,
    pagesProcessed: { type: Number, default: 0 },
    eventsReceived: { type: Number, default: 0 },
    eventsInserted: { type: Number, default: 0 },
    eventsUpdated: { type: Number, default: 0 },
    duplicatesSkipped: { type: Number, default: 0 },
    retryCount: { type: Number, default: 0 },
    lastCursor: String,
    errorSummary: String,
    lastSuccessfulTimestamp: Date
  },
  { _id: false }
);

const syncRunSchema = new Schema(
  {
    mode: String,
    requestedFrom: Date,
    requestedTo: Date,
    status: String,
    startedAt: { type: Date, default: Date.now },
    completedAt: Date,
    endpoints: [endpointProgressSchema]
  },
  { versionKey: false }
);
syncRunSchema.index({ startedAt: -1 });

const syncErrorSchema = new Schema(
  {
    runId: Schema.Types.ObjectId,
    endpoint: String,
    occurredAt: { type: Date, default: Date.now },
    status: Number,
    code: String,
    message: String
  },
  { versionKey: false }
);
syncErrorSchema.index({ occurredAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

const aggregateMetricSchema = new Schema(
  {
    cacheKey: { type: String, unique: true },
    value: Schema.Types.Mixed,
    expiresAt: Date
  },
  { versionKey: false }
);
aggregateMetricSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const settingSchema = new Schema({ key: { type: String, unique: true }, value: Schema.Types.Mixed }, { versionKey: false });

export const AnalyticsEvent = mongoose.model("AnalyticsEvent", analyticsEventSchema);
export const Asset = mongoose.model("Asset", new Schema(entityFields, { versionKey: false }));
export const User = mongoose.model("User", new Schema(entityFields, { versionKey: false }));
export const Collection = mongoose.model("Collection", new Schema(entityFields, { versionKey: false }));
export const EndpointCapability = mongoose.model("EndpointCapability", capabilitySchema);
export const SyncCheckpoint = mongoose.model("SyncCheckpoint", checkpointSchema);
export const SyncRun = mongoose.model("SyncRun", syncRunSchema);
export const SyncError = mongoose.model("SyncError", syncErrorSchema);
export const AggregatedMetric = mongoose.model("AggregatedMetric", aggregateMetricSchema);
export const AppSetting = mongoose.model("AppSetting", settingSchema);
