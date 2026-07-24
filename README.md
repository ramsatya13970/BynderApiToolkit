# Bynder API Toolkit

A local Node.js/Express server that wraps Bynder API endpoints. Structured so
you can keep dropping in new Bynder endpoints without reworking anything —
each API gets its own service + route file.

## Structure

```
bynder-api-toolkit/
├── server.js                    entry point — starts the HTTP server
├── src/
│   ├── app.js                   express app, mounts routers, error handling
│   ├── config/
│   │   └── env.js               loads .env, exposes config + config check
│   ├── lib/
│   │   └── bynderClient.js      generic authed get/post + pagination helpers
│   ├── services/
│   │   └── metaproperties.js    business logic for metaproperties + options
│   ├── routes/
│   │   └── metaproperties.js    HTTP layer for metaproperties + options
│   └── utils/
│       └── csv.js               generic "columns -> CSV" builder
├── .env.example
└── package.json
```

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:
- `BYNDER_DOMAIN` — your portal domain, no protocol, e.g. `yourcompany.bynder.com`
- `BYNDER_TOKEN` — a Bynder **permanent token** (Settings → Developer Center →
  Permanent tokens), with whatever scope the endpoints you use need

Requires **Node.js 18+** (uses the built-in `fetch`).

## Run

```bash
npm start
# or, auto-restart on file changes:
npm run dev
```

```
Server running at http://localhost:4000
Available endpoints:
  GET http://localhost:4000/health
  GET http://localhost:4000/api/metaproperties
  GET http://localhost:4000/api/metaPropertiesAndOptions  (CSV download)
```

## Current endpoints

### `GET /api/metaproperties`
Returns all metaproperties with their options nested, as JSON.

### `GET /api/metaPropertiesAndOptions`
Downloads a CSV: row 1 = metaproperty names, each column below = that
metaproperty's option names.

```bash
curl -o metaproperties-and-options.csv http://localhost:4000/api/metaPropertiesAndOptions
```

## Adding a new Bynder API

1. **Service** — `src/services/<thing>.js`: business logic, built on
   `src/lib/bynderClient.js`'s `get`/`post`/`getAllPages`/`getAllCursor`
   helpers (no need to hand-roll pagination or auth headers again).
2. **Route** — `src/routes/<thing>.js`: an `express.Router()` that calls the
   service and shapes the HTTP response (JSON, CSV, etc. — reuse
   `src/utils/csv.js` for any CSV export).
3. **Wire it up** — in `src/app.js`, `require` your router and
   `app.use('/api', yourRouter)`.

That's it — no changes needed to `server.js`, `bynderClient.js`, or existing
routes.
