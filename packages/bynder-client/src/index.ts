import pLimit from "p-limit";
import { z } from "zod";
export * from "./inventory.js";

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const SAFE_HOST = /(^|\.)bynder\.com$/i;
const APPROVED_CUSTOM_HOSTS = new Set(["brandportal.ingkacentres.com"]);

export class BynderClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
    readonly code: "invalid_request" | "unauthorized" | "forbidden" | "not_found" | "rate_limited" | "upstream"
  ) {
    super(message);
  }
}

export function normalizeBynderDomain(input: string): URL {
  const candidate = input.trim().replace(/\/+$/, "");
  const url = new URL(candidate);
  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    throw new Error("BYNDER_DOMAIN must be an HTTPS origin without credentials or a custom port");
  }
  const isBynderTenant = SAFE_HOST.test(url.hostname) && url.hostname !== "bynder.com";
  if (!isBynderTenant && !APPROVED_CUSTOM_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error("BYNDER_DOMAIN must be an approved Bynder tenant hostname");
  }
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url;
}

export function redactSecrets(value: string, token?: string): string {
  let redacted = value.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  if (token) redacted = redacted.split(token).join("[REDACTED]");
  return redacted;
}

export interface BynderClientOptions {
  domain: string;
  token: string;
  timeoutMs?: number;
  concurrency?: number;
  maxRetries?: number;
  minimumRequestIntervalMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (milliseconds: number) => Promise<void>;
}

export interface BynderResponse<T> {
  data: T;
  headers: Headers;
  status: number;
}

export class BynderClient {
  readonly baseUrl: URL;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (milliseconds: number) => Promise<void>;
  private readonly limiter;
  private readonly minimumRequestIntervalMs: number;
  private lastRequestAt = 0;

  constructor(options: BynderClientOptions) {
    this.baseUrl = normalizeBynderDomain(options.domain);
    this.token = z.string().min(1).parse(options.token);
    this.timeoutMs = options.timeoutMs ?? 30000;
    this.maxRetries = options.maxRetries ?? 4;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
    this.limiter = pLimit(options.concurrency ?? 3);
    this.minimumRequestIntervalMs = options.minimumRequestIntervalMs ?? 100;
  }

  buildUrl(pathOrUrl: string, query: Record<string, string | number | boolean | undefined> = {}): URL {
    const url = new URL(pathOrUrl, this.baseUrl);
    if (url.origin !== this.baseUrl.origin) throw new Error("Pagination URL points outside the configured Bynder tenant");
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url;
  }

  async request<T>(method: string, path: string, query?: Record<string, string | number | boolean | undefined>): Promise<BynderResponse<T>> {
    if (method.toUpperCase() !== "GET") throw new Error("Bynder client policy blocks every non-GET request");
    return this.get<T>(path, query);
  }

  async get<T>(path: string, query: Record<string, string | number | boolean | undefined> = {}): Promise<BynderResponse<T>> {
    return this.limiter(async () => {
      const elapsed = Date.now() - this.lastRequestAt;
      if (elapsed < this.minimumRequestIntervalMs) await this.sleep(this.minimumRequestIntervalMs - elapsed);
      this.lastRequestAt = Date.now();
      return this.execute<T>(this.buildUrl(path, query));
    });
  }

  private async execute<T>(url: URL): Promise<BynderResponse<T>> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, {
          method: "GET",
          headers: { Authorization: `Bearer ${this.token}`, Accept: "application/json, text/csv;q=0.9" },
          signal: controller.signal,
          redirect: "error"
        });
        if (response.ok) {
          const contentType = response.headers.get("content-type") ?? "";
          const data = contentType.includes("text/csv") ? await response.text() : await response.json();
          return { data: data as T, headers: response.headers, status: response.status };
        }
        if (!RETRYABLE.has(response.status) || attempt === this.maxRetries) throw await this.toError(response);
        await this.sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof BynderClientError) throw error;
        if (attempt === this.maxRetries) {
          throw new BynderClientError(redactSecrets(error instanceof Error ? error.message : "Bynder request failed", this.token), 502, true, "upstream");
        }
        await this.sleep(this.backoff(attempt));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw new BynderClientError("Bynder request failed", 502, true, "upstream");
  }

  private async toError(response: Response): Promise<BynderClientError> {
    const body = redactSecrets((await response.text()).slice(0, 500), this.token);
    const status = response.status;
    const code = status === 400 ? "invalid_request" : status === 401 ? "unauthorized" : status === 403 ? "forbidden" : status === 404 ? "not_found" : status === 429 ? "rate_limited" : "upstream";
    return new BynderClientError(`Bynder GET failed (${status}): ${body || response.statusText}`, status, RETRYABLE.has(status), code);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = response.headers.get("retry-after");
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
      const date = Date.parse(retryAfter);
      if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
    }
    return this.backoff(attempt);
  }

  private backoff(attempt: number): number {
    return Math.min(30000, 500 * 2 ** attempt) + Math.floor(Math.random() * 250);
  }

  validateNextUrl(nextUrl: string): string {
    const url = this.buildUrl(nextUrl);
    return `${url.pathname}${url.search}`;
  }

  async *paginate<T>(
    path: string,
    query: Record<string, string | number | boolean | undefined> = {}
  ): AsyncGenerator<{ items: T[]; cursor?: string; page: number }> {
    let nextPath = path;
    let nextQuery = { ...query };
    let page = 0;
    const seen = new Set<string>();
    while (true) {
      const response = await this.get<T[]>(nextPath, nextQuery);
      page += 1;
      const nextCursor = response.headers.get("next-cursor") ?? undefined;
      yield { items: response.data, ...(nextCursor ? { cursor: nextCursor } : {}), page };
      const nextUrl = response.headers.get("next-url");
      if (!nextUrl && !nextCursor) break;
      const marker = nextUrl ?? nextCursor;
      if (!marker || seen.has(marker)) break;
      seen.add(marker);
      if (nextUrl) {
        nextPath = this.validateNextUrl(nextUrl);
        nextQuery = {};
      } else {
        nextQuery = { ...query, cursor: nextCursor };
      }
      if (response.data.length === 0) break;
    }
  }
}
