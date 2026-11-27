import mongoose from "mongoose";
import type { AppConfig } from "./config.js";

export async function connectDatabase(config: AppConfig) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 10000 });
}

export function databaseReady() {
  return mongoose.connection.readyState === 1;
}
