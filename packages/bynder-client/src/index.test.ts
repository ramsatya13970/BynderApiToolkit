import { describe, expect, it, vi } from "vitest";
import { BynderClient, BynderClientError, normalizeBynderDomain, redactSecrets } from "./index.js";

function response(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers }
  });
}

describe("BynderClient", () => {
  it("blocks non-GET methods", async () => {
    const client = new BynderClient({ domain: "https://tenant.bynder.com", token: "secret" });
    await expect(client.request("POST", "/anything")).rejects.toThrow("blocks every non-GET");
  });

  it("validates tenant domains and prevents SSRF", () => {
    expect(normalizeBynderDomain("https://tenant.bynder.com").origin).toBe("https://tenant.bynder.com");
    expect(normalizeBynderDomain("https://brandportal.ingkacentres.com").origin).toBe("https://brandportal.ingkacentres.com");
    expect(() => normalizeBynderDomain("http://tenant.bynder.com")).toThrow();
    expect(() => normalizeBynderDomain("https://127.0.0.1")).toThrow();
    expect(() => normalizeBynderDomain("https://bynder.com.evil.test")).toThrow();
    expect(() => normalizeBynderDomain("https://evil.ingkacentres.com")).toThrow();
  });

  it("redacts bearer credentials", () => {
    expect(redactSecrets("Authorization: Bearer abc.def token=abc.def", "abc.def")).not.toContain("abc.def");
  });

  it.each([
    ["1000", "/v7/analytics/api/v2/asset/views"],
    ["TUE", "/v7/analytics/api/v1/search/executions"]
  ])("paginates cursor %s", async (cursor, path) => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response([{ eventId: "1" }], 200, { "Next-Cursor": cursor }))
      .mockResolvedValueOnce(response([]));
    const client = new BynderClient({ domain: "https://tenant.bynder.com", token: "secret", fetchImpl, minimumRequestIntervalMs: 0 });
    const pages = [];
    for await (const page of client.paginate(path)) pages.push(page);
    expect(pages).toHaveLength(2);
    expect(String(fetchImpl.mock.calls[1]?.[0])).toContain(`cursor=${cursor}`);
  });

  it("rejects untrusted Next-Url hosts", () => {
    const client = new BynderClient({ domain: "https://tenant.bynder.com", token: "secret" });
    expect(() => client.validateNextUrl("https://evil.test/steal")).toThrow("outside");
  });

  it("honors Retry-After and retries 429", async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response("limited", 429, { "Retry-After": "2" }))
      .mockResolvedValueOnce(response([]));
    const client = new BynderClient({ domain: "https://tenant.bynder.com", token: "secret", fetchImpl, sleep, minimumRequestIntervalMs: 0 });
    await client.get("/test");
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it("does not retry permanent authorization errors", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response("forbidden", 403));
    const client = new BynderClient({ domain: "https://tenant.bynder.com", token: "secret", fetchImpl, minimumRequestIntervalMs: 0 });
    await expect(client.get("/test")).rejects.toMatchObject<Partial<BynderClientError>>({ status: 403, retryable: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
