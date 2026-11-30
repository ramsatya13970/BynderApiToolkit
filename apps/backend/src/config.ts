import { normalizeBynderDomain } from "@bynder/bynder-client";
import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const schema = z.object({
  BYNDER_DOMAIN: z.string().min(1),
  BYNDER_API_TOKEN: z.string().min(1),
  MONGODB_URI: z.string().startsWith("mongodb://").or(z.string().startsWith("mongodb+srv://")),
  BACKEND_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
  SYNC_SCHEDULE_CRON: z.string().optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development")
});

export type AppConfig = ReturnType<typeof loadConfig>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env) {
  const values = schema.parse(source);
  const domain = normalizeBynderDomain(values.BYNDER_DOMAIN).origin;
  const frontendOrigin = new URL(values.FRONTEND_ORIGIN);
  if (!["http:", "https:"].includes(frontendOrigin.protocol)) throw new Error("FRONTEND_ORIGIN must be HTTP(S)");
  return {
    bynderDomain: domain,
    bynderApiToken: values.BYNDER_API_TOKEN,
    mongodbUri: values.MONGODB_URI,
    backendPort: values.BACKEND_PORT,
    frontendOrigin: frontendOrigin.origin,
    syncScheduleCron: values.SYNC_SCHEDULE_CRON,
    logLevel: values.LOG_LEVEL,
    nodeEnv: values.NODE_ENV
  };
}
