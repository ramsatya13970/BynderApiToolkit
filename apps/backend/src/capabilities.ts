import { BynderClient, BynderClientError, ENDPOINT_INVENTORY } from "@bynder/bynder-client";
import type { Capability } from "@bynder/shared-types";
import { EndpointCapability } from "./models.js";

function remediation(status: number, scope: string): string {
  if (status === 401) return "Replace the invalid or expired permanent token.";
  if (status === 403) return `Grant the token the read-only scope or permission: ${scope}.`;
  if (status === 404) return "The endpoint is unavailable for this tenant or subscription.";
  return "Check tenant availability and retry the capability test.";
}

export async function detectCapabilities(client: BynderClient): Promise<Capability[]> {
  const now = new Date();
  const fromDateTime = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const results: Capability[] = [];

  for (const endpoint of ENDPOINT_INVENTORY) {
    let path = endpoint.path;
    const query: Record<string, string | number | boolean> = {};
    if (endpoint.category === "historical") path = path.replace("{year}", String(new Date().getUTCFullYear() - 2));
    if (endpoint.category === "asset" && endpoint.key === "assets") Object.assign(query, { limit: 1, cursor: "*" });
    else if (endpoint.pagination !== "none") Object.assign(query, { limit: 1 });
    if (endpoint.sync) Object.assign(query, { fromDateTime, toDateTime: now.toISOString() });
    if (endpoint.key === "metaproperties") Object.assign(query, { options: 0 });
    try {
      await client.get(path, query);
      results.push({
        key: endpoint.key,
        name: endpoint.name,
        path: endpoint.path,
        requiredScope: endpoint.requiredScope,
        status: "accessible",
        httpStatus: 200,
        generation: endpoint.generation,
        historicalData: endpoint.historicalData,
        checkedAt: now.toISOString()
      });
    } catch (error) {
      const status = error instanceof BynderClientError ? error.status : 502;
      results.push({
        key: endpoint.key,
        name: endpoint.name,
        path: endpoint.path,
        requiredScope: endpoint.requiredScope,
        status: "inaccessible",
        httpStatus: status,
        generation: endpoint.generation,
        historicalData: endpoint.historicalData,
        checkedAt: now.toISOString(),
        remediation: remediation(status, endpoint.requiredScope)
      });
    }
  }
  await EndpointCapability.bulkWrite(results.map((capability) => {
    const update = {
      key: capability.key,
      name: capability.name,
      path: capability.path,
      requiredScope: capability.requiredScope,
      status: capability.status,
      generation: capability.generation,
      historicalData: capability.historicalData,
      checkedAt: now,
      ...(capability.httpStatus !== undefined ? { httpStatus: capability.httpStatus } : {}),
      ...(capability.remediation !== undefined ? { remediation: capability.remediation } : {})
    };
    return { updateOne: { filter: { key: capability.key }, update: { $set: update }, upsert: true } };
  }));
  return results;
}
