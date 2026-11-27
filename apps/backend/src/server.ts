import cron from "node-cron";
import { loadConfig } from "./config.js";
import { connectDatabase } from "./db.js";
import { buildApp } from "./app.js";

const config = loadConfig();
await connectDatabase(config);
const app = await buildApp(config);
await app.listen({ host: "0.0.0.0", port: config.backendPort });

if (config.syncScheduleCron) {
  if (!cron.validate(config.syncScheduleCron)) throw new Error("SYNC_SCHEDULE_CRON is invalid");
  cron.schedule(config.syncScheduleCron, async () => {
    await app.inject({ method: "POST", url: "/api/sync", payload: { mode: "incremental" } });
  });
}
