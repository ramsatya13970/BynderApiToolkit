import { describe, expect, it } from "vitest";
import { timeSeriesPipeline, validateTimezone } from "./analytics.js";

describe("analytics pipelines", () => {
  it("builds a MongoDB date-range and timezone aggregation", () => {
    const pipeline = timeSeriesPipeline({
      from: "2026-01-01T00:00:00.000Z",
      to: "2026-02-01T00:00:00.000Z",
      timezone: "Asia/Kolkata",
      granularity: "day"
    });
    expect(JSON.stringify(pipeline)).toContain("$dateTrunc");
    expect(JSON.stringify(pipeline)).toContain("Asia/Kolkata");
  });

  it("validates IANA timezones", () => {
    expect(validateTimezone("UTC")).toBe("UTC");
    expect(() => validateTimezone("Not/AZone")).toThrow("Invalid IANA");
  });
});
