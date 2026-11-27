import { describe, expect, it } from "vitest";
import { normalizeEvent } from "./ingestion.js";

describe("event normalization", () => {
  it("uses the same idempotency key for repeated events", () => {
    const event = { eventId: "event-1", eventType: "AssetViewed", dateTime: "2026-01-01T00:00:00Z", assetId: "asset-1" };
    expect(normalizeEvent("assetViews", event, "run-1")._id).toBe(normalizeEvent("assetViews", event, "run-2")._id);
  });

  it("preserves unknown fields in original", () => {
    const event = { eventType: "AssetViewed", dateTime: "2026-01-01T00:00:00Z", futureField: { value: true } };
    expect(normalizeEvent("assetViews", event, "run-1").original.futureField).toEqual({ value: true });
  });
});
