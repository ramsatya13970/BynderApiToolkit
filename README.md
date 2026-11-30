# Bynder Analytics Dashboard

A production-oriented, locally runnable TypeScript application that synchronizes read-only Bynder analytics into MongoDB and serves responsive dashboards from the local database.

## Architecture

```text
Browser → React/Vite dashboard → Fastify API → MongoDB
                                      ↓ GET only
                              Configured Bynder tenant
```

- `apps/frontend`: React, Vite, Tailwind CSS, TanStack Query, Recharts, React Router.
- `apps/backend`: Fastify, Mongoose, Zod, structured/redacted logging.
- `packages/bynder-client`: centralized GET-only Bynder client, endpoint inventory, pagination, retries, SSRF controls.
- `packages/analytics-domain`: KPI formulas, idempotency helpers, aggregation helpers.
- `packages/shared-types`: frontend/backend contracts.
- `docs/endpoint-inventory.md`: verified endpoint paths, scopes, fields, retention, pagination, and deprecations.

The browser never receives the Bynder token. Dashboard queries use MongoDB and never call Bynder directly.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop for the recommended local runtime, or MongoDB Community Edition 7/8 for a non-Docker runtime
- An existing Bynder tenant and permanent token

MongoDB Community Edition is free. No deployment, paid database, paid monitoring, paid authentication, cloud hosting, or external customer-data telemetry is required.

## Least-privilege Bynder token

Create a permanent token in the Bynder Developer Center using read scopes only:

- Required: `analytics.api:read`
- Recommended where available: `asset:read`, `admin.user:read`, `collection:read`, `meta.assetbank:read`, `current.user:read`, `current.profile:read`, `admin.profile:read`

Never add a scope ending in `:write`. Admin status is not accepted as proof of access: the application verifies each endpoint with a harmless `GET` probe. Bynder does not document a permanent-token introspection endpoint that returns the token's exact granted scope claims, so the UI labels scopes as verified by endpoint behavior.

## Environment setup

```powershell
Copy-Item .env.example .env
```

Edit `.env`:

```dotenv
BYNDER_DOMAIN=https://brandportal.ingkacentres.com
BYNDER_API_TOKEN=replace-with-token
MONGODB_URI=mongodb://localhost:27017/bynder-analytics
BACKEND_PORT=3001
FRONTEND_ORIGIN=http://localhost:5173
```

`BYNDER_DOMAIN` must use HTTPS and identify either a `.bynder.com` tenant or the approved `brandportal.ingkacentres.com` custom tenant. Credentials, URL user info, custom ports, IP addresses, localhost, redirects, and off-tenant pagination URLs are rejected.

## Run with Docker Compose

```powershell
docker compose up --build
```

Open `http://localhost:5173`. MongoDB is persisted in the `bynder-analytics-data` volume. The backend is available at `http://localhost:3001`.

## Run without Docker

Start local MongoDB, then:

```powershell
npm install
npm run migrate -w @bynder/backend
npm run dev
```

## Synchronization

1. Run **Test connection** to probe all documented capabilities.
2. Start an initial or incremental synchronization.
3. Each accessible event endpoint is paginated independently until no `Next-Cursor` or `Next-Url` remains.
4. Events use `eventId` as the source idempotency key. If absent, a stable endpoint-scoped compound key is hashed.
5. Per-endpoint checkpoints store the last successful timestamp and cursor.
6. Incremental runs overlap the previous successful boundary by one hour. Duplicate-safe upserts absorb delayed/repeated events.
7. A failure on one endpoint produces a partial run; other accessible endpoints continue.
8. Enrichment resolves asset, user, and collection IDs only when the relevant read endpoint is accessible. Unresolved IDs remain visible.

An optional `SYNC_SCHEDULE_CRON` can trigger local incremental synchronization. Synchronization controls write only to local MongoDB; the Bynder client rejects POST, PUT, PATCH, and DELETE.

## Analytics correctness

- UTC is stored in MongoDB; `$dateTrunc` applies the requested IANA timezone for chart buckets.
- Previous periods use the immediately preceding equal-duration range.
- Unique users/assets use MongoDB distinct operations.
- Zero-result searches are `SearchExecuted` events where documented `results.assets` equals `0`.
- Inaccessible endpoints return unavailable metrics with remediation, never zero.
- Unknown source fields are preserved in each event's `original` object.
- All large tables are server-paginated and all aggregates run in MongoDB.

## Retention and subscriptions

Standard Analytics API retention is approximately 12 months. Historical CSV access is not enabled by default and may require the customer's Bynder CSM. Bynder API access depends on the customer's existing plan; this application cannot guarantee that every endpoint is included in a subscription.

## Rate limits and failures

- Requests are concurrency-limited and spaced conservatively.
- `429` honors `Retry-After`.
- `429` and transient `5xx` responses use exponential backoff with jitter.
- `400`, `401`, `403`, and `404` are not retried.
- `403` marks only the related feature unavailable.
- Authorization headers and token strings are redacted from logs and errors.

Troubleshooting:

- **401**: replace an invalid or expired token.
- **403**: grant the listed read scope and any required user permission.
- **429**: wait for the client-managed retry; reduce synchronization frequency if persistent.
- **5xx**: Bynder is temporarily unavailable; retry after the backoff period.

## Security and privacy

- The token exists only in backend environment variables.
- It is never stored in MongoDB, frontend bundles, browser storage, cookies, URLs, responses, or browser logs.
- CORS permits only `FRONTEND_ORIGIN`.
- Fastify applies secure headers, a 1 MiB request limit, parameter validation, and redacted structured logs.
- The Bynder HTTP client allows only `GET` and validates every pagination URL against the configured tenant origin.

## Tests and builds

Automated tests use mocked responses and never call a real Bynder tenant.

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Coverage includes GET-only enforcement, redaction, domain/SSRF validation, numeric and string cursors, untrusted next URLs, rate limiting, retries, idempotency keys, date/time aggregation, KPI formulas, and dashboard navigation.

## Backup and removal

Local backup:

```powershell
docker compose exec mongodb mongodump --db bynder-analytics --archive=/tmp/bynder-analytics.archive
docker compose cp mongodb:/tmp/bynder-analytics.archive ./bynder-analytics.archive
```

Remove all synchronized local data:

```powershell
docker compose down -v
```

For a non-Docker MongoDB instance:

```powershell
mongosh "mongodb://localhost:27017/bynder-analytics" --eval "db.dropDatabase()"
```
