import { describe, expect, it } from "vitest";
import { percentageChange, previousPeriod, stableFallbackKey } from "./index.js";

describe("analytics formulas", () => {
  it("uses equal-duration previous periods", () => {
    const result = previousPeriod(new Date("2026-01-08T00:00:00Z"), new Date("2026-01-15T00:00:00Z"));
    expect(result.from.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(result.to.toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });

  it("does not fabricate an infinite percentage", () => {
    expect(percentageChange(5, 0)).toBeNull();
    expect(percentageChange(0, 0)).toBe(0);
  });

  it("creates stable endpoint-scoped fallback keys", () => {
    const event = { eventType: "SearchExecuted", dateTime: "2026-01-01T00:00:00Z", terms: ["logo"] };
    expect(stableFallbackKey("search", event)).toBe(stableFallbackKey("search", event));
  });
});
