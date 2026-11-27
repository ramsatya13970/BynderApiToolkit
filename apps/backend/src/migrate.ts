import { loadConfig } from "./config.js";
import { connectDatabase } from "./db.js";
import {
  AggregatedMetric,
  AnalyticsEvent,
  AppSetting,
  Asset,
  Collection,
  EndpointCapability,
  SyncCheckpoint,
  SyncError,
  SyncRun,
  User
} from "./models.js";

const config = loadConfig();
await connectDatabase(config);
for (const model of [AnalyticsEvent, Asset, User, Collection, EndpointCapability, SyncCheckpoint, SyncRun, SyncError, AggregatedMetric, AppSetting]) {
  await model.syncIndexes();
}
await AppSetting.updateOne({ key: "schemaVersion" }, { $set: { value: 1 } }, { upsert: true });
process.exit(0);
